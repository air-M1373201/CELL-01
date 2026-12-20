import { describe, expect, it } from 'vitest';
import {
  computeTotalElapsed,
  createAnswerForQuestion,
  createResponseRecord,
  sanitizePermissionSet,
} from '../game/recordBuilder';
import type { BranchState, ProtocolOptionId, QuestionId } from '../game/types';
import { getInitialPermissions, getQ06PresentationOrder } from '../game/branching';

const SESSION_ID = 'S-TEST';
const AT = '2026-11-27T08:00:00.000Z';

function branch(overrides: Partial<BranchState> = {}): BranchState {
  return { ...overrides };
}

function build(
  questionId: QuestionId,
  payload: Parameters<typeof createAnswerForQuestion>[0]['payload'],
  branchBefore: BranchState = branch(),
) {
  return createAnswerForQuestion({
    sessionId: SESSION_ID,
    questionId,
    payload,
    branchBefore,
    answeredAt: AT,
    responseTimeMs: 1234.6,
  });
}

describe('作答校验与记录生成', () => {
  it('Q01：合法选项写入方向分支，非法选项报错', () => {
    const res = build('Q01', { optionIds: ['B'] });
    expect(res.answer.optionIds).toEqual(['B']);
    expect(res.answer.optionLabels[0]).toContain('药物研发');
    expect(res.branchAfter.directionId).toBe('drug');
    expect(res.branchAfter.directionAssignedBySystem).toBe(false);
    expect(res.answer.answerData).toMatchObject({ requestedOptionId: 'B', assignedDirection: 'drug', assignedBySystem: false });
    expect(() => build('Q01', { optionIds: ['Z'] })).toThrow('请选择一个研究方向。');
    expect(() => build('Q01', {})).toThrow('请选择一个研究方向。');

    const e = build('Q01', { optionIds: ['E'] });
    expect(e.branchAfter.directionId).toBe(build('Q01', { optionIds: ['E'] }).branchAfter.directionId);
    expect(e.branchAfter.directionAssignedBySystem).toBe(true);
    expect(e.answer.optionLabels).toEqual(['暂无明确偏好，由系统随机分配。']);
  });

  it('Q02：必须分配完 6 个升级点，记录投入区域与最高区域', () => {
    const ok = build('Q02', {
      answerData: { allocation: { efficiency: 0, reliability: 3, discovery: 0, transparency: 3, usability: 0 } },
    });
    expect(ok.answer.optionIds).toEqual(['reliability', 'transparency']);
    expect(ok.answer.answerData).toMatchObject({
      totalPoints: 6,
      topAreas: ['reliability', 'transparency'],
    });
    expect(ok.answer.optionLabels[0]).toContain('预测可靠性');

    const sumBad = { efficiency: 1, reliability: 1, discovery: 1, transparency: 1, usability: 1 };
    expect(() => build('Q02', { answerData: { allocation: sumBad } })).toThrow('需要分配完 6 个升级点。');
    expect(() =>
      build('Q02', { answerData: { allocation: { ...sumBad, usability: 3 } } }),
    ).toThrow('需要分配完 6 个升级点。');
    expect(() =>
      build('Q02', { answerData: { allocation: { efficiency: 6, reliability: 0, discovery: 0, transparency: 0, usability: 0.5 } } }),
    ).toThrow('升级点必须是非负整数。');
    expect(() =>
      build('Q02', { answerData: { allocation: { efficiency: -1, reliability: 7, discovery: 0, transparency: 0, usability: 0 } } }),
    ).toThrow('升级点必须是非负整数。');
    expect(() => build('Q02', { answerData: {} })).toThrow('需要分配完 6 个升级点。');
  });

  it('Q03/Q04/Q05/Q07：单选项写入与校验', () => {
    const q03 = build('Q03', { optionIds: ['C'] });
    expect(q03.branchAfter.collaborationMode).toBe('collaborative');
    expect(q03.answer.answerData).toEqual({ mode: 'collaborative' });
    expect(() => build('Q03', { optionIds: ['X'] })).toThrow('请选择一种协作模式。');

    const q04 = build('Q04', { optionIds: ['C'] });
    expect(q04.branchAfter.initialProtocol).toBe('C');
    expect(q04.branchAfter.initialPermissions).toEqual({ routine: true, hypothesis: true, plan: true });
    expect(q04.branchAfter.finalPermissions).toEqual({ routine: true, hypothesis: true, plan: true });
    expect(q04.answer.answerData).toMatchObject({ protocol: 'C', effectiveLabel: '范围授权' });
    expect(() => build('Q04', { optionIds: ['E'] })).toThrow('请选择一种权限协议。');

    const q05 = build('Q05', { optionIds: ['D'] });
    expect(q05.answer.optionIds).toEqual(['D']);
    expect(q05.branchAfter.publishChoice).toBeUndefined();
    expect(() => build('Q05', { optionIds: ['T'] })).toThrow('请选择处理方案。');

    const q07 = build('Q07', { optionIds: ['B'] });
    expect(q07.branchAfter.publishChoice).toBe('B');
    expect(q07.answer.answerData).toMatchObject({ optionId: 'B', statusLabel: '仅团队内部' });
    expect(() => build('Q07', { optionIds: [] })).toThrow('请选择处理方案。');
  });

  it('Q06：必须恰好选择两项，记录选择、呈现顺序与提交信息', () => {
    expect(() => build('Q06', { optionIds: [] })).toThrow('请选择你最关注的两项信息。');
    expect(() => build('Q06', { optionIds: ['basis'] })).toThrow('请选择你最关注的两项信息。');
    expect(() => build('Q06', { optionIds: ['basis', 'process', 'limitations'] })).toThrow('请选择你最关注的两项信息。');
    expect(() => build('Q06', { optionIds: ['basis', 'basis'] })).toThrow('请选择你最关注的两项信息。');
    expect(() => build('Q06', { optionIds: ['basis', 'nope'] })).toThrow('请选择你最关注的两项信息。');
    expect(() => build('Q06', {})).toThrow('请选择你最关注的两项信息。');

    const ok = build('Q06', { optionIds: ['validation', 'basis'] });
    expect(ok.answer.optionIds).toEqual(['validation', 'basis']);
    expect(ok.answer.skipped).toBe(false);
    expect(ok.answer.answerText).toBe('');
    expect(ok.answer.answerData).toEqual({
      selected: ['validation', 'basis'],
      presentationOrder: getQ06PresentationOrder(SESSION_ID),
      submitted: true,
      submittedAt: AT,
    });
    const order = ok.answer.answerData.presentationOrder as string[];
    expect(order).toHaveLength(5);
    expect([...order].sort()).toEqual(['basis', 'human_review', 'limitations', 'process', 'validation']);
    expect(ok.answer.optionLabels).toEqual([
      '这个结果在真实实验中得到证实了吗？',
      '你是根据什么得出这个结果的？',
    ]);
    expect(ok.branchAfter).toEqual({});
  });

  it('Q08 / Q11 / Q12 / Q14：信任量表记分，T6 记空', () => {
    const t5 = build('Q11', { optionIds: ['T5'] });
    expect(t5.trustScore).toBe(4);
    expect(t5.answer.answerData).toMatchObject({ trustScore: 4, trustLabel: '非常信任', stage: 'validated' });
    expect(t5.answer.optionLabels).toEqual(['非常信任']);

    const t6 = build('Q14', { optionIds: ['T6'] });
    expect(t6.trustScore).toBeNull();
    expect(t6.answer.answerData).toMatchObject({ trustScore: null, trustLabel: '信息不足，无法判断', stage: 'corrected' });

    const t1 = build('Q08', { optionIds: ['T1'] });
    expect(t1.trustScore).toBe(0);
    expect(t1.answer.answerData.stage).toBe('initial');

    expect(() => build('Q11', { optionIds: ['T7'] })).toThrow('请选择你的信任判断。');
    expect(() => build('Q12', { optionIds: [] })).toThrow('请选择你的信任判断。');
  });

  it('Q13：至少查阅一份档案，去重保序', () => {
    const ok = build('Q13', { optionIds: ['C', 'Z', 'C', 'A'] });
    expect(ok.answer.optionIds).toEqual(['C', 'A']);
    expect(ok.answer.answerData).toEqual({ viewedOrder: ['C', 'A'], viewedCount: 2, firstFocus: 'C' });
    expect(ok.answer.optionLabels[0]).toContain('监督记录');
    expect(() => build('Q13', { optionIds: [] })).toThrow('请至少查阅一份档案。');
    expect(() => build('Q13', { optionIds: ['nope'] })).toThrow('请至少查阅一份档案。');
  });

  it('Q15：预设调整、手动微调与等待专业建议', () => {
    const initC = branch({ initialProtocol: 'C', initialPermissions: getInitialPermissions('C') });
    const tighten = build('Q15', { optionIds: ['B'] }, initC);
    expect(tighten.branchAfter.reauthChoice).toBe('B');
    expect(tighten.branchAfter.finalPermissions).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(tighten.answer.answerData).toMatchObject({
      choice: 'B',
      originalProtocol: 'C',
      permissionsModifiedByUser: false,
      pendingAdvice: false,
    });

    const custom = { routine: true, hypothesis: false, plan: false };
    const modified = build('Q15', { optionIds: ['C'], answerData: { finalPermissions: custom } }, initC);
    expect(modified.branchAfter.finalPermissions).toEqual(custom);
    expect(modified.answer.answerData.permissionsModifiedByUser).toBe(true);

    const bogus = build('Q15', { optionIds: ['B'], answerData: { finalPermissions: { routine: 'yes' } } }, initC);
    expect(bogus.branchAfter.finalPermissions).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(bogus.answer.answerData.permissionsModifiedByUser).toBe(false);

    const wait = build('Q15', { optionIds: ['E'] }, branch({ initialProtocol: 'B', initialPermissions: getInitialPermissions('B') }));
    expect(wait.answer.answerData.pendingAdvice).toBe(true);
    expect(wait.branchAfter.finalPermissions).toEqual({ routine: true, hypothesis: false, plan: false });

    // 未设置初始协议时回退为 A
    const fallback = build('Q15', { optionIds: ['A'] });
    expect(fallback.answer.answerData.originalProtocol).toBe('A');
    expect(fallback.branchAfter.finalPermissions).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(() => build('Q15', { optionIds: ['F'] })).toThrow('请选择一种权限调整方案。');
  });

  it('Q16：必须恰好选择三项并保留顺序', () => {
    const ok = build('Q16', { optionIds: ['H', 'A', 'D', 'A', 'bad'] });
    expect(ok.answer.optionIds).toEqual(['H', 'A', 'D']);
    expect(ok.answer.answerData).toMatchObject({ selectionOrder: ['H', 'A', 'D'], targetCount: 3 });
    expect(ok.answer.optionLabels[0]).toBe('其他或暂不确定。');
    expect(() => build('Q16', { optionIds: ['A', 'B'] })).toThrow('请选择恰好三项保障机制。');
    expect(() => build('Q16', { optionIds: ['A', 'B', 'C', 'D'] })).toThrow('请选择恰好三项保障机制。');
    expect(() => build('Q16', { optionIds: ['A', 'A', 'B'] })).toThrow('请选择恰好三项保障机制。');
  });

  it('Q17：开放题可跳过，文本去空格并限制 500 字', () => {
    const skip = build('Q17', { skipped: true });
    expect(skip.answer.optionIds).toEqual(['SKIP']);
    expect(skip.answer.optionLabels).toEqual(['跳过（选填）']);
    expect(skip.answer.skipped).toBe(true);
    expect(skip.answer.answerText).toBe('');

    const text = build('Q17', { answerText: '  保持诚实与谨慎。  ' });
    expect(text.answer.optionIds).toEqual(['OPEN']);
    expect(text.answer.optionLabels).toEqual(['开放式回答']);
    expect(text.answer.answerText).toBe('保持诚实与谨慎。');
    expect(text.answer.skipped).toBe(false);
    expect(text.answer.answerData).toEqual({ length: 8, skipped: false });

    expect(() => build('Q17', { answerText: '   ' })).toThrow('请写下你的建议，或选择跳过。');
    expect(() => build('Q17', { answerText: '字'.repeat(501) })).toThrow('建议内容请控制在 500 字以内。');
    expect(build('Q17', { answerText: '字'.repeat(500) }).answer.answerData).toMatchObject({ length: 500 });
  });

  it('非 Q17 忽略 skipped，responseTimeMs 取整且非负', () => {
    const res = build('Q05', { optionIds: ['A'], skipped: true });
    expect(res.answer.skipped).toBe(false);
    expect(res.answer.responseTimeMs).toBe(1235);
    const zero = createAnswerForQuestion({
      sessionId: SESSION_ID,
      questionId: 'Q05',
      payload: { optionIds: ['A'] },
      branchBefore: branch(),
      answeredAt: AT,
      responseTimeMs: -50,
    });
    expect(zero.answer.responseTimeMs).toBe(0);
  });

  it('sanitizePermissionSet 仅接受三个布尔字段', () => {
    expect(sanitizePermissionSet({ routine: true, hypothesis: false, plan: true })).toEqual({
      routine: true,
      hypothesis: false,
      plan: true,
    });
    expect(sanitizePermissionSet(null)).toBeNull();
    expect(sanitizePermissionSet('x')).toBeNull();
    expect(sanitizePermissionSet({ routine: 1, hypothesis: false, plan: false })).toBeNull();
    expect(sanitizePermissionSet({ routine: true, hypothesis: false })).toBeNull();
  });
});

