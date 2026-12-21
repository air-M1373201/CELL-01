import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../game/store';
import { getQuestionNode, getNextNodeId, getStoryNode } from '../data/story';
import { MAIN_QUESTIONS } from '../data/questions';
import { buildArchiveProfile } from '../game/resultGenerator';
import { getQ06PresentationOrder } from '../game/branching';
import { surveyService } from '../services/surveyService';
import { STORAGE_KEYS } from '../services/storageKeys';
import { clearDemoData, loadDemoData } from '../services/demoData';
import type { AnswerPayload } from '../game/recordBuilder';
import type { BranchState, GameSession, QuestionId } from '../game/types';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
}

// Node 24 自带实验性 localStorage 全局声明，jsdom 下 window.localStorage 可能为空，这里注入内存实现
if (!window.localStorage) {
  Object.defineProperty(window, 'localStorage', { value: createMemoryStorage(), configurable: true });
}

const PAYLOADS: Record<QuestionId, AnswerPayload> = {
  Q01: { optionIds: ['E'] },
  Q02: { answerData: { allocation: { efficiency: 1, reliability: 2, discovery: 1, transparency: 1, usability: 1 } } },
  Q04: { optionIds: ['B'] },
  Q05: { optionIds: ['C'] },
  Q06: { optionIds: ['basis', 'limitations'] },
  Q07: { optionIds: ['C'] },
  Q08: { optionIds: ['T3'] },
  Q11: { optionIds: ['T5'] },
  Q12: { optionIds: ['T3'] },
  Q14: { optionIds: ['T4'] },
  Q15: { optionIds: ['B'] },
  Q16: { optionIds: ['A', 'B', 'C'] },
  Q17: { answerText: '保持诚实与谨慎。' },
};

function resetStore(): void {
  window.localStorage.clear();
  useGameStore.setState({
    session: null,
    lastCompletedSession: null,
    hydrated: false,
    preview: {},
  });
}

async function advanceToNextQuestion(): Promise<void> {
  for (let guard = 0; guard < 12; guard += 1) {
    const s = useGameStore.getState().session;
    if (!s || s.status !== 'in_progress') return;
    const n = getStoryNode(s.currentNodeId);
    if (!n || n.questionId || n.kind === 'interaction' || n.kind === 'prologue') return;
    await useGameStore.getState().advance();
  }
}

async function answerAndAdvance(questionId: QuestionId): Promise<void> {
  const store = useGameStore.getState();
  const node = getQuestionNode(questionId);
  expect(node).toBeTruthy();
  expect(store.session?.currentNodeId).toBe(node!.id);
  const result =
    questionId === 'Q06'
      ? await store.answerQuestion(questionId, PAYLOADS[questionId], { stay: true })
      : await store.answerQuestion(questionId, PAYLOADS[questionId]);
  expect(result).not.toBeNull();
  const feedbackId = getNextNodeId(node!);
  if (questionId === 'Q06') {
    // Q06 提交后停留在锁定报告态，需显式 completeAnsweredNode 才推进
    expect(useGameStore.getState().session?.currentNodeId).toBe(node!.id);
    await useGameStore.getState().completeAnsweredNode();
  }
  expect(useGameStore.getState().session?.currentNodeId).toBe(feedbackId);
  await advanceToNextQuestion();
}

async function completeMainFlow(): Promise<GameSession> {
  await useGameStore.getState().startNewSession();
  await useGameStore.getState().giveConsent(true);
  for (const q of MAIN_QUESTIONS) {
    await answerAndAdvance(q.id);
  }
  return useGameStore.getState().session!;
}

