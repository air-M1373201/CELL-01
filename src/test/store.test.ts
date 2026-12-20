import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '../game/store';
import { getQuestionNode, getNextNodeId, getStoryNode } from '../data/story';
import { QUESTIONS } from '../data/questions';
import { buildArchiveProfile } from '../game/resultGenerator';
import { getQ06PresentationOrder } from '../game/branching';
import { surveyService } from '../services/surveyService';
import { STORAGE_KEYS } from '../services/storageKeys';
import { clearDemoData, loadDemoData } from '../services/demoData';
import type { AnswerPayload } from '../game/recordBuilder';
import type { QuestionId } from '../game/types';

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
  Q03: { optionIds: ['C'] },
  Q04: { optionIds: ['B'] },
  Q05: { optionIds: ['C'] },
  Q06: { optionIds: ['basis', 'limitations'] },
  Q07: { optionIds: ['C'] },
  Q08: { optionIds: ['T3'] },
  Q11: { optionIds: ['T5'] },
  Q12: { optionIds: ['T3'] },
  Q13: { optionIds: ['C', 'A'] },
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

describe('游戏状态与持久化流程', () => {
  beforeEach(resetStore);

  it('从新会话到 15 题全部作答并完成结局，作答记录同步落盘', async () => {
    const created = await useGameStore.getState().startNewSession();
    expect(created.status).toBe('in_progress');
    expect(created.consent).toBeNull();
    expect(created.currentNodeId).toBe('prologue');
    expect(window.localStorage.getItem(STORAGE_KEYS.currentSessionId)).toBe(created.id);

    // 未同意前不可推进
    await useGameStore.getState().advance();
    expect(useGameStore.getState().session?.currentNodeId).toBe('prologue');

    await useGameStore.getState().giveConsent(true);
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch1_q01');
    expect(useGameStore.getState().session?.startedAt).toBeTruthy();

    for (let i = 0; i < QUESTIONS.length; i += 1) {
      const q = QUESTIONS[i];
      const before = useGameStore.getState().session!;
      await answerAndAdvance(q.id);
      const after = useGameStore.getState().session!;
      expect(after.answers[q.id]).toBeTruthy();
      expect(Object.keys(after.answers)).toHaveLength(i + 1);
      if (i < QUESTIONS.length - 1) {
        expect(after.status).toBe('in_progress');
        expect(after.currentNodeId).toBe(getQuestionNode(QUESTIONS[i + 1].id)!.id);
      }
      // 每次作答前进入节点的耗时均为非负
      expect(after.answers[q.id]!.responseTimeMs).toBeGreaterThanOrEqual(0);
      void before;
    }

    const done = useGameStore.getState().session!;
    expect(done.status).toBe('completed');
    expect(done.completedAt).toBeTruthy();
    expect(done.branch.directionAssignedBySystem).toBe(true);
    expect(done.branch.initialProtocol).toBe('B');
    expect(done.branch.reauthChoice).toBe('B');
    expect(done.branch.finalPermissions).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(useGameStore.getState().lastCompletedSession?.id).toBe(done.id);

    expect(QUESTIONS).toHaveLength(15);
    const saved = await surveyService.getSession(done.id);
    expect(saved?.status).toBe('completed');
    expect(Object.keys(saved?.answers ?? {})).toHaveLength(15);

    const responses = await surveyService.listResponses();
    expect(responses).toHaveLength(15);
    expect(responses.map((r) => r.questionId)).toEqual(QUESTIONS.map((q) => q.id));
    expect(responses.every((r) => r.sessionId === done.id && r.completed)).toBe(true);
    expect(responses.find((r) => r.questionId === 'Q01')?.branch).toContain('(assigned)');
    expect(responses.find((r) => r.questionId === 'Q06')?.optionIds).toEqual(['basis', 'limitations']);
    expect(responses.find((r) => r.questionId === 'Q11')?.trustScore).toBe(4);
    expect(responses.find((r) => r.questionId === 'Q06')?.dimensions).toEqual(['trust', 'concern']);
    expect(
      responses.filter((r) => ['Q08', 'Q11', 'Q12', 'Q14'].includes(r.questionId)).map((r) => r.questionId),
    ).toEqual(['Q08', 'Q11', 'Q12', 'Q14']);
    expect(responses.some((r) => (['Q09', 'Q10'] as string[]).includes(r.questionId))).toBe(false);

    const profile = buildArchiveProfile(saved!);
    expect(profile.answeredCount).toBe(15);
    expect(profile.letterText).toBe('保持诚实与谨慎。');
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
    expect(mid.currentNodeId).toBe('ch2_q03');

    // 模拟刷新页面：清空内存状态后重新 hydrate
    useGameStore.setState({ session: null, lastCompletedSession: null, hydrated: false });
    await useGameStore.getState().hydrate();
    const restored = useGameStore.getState().session!;
    expect(restored.id).toBe(mid.id);
    expect(restored.status).toBe('in_progress');
    expect(restored.currentNodeId).toBe('ch2_q03');
    expect(Object.keys(restored.answers)).toEqual(['Q01', 'Q02']);
    expect(restored.branch.directionId).toBe(mid.branch.directionId);

    for (let i = 2; i < QUESTIONS.length; i += 1) {
      await answerAndAdvance(QUESTIONS[i].id);
    }
    expect(useGameStore.getState().session?.status).toBe('completed');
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
    expect((await surveyService.listResponses())).toHaveLength(1);
  });

  it('不合法作答不改变会话状态', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    await expect(useGameStore.getState().answerQuestion('Q01', { optionIds: ['Z'] })).rejects.toThrow('请选择一个研究方向。');
    expect(useGameStore.getState().session?.currentNodeId).toBe('ch1_q01');
    expect(Object.keys(useGameStore.getState().session?.answers ?? {})).toHaveLength(0);
  });

  it('Q06 提交后停留在锁定报告态，completeAnsweredNode 再推进；重复提交与空操作安全', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    for (const q of QUESTIONS) {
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
    expect(responses).toHaveLength(6);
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
    expect((await surveyService.listResponses())).toHaveLength(6);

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

  it('演示数据可载入并按 isDemo 清除，正式会话保留', async () => {
    await useGameStore.getState().startNewSession();
    await useGameStore.getState().giveConsent(true);
    const loaded = await loadDemoData();
    expect(loaded.sessions).toBe(27);
    expect(loaded.responses).toBe(24 * 15 + 6 + 11);
    expect(await surveyService.listSessions()).toHaveLength(28);

    await clearDemoData();
    const remaining = await surveyService.listSessions();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].isDemo).toBe(false);
    expect((await surveyService.listResponses()).every((r) => !r.isDemo)).toBe(true);
  });
});