describe('调研记录与用时', () => {
  it('createResponseRecord 汇总题目、维度、分支与信任分', () => {
    const session = {
      id: 'SES-1',
      participantId: 'P-1',
      isDemo: false,
    } as unknown as Parameters<typeof createResponseRecord>[0]['session'];
    const q11 = build('Q11', { optionIds: ['T4'] });
    const rec = createResponseRecord({
      session,
      questionId: 'Q11',
      answer: q11.answer,
      branch: { directionId: 'disease', initialProtocol: 'B', collaborationMode: 'assistant' } as BranchState,
      totalElapsedMs: 12345.4,
    });
    expect(rec.id).toBe('SES-1:Q11');
    expect(rec.sessionId).toBe('SES-1');
    expect(rec.participantId).toBe('P-1');
    expect(rec.isDemo).toBe(false);
    expect(rec.chapterId).toBe('ch4');
    expect(rec.chapterNumber).toBe(4);
    expect(rec.chapterTitle.length).toBeGreaterThan(0);
    expect(rec.questionNumber).toBe(11);
    expect(rec.questionTitle).toBe('独立验证');
    expect(rec.dimension).toBe('trust');
    expect(rec.dimensions).toEqual(['trust']);
    expect(rec.trustScore).toBe(3);
    expect(rec.branch).toBe('direction=disease;collab=assistant;initial=B');
    expect(rec.completed).toBe(true);
    expect(rec.totalElapsedMs).toBe(12345);

    const q06 = build('Q06', { optionIds: ['basis', 'limitations'] });
    const rec6 = createResponseRecord({
      session,
      questionId: 'Q06',
      answer: q06.answer,
      branch: {},
      totalElapsedMs: 0,
    });
    expect(rec6.dimension).toBe('trust');
    expect(rec6.dimensions).toEqual(['trust', 'concern']);
    expect(rec6.trustScore).toBeNull();
    expect(rec6.branch).toBe('none');
  });

  it('computeTotalElapsed 优先使用 startedAt，否则回退 createdAt', () => {
    const base = Date.parse('2026-11-27T08:00:00.000Z');
    expect(
      computeTotalElapsed({ startedAt: '2026-11-27T08:00:00.000Z', createdAt: '2026-11-27T07:00:00.000Z' }, base + 65000),
    ).toBe(65000);
    expect(computeTotalElapsed({ startedAt: null, createdAt: '2026-11-27T07:59:00.000Z' }, base)).toBe(60000);
    expect(computeTotalElapsed({ startedAt: '2026-11-27T08:00:00.000Z', createdAt: '2026-11-27T07:00:00.000Z' }, base - 5000)).toBe(0);
    expect(computeTotalElapsed({ startedAt: 'not-a-date', createdAt: 'bad' }, base)).toBe(0);
  });

  it('初始协议 D 与 A 的权限一致', () => {
    const protocols: ProtocolOptionId[] = ['A', 'D'];
    protocols.forEach((p) => expect(getInitialPermissions(p)).toEqual({ routine: false, hypothesis: false, plan: false }));
  });
});