describe('游戏状态与持久化流程', () => {
  beforeEach(resetStore);

  it('从新会话到 12 道主线题全部作答并完成结局，作答记录同步落盘', async () => {
    const created = await useGameStore.getState().startNewSession();
    expect(created.status).toBe('in_progress');
    expect(created.consent).toBeNull();
    expect(created.currentNodeId).toBe('prologue');
    expect(created.branch.collaborationMode).toBe('assistant');
    expect(window.localStorage.getItem(STORAGE_KEYS.currentSessionId)).toBe(created.id);

    // 未同意前不可推进
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('prologue');

    await useGameStore.getState().giveConsent(true);
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch1_q01');
    expect(useGameStore.getState().session?.startedAt).toBeTruthy();

    for (let i = 0; i < MAIN_QUESTIONS.length; i += 1) {
      const q = MAIN_QUESTIONS[i];
      const before = useGameStore.getState().session!;
      await answerAndAdvance(q.id);
      const after = useGameStore.getState().session!;
      expect(after.answers[q.id]).toBeTruthy();
      expect(Object.keys(after.answers)).toHaveLength(i + 1);
      if (i < MAIN_QUESTIONS.length - 1) {
        expect(after.status).toBe('in_progress');
        expect(after.currentNodeId).toBe(getQuestionNode(MAIN_QUESTIONS[i + 1].id)!.id);
      }
      // 每次作答前进入节点的耗时均为非负
      expect(after.answers[q.id]!.responseTimeMs).toBeGreaterThanOrEqual(0);
      void before;
    }

    const done = useGameStore.getState().session!;
    expect(done.status).toBe('completed');
    expect(done.completedAt).toBeTruthy();
    expect(done.branch.directionAssignedBySystem).toBe(true);
    expect(done.branch.collaborationMode).toBe('assistant');
    expect(done.branch.initialProtocol).toBe('B');
    expect(done.branch.reauthChoice).toBe('B');
    expect(done.branch.finalPermissions).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(useGameStore.getState().lastCompletedSession?.id).toBe(done.id);

    expect(MAIN_QUESTIONS).toHaveLength(12);
    const saved = await surveyService.getSession(done.id);
    expect(saved?.status).toBe('completed');
    expect(Object.keys(saved?.answers ?? {})).toHaveLength(12);
    expect(saved?.answers.Q17).toBeUndefined();

    const responses = await surveyService.listResponses();
    expect(responses).toHaveLength(12);
    expect(responses.map((r) => r.questionId)).toEqual(MAIN_QUESTIONS.map((q) => q.id));
    expect(responses.every((r) => r.sessionId === done.id && r.completed)).toBe(true);
    const q01Branch = responses.find((r) => r.questionId === 'Q01')?.branch ?? '';
    expect(q01Branch).toContain('(assigned)');
    expect(q01Branch).toContain('collab=assistant');
    expect(responses.find((r) => r.questionId === 'Q06')?.optionIds).toEqual(['basis', 'limitations']);
    expect(responses.find((r) => r.questionId === 'Q11')?.trustScore).toBe(4);
    expect(responses.find((r) => r.questionId === 'Q06')?.dimensions).toEqual(['trust', 'concern']);
    expect(
      responses.filter((r) => ['Q08', 'Q11', 'Q12', 'Q14'].includes(r.questionId)).map((r) => r.questionId),
    ).toEqual(['Q08', 'Q11', 'Q12', 'Q14']);
    expect(responses.some((r) => (['Q03', 'Q09', 'Q10', 'Q13'] as string[]).includes(r.questionId))).toBe(false);

    const profile = buildArchiveProfile(saved!);
    expect(profile.answeredCount).toBe(12);
    expect(profile.totalQuestions).toBe(12);
    expect(profile.collaborationModeLabel).toBe('助手模式');
    expect(profile.letterText).toBe('');
    expect(profile.letterSkipped).toBe(false);
    expect(profile.closingMessage).not.toContain('已经封存');
    expect(profile.permissionChanged).toBe(true);
    expect(profile.finalPermissionSummary).toBe('逐次确认（每次调整前均需人工确认）');

    // 完成后 advance 与 answerQuestion 均为空操作
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.status).toBe('completed');
    const late = await useGameStore.getState().answerQuestion('Q17', PAYLOADS.Q17);
    expect(late).toBeNull();
  });

  it('中途退出后重新载入可从中断节点继续', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await answerAndAdvance('Q01');
    await answerAndAdvance('Q02');
    const mid = useGameStore.getState().session!;
    expect(mid.currentNodeId).toBe('ch2_q04');

    // 模拟刷新页面：清空内存状态后重新 hydrate
    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    const restored = useGameStore.getState().session!;
    expect(restored.id).toBe(mid.id);
    expect(restored.status).toBe('in_progress');
    expect(restored.currentNodeId).toBe('ch2_q04');
    expect(Object.keys(restored.answers)).toEqual(['Q01', 'Q02']);
    expect(restored.branch.directionId).toBe(mid.branch.directionId);
    expect(restored.branch.collaborationMode).toBe('assistant');

    for (let i = 2; i < MAIN_QUESTIONS.length; i += 1) {
      await answerAndAdvance(MAIN_QUESTIONS[i].id);
    }
    expect(useGameStore.getState().session?.status).toBe('completed');
  });

  it('旧存档的已移除节点、默认协作方式与缺失卡片字段在 hydrate 时安全迁移', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await answerAndAdvance('Q01');
    await answerAndAdvance('Q02');
    const stored = (await surveyService.getSession(useGameStore.getState().session!.id))!;
    const legacy: GameSession = {
      ...stored,
      currentNodeId: 'ch2_q03',
      cardsSeen: ['k01'],
    };
    delete legacy.cardsShown;
    delete legacy.cardsOpened;
    delete legacy.cardsSkipped;
    const legacyBranch: BranchState = { ...legacy.branch };
    delete legacyBranch.collaborationMode;
    legacy.branch = legacyBranch;
    await surveyService.saveSession(legacy);
    window.localStorage.setItem(STORAGE_KEYS.currentSessionId, legacy.id);

    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    const restored = useGameStore.getState().session!;
    expect(restored.currentNodeId).toBe('ch2_link');
    expect(restored.branch.collaborationMode).toBe('assistant');
    expect(restored.cardsSeen).toEqual(['k01']);
    expect(restored.cardsShown).toEqual([]);
    expect(restored.cardsOpened).toEqual(['k01']);
    expect(restored.cardsSkipped).toEqual([]);

    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch2_q04');
  });

  it('拒绝知情同意后会话标记为 declined，不再接受作答', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(false);
    const declined = useGameStore.getState().session!;
    expect(declined.consent).toBe(false);
    expect(declined.status).toBe('declined');
    expect(declined.startedAt).toBeNull();
    const persisted = await surveyService.getSession(declined.id);
    expect(persisted?.status).toBe('declined');
    expect(await useGameStore.getState().answerQuestion('Q01', PAYLOADS.Q01)).toBeNull();
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('prologue');
  });

  it('同一题重复提交被忽略，preview 在推进后清空', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    useGameStore.getState().setPreview({ organelle: 'nucleus' });
    expect(useGameStore.getState().preview.organelle).toBe('nucleus');
    const first = await useGameStore.getState().answerQuestion('Q01', { optionIds: ['B'] });
    expect(first?.optionIds).toEqual(['B']);
    expect(useGameStore.getState().preview).toEqual({});
    const again = await useGameStore.getState().answerQuestion('Q01', { optionIds: ['C'] });
    expect(again).toBeNull();
    expect(useGameStore.getState().session?.answers.Q01?.optionIds).toEqual(['B']);
    expect(useGameStore.getState().session?.branch.directionId).toBe('drug');
    expect(useGameStore.getState().session?.branch.collaborationMode).toBe('assistant');
    expect((await surveyService.listResponses())).toHaveLength(1);
  });

  it('不合法作答不改变会话状态', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await expect(useGameStore.getState().answerQuestion('Q01', { optionIds: ['Z'] })).rejects.toThrow('请选择一个研究方向。');
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch1_q01');
    expect(Object.keys(useGameStore.getState().session?.answers ?? {})).toHaveLength(0);
  });

  it('Q02 后经过 ch2_link 过渡节点进入 Q04（不再有 Q03）', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await answerAndAdvance('Q01');
    const q02Node = getQuestionNode('Q02')!;
    expect(getNextNodeId(q02Node)).toBe('ch1_fb02');
    await useGameStore.getState().answerQuestion('Q02', PAYLOADS.Q02);
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch1_fb02');
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch2_link');
    expect(getStoryNode('ch2_link')?.kind).toBe('feedback');
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch2_q04');
    expect(getQuestionNode('Q03')).toBeNull();
    expect(getQuestionNode('Q13')).toBeNull();
  });

  it('Q06 提交后停留在锁定报告态，completeAnsweredNode 再推进；重复提交与空操作安全', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    for (const q of MAIN_QUESTIONS) {
      if (q.id === 'Q06') break;
      await answerAndAdvance(q.id);
    }
    const q06Node = getQuestionNode('Q06')!;
    expect(useGameStore.getState().session?.currentNodeId).toBe(q06Node.id);
    expect(useGameStore.getState().session?.answers.Q06).toBeUndefined();

    // 未作答时 completeAnsweredNode 为空操作
    await useGameStore.getState().completeAnsweredNode();
    expect(useGameStore.getState().session?.currentNodeId).toBe(q06Node.id);

    const first = await useGameStore.getState().answerQuestion('Q06', PAYLOADS.Q06, { stay: true });
    expect(first?.optionIds).toEqual(['basis', 'limitations']);
    const afterSubmit = useGameStore.getState().session!;
    expect(afterSubmit.currentNodeId).toBe(q06Node.id);
    expect(afterSubmit.answers.Q06?.answerData).toMatchObject({
      selected: ['basis', 'limitations'],
      submitted: true,
      presentationOrder: getQ06PresentationOrder(afterSubmit.id),
    });
    expect(afterSubmit.answers.Q06?.answerData.submittedAt).toBe(afterSubmit.answers.Q06?.answeredAt);

    const responses = await surveyService.listResponses();
    expect(responses).toHaveLength(5);
    const q06Rec = responses.find((r) => r.questionId === 'Q06')!;
    expect(q06Rec.optionIds).toEqual(['basis', 'limitations']);
    expect(q06Rec.optionLabels).toEqual([
      '你是根据什么得出这个结果的？',
      '你的预测有没有可能出错？',
    ]);
    expect(q06Rec.answerData).toMatchObject({
      selected: ['basis', 'limitations'],
      submitted: true,
      presentationOrder: getQ06PresentationOrder(afterSubmit.id),
    });

    // 重复提交被忽略，不改变已锁定答案，也不新增记录
    const again = await useGameStore.getState().answerQuestion('Q06', { optionIds: ['process', 'validation'] }, { stay: true });
    expect(again?.optionIds).toEqual(['basis', 'limitations']);
    expect((await surveyService.listResponses())).toHaveLength(5);

    // 刷新恢复后仍停留在 Q06 已提交态
    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    expect(useGameStore.getState().session?.currentNodeId).toBe(q06Node.id);
    expect(useGameStore.getState().session?.answers.Q06?.optionIds).toEqual(['basis', 'limitations']);

    await useGameStore.getState().completeAnsweredNode();
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch3_fb06');

    // 非 interaction 节点调用为空操作
    await useGameStore.getState().completeAnsweredNode();
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch3_fb06');
  });

  it('科普卡片已读状态写入会话并随 hydrate 恢复，重复调用不重复记录', async () => {
    const created = await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    expect(useGameStore.getState().session?.cardsSeen).toEqual([]);
    await useGameStore.getState().markCardSeen('k01');
    await useGameStore.getState().markCardSeen('k01');
    await useGameStore.getState().markCardSeen('k03');
    expect(useGameStore.getState().session?.cardsSeen).toEqual(['k01', 'k03']);

    const persisted = await surveyService.getSession(created.id);
    expect(persisted?.cardsSeen).toEqual(['k01', 'k03']);

    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    expect(useGameStore.getState().session?.cardsSeen).toEqual(['k01', 'k03']);
  });

  it('科普卡片展示、打开与跳过分别记录，去重并可随 hydrate 恢复', async () => {
    const created = await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    const init = useGameStore.getState().session!;
    expect(init.cardsSeen).toEqual([]);
    expect(init.cardsShown).toEqual([]);
    expect(init.cardsOpened).toEqual([]);
    expect(init.cardsSkipped).toEqual([]);
    expect(created.cardsShown).toEqual([]);
    expect(created.cardsOpened).toEqual([]);
    expect(created.cardsSkipped).toEqual([]);

    // 仅展示不改变已读/打开/跳过
    await useGameStore.getState().markCardShown('k01');
    await useGameStore.getState().markCardShown('k01');
    expect(useGameStore.getState().session?.cardsShown).toEqual(['k01']);
    expect(useGameStore.getState().session?.cardsSeen).toEqual([]);
    expect(useGameStore.getState().session?.cardsOpened).toEqual([]);

    // 打开：opened + seen
    await useGameStore.getState().markCardOpened('k01');
    await useGameStore.getState().markCardOpened('k01');
    expect(useGameStore.getState().session?.cardsOpened).toEqual(['k01']);
    expect(useGameStore.getState().session?.cardsSeen).toEqual(['k01']);
    expect(useGameStore.getState().session?.cardsSkipped).toEqual([]);

    // 跳过：skipped + seen，与打开互不覆盖
    await useGameStore.getState().markCardShown('k06');
    await useGameStore.getState().markCardSkipped('k06');
    await useGameStore.getState().markCardSkipped('k06');
    expect(useGameStore.getState().session?.cardsShown).toEqual(['k01', 'k06']);
    expect(useGameStore.getState().session?.cardsSkipped).toEqual(['k06']);
    expect(useGameStore.getState().session?.cardsSeen).toEqual(['k01', 'k06']);
    expect(useGameStore.getState().session?.cardsOpened).toEqual(['k01']);

    const persisted = await surveyService.getSession(created.id);
    expect(persisted?.cardsShown).toEqual(['k01', 'k06']);
    expect(persisted?.cardsOpened).toEqual(['k01']);
    expect(persisted?.cardsSkipped).toEqual(['k06']);
    expect(persisted?.cardsSeen).toEqual(['k01', 'k06']);

    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    const restored = useGameStore.getState().session!;
    expect(restored.cardsShown).toEqual(['k01', 'k06']);
    expect(restored.cardsOpened).toEqual(['k01']);
    expect(restored.cardsSkipped).toEqual(['k06']);
    expect(restored.cardsSeen).toEqual(['k01', 'k06']);
  });

  it('非进行中会话不记录卡片状态', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(false);
    await useGameStore.getState().markCardShown('k01');
    await useGameStore.getState().markCardOpened('k01');
    await useGameStore.getState().markCardSkipped('k01');
    const declined = useGameStore.getState().session!;
    expect(declined.cardsShown).toEqual([]);
    expect(declined.cardsOpened).toEqual([]);
    expect(declined.cardsSkipped).toEqual([]);
    expect(declined.cardsSeen).toEqual([]);
  });

  it('新会话 cardsSeen 初始为空数组', async () => {
    const created = await useGameStore.getState().startNewSession();
    expect(created.cardsSeen).toEqual([]);
  });

  it('后续访谈提交会写回会话并可在重新载入后读取', async () => {
    const created = await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await useGameStore.getState().answerQuestion('Q01', PAYLOADS.Q01);
    const updated = await useGameStore.getState().submitFollowUp(created.id, {
      willing: 'unsure',
      feedback: '  愿意了解后续活动  ',
    });
    expect(updated?.followUp?.willing).toBe('unsure');
    expect(updated?.followUp?.feedback).toBe('愿意了解后续活动');
    expect(updated?.followUp?.submittedAt).toBeTruthy();
    const persisted = await surveyService.getSession(created.id);
    expect(persisted?.followUp?.willing).toBe('unsure');
  });

  it('协作档案页选填留言：封存、修改、跳过覆盖同一 Q17 记录并同步档案', async () => {
    const done = await completeMainFlow();
    expect(done.status).toBe('completed');
    expect(done.answers.Q17).toBeUndefined();
    expect(await surveyService.listResponses()).toHaveLength(12);
    const initialProfile = buildArchiveProfile(done);
    expect(initialProfile.letterText).toBe('');
    expect(initialProfile.letterSkipped).toBe(false);
    expect(initialProfile.answeredCount).toBe(12);
    expect(initialProfile.closingMessage).not.toContain('已经封存');

    // 封存
    const sealed = await useGameStore.getState().saveArchiveLetter(done.id, { answerText: '  未来的我，请保持诚实。  ' });
    expect(sealed?.status).toBe('completed');
    expect(sealed?.answers.Q17?.answerText).toBe('未来的我，请保持诚实。');
    expect(sealed?.answers.Q17?.skipped).toBe(false);
    expect(sealed?.answers.Q17?.optionIds).toEqual(['OPEN']);
    expect(sealed?.branch.collaborationMode).toBe('assistant');
    expect(useGameStore.getState().session?.answers.Q17?.answerText).toBe('未来的我，请保持诚实。');
    expect(useGameStore.getState().lastCompletedSession?.answers.Q17?.answerText).toBe('未来的我，请保持诚实。');

    let responses = await surveyService.listResponses();
    expect(responses).toHaveLength(13);
    let q17Records = responses.filter((r) => r.questionId === 'Q17');
    expect(q17Records).toHaveLength(1);
    expect(q17Records[0].id).toBe(`${done.id}:Q17`);
    expect(q17Records[0].answerText).toBe('未来的我，请保持诚实。');
    expect(q17Records[0].optionIds).toEqual(['OPEN']);
    const profile1 = buildArchiveProfile((await surveyService.getSession(done.id))!);
    expect(profile1.answeredCount).toBe(12);
    expect(profile1.letterText).toBe('未来的我，请保持诚实。');
    expect(profile1.closingMessage).toContain('已经封存');

    // 修改：覆盖同一 response id，不产生重复记录
    const edited = await useGameStore.getState().saveArchiveLetter(done.id, { answerText: '修改后的留言：先验证，再下结论。' });
    expect(edited?.answers.Q17?.answerText).toBe('修改后的留言：先验证，再下结论。');
    responses = await surveyService.listResponses();
    expect(responses).toHaveLength(13);
    q17Records = responses.filter((r) => r.questionId === 'Q17');
    expect(q17Records).toHaveLength(1);
    expect(q17Records[0].answerText).toBe('修改后的留言：先验证，再下结论。');
    expect((await surveyService.getSession(done.id))?.answers.Q17?.answerText).toBe('修改后的留言：先验证，再下结论。');
    expect(buildArchiveProfile((await surveyService.getSession(done.id))!).closingMessage).toContain('已经封存');

    // 跳过：记录为 SKIP，档案摘要不出现封存文案
    const skipped = await useGameStore.getState().saveArchiveLetter(done.id, { skipped: true });
    expect(skipped?.answers.Q17?.optionIds).toEqual(['SKIP']);
    expect(skipped?.answers.Q17?.skipped).toBe(true);
    expect(skipped?.answers.Q17?.answerText).toBe('');
    responses = await surveyService.listResponses();
    expect(responses).toHaveLength(13);
    q17Records = responses.filter((r) => r.questionId === 'Q17');
    expect(q17Records).toHaveLength(1);
    expect(q17Records[0].optionIds).toEqual(['SKIP']);
    expect(q17Records[0].answerText).toBe('');
    const profile2 = buildArchiveProfile((await surveyService.getSession(done.id))!);
    expect(profile2.letterSkipped).toBe(true);
    expect(profile2.letterText).toBe('');
    expect(profile2.closingMessage).not.toContain('已经封存');

    // 跳过后仍可改为写信
    const rewritten = await useGameStore.getState().saveArchiveLetter(done.id, { answerText: '重新写下的话。' });
    expect(rewritten?.answers.Q17?.skipped).toBe(false);
    expect(rewritten?.answers.Q17?.optionIds).toEqual(['OPEN']);
    expect(rewritten?.answers.Q17?.answerText).toBe('重新写下的话。');
    expect((await surveyService.listResponses()).filter((r) => r.questionId === 'Q17')).toHaveLength(1);

    // 空文本与超长文本被拒绝，不改变已封存内容
    await expect(useGameStore.getState().saveArchiveLetter(done.id, { answerText: '   ' })).rejects.toThrow('请写下你的建议，或选择跳过。');
    await expect(useGameStore.getState().saveArchiveLetter(done.id, { answerText: '字'.repeat(501) })).rejects.toThrow('建议内容请控制在 500 字以内。');
    expect((await surveyService.getSession(done.id))?.answers.Q17?.answerText).toBe('重新写下的话。');
  });

  it('在档案页为已完成会话留言不会切换当前进行中的会话，未完成或不存在会话返回 null', async () => {
    const completed = await completeMainFlow();
    expect(useGameStore.getState().session?.id).toBe(completed.id);
    const next = await useGameStore.getState().startNewSession();
    expect(useGameStore.getState().session?.id).toBe(next.id);
    expect(window.localStorage.getItem(STORAGE_KEYS.currentSessionId)).toBe(next.id);

    const updated = await useGameStore.getState().saveArchiveLetter(completed.id, { answerText: '写给未来。' });
    expect(updated?.answers.Q17?.answerText).toBe('写给未来。');
    expect(useGameStore.getState().session?.id).toBe(next.id);
    expect(window.localStorage.getItem(STORAGE_KEYS.currentSessionId)).toBe(next.id);
    expect(useGameStore.getState().lastCompletedSession?.answers.Q17?.answerText).toBe('写给未来。');
    expect((await surveyService.getSession(completed.id))?.answers.Q17?.answerText).toBe('写给未来。');
    expect((await surveyService.getSession(next.id))?.answers.Q17).toBeUndefined();

    expect(await useGameStore.getState().saveArchiveLetter(next.id, { answerText: '不应写入' })).toBeNull();
    expect(await useGameStore.getState().saveArchiveLetter('NOT-EXIST', { answerText: '不应写入' })).toBeNull();
  });

  it('演示数据可载入并按 isDemo 清除，正式会话保留', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    const loaded = await loadDemoData();
    expect(loaded.sessions).toBe(27);
    expect(loaded.responses).toBe(24 * 13 + 6 + 11);
    expect(loaded.responses).toBe(329);
    expect(await surveyService.listSessions()).toHaveLength(28);

    await clearDemoData();
    const remaining = await surveyService.listSessions();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].isDemo).toBe(false);
    expect((await surveyService.listResponses()).every((r) => !r.isDemo)).toBe(true);
  });
});
