import { describe, expect, it, vi } from 'vitest';
import {
  computeTotalElapsed,
  createAnswerForQuestion,
  createOptionOrders,
  createResponseRecord,
  type AnswerPayload,
} from '../game/recordBuilder';
import { getQuestion } from '../data/questions';
import type { BranchState, GameSession, QuestionId } from '../game/types';

const AT = '2026-11-27T08:00:00.000Z';
const session: GameSession = {
  id: 'SES-1', participantId: 'P-1', schemaVersion: 2, isDemo: false, consent: true,
  createdAt: AT, updatedAt: AT, startedAt: AT, completedAt: null, status: 'in_progress',
  currentNodeId: 'ch1_q01', nodeEnteredAt: Date.parse(AT), answers: {}, branch: {},
};

function build(questionId: QuestionId, payload: AnswerPayload, branchBefore: BranchState = {}, presentationOrder?: string[]) {
  return createAnswerForQuestion({
    sessionId: session.id, questionId, payload, branchBefore,
    answeredAt: AT, responseTimeMs: 1234.6, presentationOrder,
  });
}

function allocation(points: unknown) {
  return build('Q02', { answerData: { allocation: points } }).answer;
}

describe('Version 2 response validation', () => {
  it('maps the four invitations explicitly and rejects the retired random assignment', () => {
    const result = build('Q01', { optionIds: ['B'] });
    expect(result.answer.optionIds).toEqual(['B']);
    expect(result.answer.optionLabels).toEqual(['农业与食品']);
    expect(result.branchAfter).toEqual({ directionId: 'agriculture' });
    expect(result.answer.answerData).toEqual({ assignedDirection: 'agriculture' });
    expect(() => build('Q01', { optionIds: ['E'] })).toThrow();
  });

  it.each(['Q01', 'Q03-1', 'Q03-2', 'Q05', 'Q06-1', 'Q06-2', 'Q06-3', 'Q07'] as const)(
    '%s only accepts one known selection', id => {
      const valid = getQuestion(id).options.map(o => o.id);
      for (const optionIds of [[], ['unknown'], [valid[0], valid[1]], [valid[0], valid[0]]]) {
        expect(() => build(id, { optionIds })).toThrow();
      }
      expect(() => build(id, { skipped: true })).toThrow();
    },
  );

  it('allows concentrated points, preserves zeros, and returns every top area in catalog order', () => {
    const one = allocation({ improvement: 4 });
    expect(one.optionIds).toEqual(['improvement']);
    expect(one.optionLabels).toEqual(['自我改进能力']);
    expect(one.answerData).toEqual({
      allocation: { efficiency: 0, reliability: 0, discovery: 0, transparency: 0, improvement: 4 },
      topAreas: ['improvement'], totalPoints: 4,
    });
    const pair = allocation({ transparency: 2, reliability: 2 });
    expect(pair.optionLabels).toEqual(['预测可靠性', '信息透明度']);
    expect(pair.answerData.topAreas).toEqual(['reliability', 'transparency']);
    const four = allocation({ efficiency: 1, discovery: 1, transparency: 1, improvement: 1 });
    expect(four.answerData.topAreas).toEqual(['efficiency', 'discovery', 'transparency', 'improvement']);
    const split = allocation({ reliability: 2, discovery: 1, improvement: 1 });
    expect(split.optionIds).toEqual(['reliability', 'discovery', 'improvement']);
    expect(split.answerData.topAreas).toEqual(['reliability']);
  });

  it('rejects incorrect totals, legacy capabilities and malformed point values', () => {
    for (const bad of [undefined, null, [], 4, {}, { efficiency: 3 }, { efficiency: 4, discovery: 1 },
      { efficiency: 4, usability: 0 }, { efficiency: -1, discovery: 4, transparency: 1 },
      { efficiency: 0.5, reliability: 3.5 }, { discovery: '4' }, { discovery: NaN }, { discovery: Infinity }]) {
      expect(() => allocation(bad)).toThrow();
    }
  });

  it('preserves separate ideal, actual, and future authorizations and ignores obsolete permission overrides', () => {
    const before: BranchState = { directionId: 'environment' };
    const ideal = build('Q03-1', { optionIds: ['D'] }, before);
    const initial = build('Q03-2', { optionIds: ['A'] }, ideal.branchAfter);
    const next = build('Q07', {
      optionIds: ['C'], answerData: { finalPermissions: { plan: false }, originalProtocol: 'B' },
    }, initial.branchAfter);
    expect(before).toEqual({ directionId: 'environment' });
    expect(ideal.branchAfter).toEqual({ ...before, idealProtocol: 'D' });
    expect(initial.branchAfter).toEqual({ ...before, idealProtocol: 'D', initialProtocol: 'A' });
    expect(next.branchAfter).toEqual({ ...initial.branchAfter, reauthChoice: 'C' });
    expect(next.answer.answerData).toEqual({ choice: 'C', originalProtocol: 'A' });
    expect(next.answer.optionLabels).toEqual(['规划授权']);
    expect(() => build('Q07', { optionIds: ['E'] })).toThrow();
  });

  it('permits one or two concerns, with G exclusive regardless of its position', () => {
    for (const optionIds of [['A'], ['F', 'D'], ['G']]) {
      const { answer, branchAfter } = build('Q04', { optionIds });
      expect(answer.optionIds).toEqual(optionIds);
      expect(branchAfter).toEqual({});
    }
    for (const optionIds of [[], ['G', 'A'], ['A', 'G'], ['D', 'D'], ['A', 'B', 'C'], ['H']]) {
      expect(() => build('Q04', { optionIds })).toThrow();
    }
  });

  it.each(['A', 'B', 'C', 'D'])('answers %s first and keeps each other report item exactly once', id => {
    const { answer, branchAfter } = build('Q05', {
      optionIds: [id], answerData: { presentationOrder: ['X'] },
    });
    expect(answer.optionIds).toEqual([id]);
    expect(answer.answerData.presentationOrder).toEqual([id, ...['A', 'B', 'C', 'D'].filter(x => x !== id)]);
    expect(answer.answerText).toBe('');
    expect(answer.skipped).toBe(false);
    expect(branchAfter).toEqual({});
  });

  it.each([
    ['Q06-1', 'validated'], ['Q06-2', 'deviation'], ['Q06-3', 'adjusted'],
  ] as const)('scores %s from 1 to 5 and keeps T6 explicitly unscored', (questionId, stage) => {
    const labels = ['完全没有信心', '不太有信心', '一般', '比较有信心', '非常有信心', '信息不足，无法判断'];
    labels.forEach((trustLabel, index) => {
      const trustScore = index === 5 ? null : index + 1;
      const result = build(questionId, { optionIds: ['T' + (index + 1)], answerData: { trustScore: 99 } });
      expect(result.trustScore).toBe(trustScore);
      expect(result.answer.optionLabels).toEqual([trustLabel]);
      expect(result.answer.answerData).toEqual({ trustScore, trustLabel, stage });
      expect(result.answer.skipped).toBe(false);
      expect(result.branchAfter).toEqual({});
    });
    expect(() => build(questionId, { optionIds: ['T7'] })).toThrow();
  });

  it('requires two distinct safeguards, including the option to trace errors, without assigning ranks', () => {
    const { answer } = build('Q08', { optionIds: ['G', 'A'] });
    expect(answer.optionIds).toEqual(['G', 'A']);
    expect(answer.optionLabels).toEqual(['错误追踪与修正', '独立验证']);
    expect(answer.answerData).not.toHaveProperty('selectionOrder');
    for (const optionIds of [[], ['A'], ['A', 'A'], ['A', 'H'], ['A', 'B', 'C'], ['G', 'A', 'A']]) {
      expect(() => build('Q08', { optionIds })).toThrow();
    }
  });

  it('trims an optional letter, enforces the 500 character limit, and discards skipped text', () => {
    const skip = build('Q09', { skipped: true, answerText: '不要保留这段内容' }).answer;
    expect(skip).toMatchObject({
      optionIds: ['SKIP'], optionLabels: ['跳过（选填）'], skipped: true, answerText: '',
      answerData: { length: 0, skipped: true },
    });
    const text = build('Q09', { answerText: '  保持诚实与谨慎。  ' }).answer;
    expect(text).toMatchObject({
      optionIds: ['OPEN'], optionLabels: ['开放式回答'], skipped: false, answerText: '保持诚实与谨慎。',
      answerData: { length: 8, skipped: false },
    });
    expect(() => build('Q09', { answerText: '   ' })).toThrow();
    expect(() => build('Q09', { answerText: '字'.repeat(501) })).toThrow();
    expect(build('Q09', { answerText: '字'.repeat(500) }).answer.answerData.length).toBe(500);
  });
});

describe('Randomized presentation order', () => {
  it('shuffles three independent lists without changing catalog order and keeps G last only on Q04', () => {
    const random = vi.fn(() => 0);
    const orders = createOptionOrders(random);
    expect(orders).toEqual({
      Q02: ['reliability', 'discovery', 'transparency', 'improvement', 'efficiency'],
      Q04: ['B', 'C', 'D', 'E', 'F', 'A', 'G'],
      Q08: ['B', 'C', 'D', 'E', 'F', 'G', 'A'],
    });
    expect(random).toHaveBeenCalledTimes(4 + 5 + 6);
    const unchanged = createOptionOrders(() => 0.999);
    for (const id of ['Q02', 'Q04', 'Q08'] as const) {
      expect(unchanged[id]).toEqual(getQuestion(id).options.map(o => o.id));
      expect(unchanged[id]).not.toBe(orders[id]);
    }
  });

  it('copies the original display order and rejects missing, duplicate or misplaced options', () => {
    const orders = createOptionOrders(() => 0.3);
    for (const id of ['Q02', 'Q04', 'Q08'] as const) {
      const payload = id === 'Q02' ? { answerData: { allocation: { efficiency: 4 } } } : { optionIds: ['A', 'B'] };
      const order = orders[id]!;
      const { answer } = build(id, payload, {}, order);
      expect(answer.answerData.presentationOrder).toEqual(order);
      expect(answer.answerData.presentationOrder).not.toBe(order);
      for (const invalid of [order.slice(1), [...order, 'X'], [order[1], ...order.slice(1)]]) {
        expect(() => build(id, payload, {}, invalid)).toThrow('选项顺序异常');
      }
    }
    expect(() => build('Q04', { optionIds: ['G'] }, {}, ['G', 'A', 'B', 'C', 'D', 'E', 'F'])).toThrow();
  });
});

describe('Response metadata and elapsed time', () => {
  it('records version, round, chapter, score and actual branches with a stable ID', () => {
    const { answer } = build('Q06-1', { optionIds: ['T4'], skipped: true });
    const branch: BranchState = { directionId: 'health', initialProtocol: 'B' };
    const record = createResponseRecord({ session, questionId: 'Q06-1', answer, branch, totalElapsedMs: 12345.4 });
    expect(answer.skipped).toBe(false);
    expect(record).toMatchObject({
      schemaVersion: 2, id: 'SES-1:Q06-1', sessionId: 'SES-1', participantId: 'P-1', isDemo: false,
      chapterId: 'ch4', chapterNumber: 4, chapterTitle: '一份不断完善的研究报告',
      questionId: 'Q06-1', questionNumber: 6, questionTitle: '第一组结果',
      dimension: 'trust', dimensions: ['trust'], trustScore: 4, branch: '医疗健康 / 本次执行授权',
      completed: true, totalElapsedMs: 12345, answeredAt: AT, responseTimeMs: 1235,
    });
    const unscored = build('Q06-3', { optionIds: ['T6'] }).answer;
    const later = createResponseRecord({ session, questionId: 'Q06-3', answer: unscored, branch: {}, totalElapsedMs: -5 });
    expect(later).toMatchObject({ id: 'SES-1:Q06-3', questionNumber: 6, chapterId: 'ch5', trustScore: null, totalElapsedMs: 0 });
    expect(later.optionIds).toEqual(['T6']);
  });

  it('keeps agreement and report records distinct, including the original report order', () => {
    const results = (['Q03-1', 'Q03-2', 'Q05'] as const).map(questionId => {
      const { answer } = build(questionId, { optionIds: ['C'] });
      return createResponseRecord({ session, questionId, answer, branch: {}, totalElapsedMs: 0 });
    });
    expect(results.map(r => r.id)).toEqual(['SES-1:Q03-1', 'SES-1:Q03-2', 'SES-1:Q05']);
    expect(results.map(r => r.dimension)).toEqual(['expectation', 'trust', 'concern']);
    expect(results[2].answerData.presentationOrder).toEqual(['C', 'A', 'B', 'D']);
    expect(results.every(r => r.trustScore === null)).toBe(true);
  });

  it('rounds negative response time to zero and uses the start or creation timestamp', () => {
    const zero = createAnswerForQuestion({
      sessionId: session.id, questionId: 'Q05', payload: { optionIds: ['A'] },
      branchBefore: {}, answeredAt: AT, responseTimeMs: -50,
    });
    expect(zero.answer.responseTimeMs).toBe(0);
    const base = Date.parse(AT);
    expect(computeTotalElapsed({ startedAt: AT, createdAt: '2026-11-27T07:00:00Z' }, base + 65000)).toBe(65000);
    expect(computeTotalElapsed({ startedAt: null, createdAt: '2026-11-27T07:59:00Z' }, base)).toBe(60000);
    expect(computeTotalElapsed({ startedAt: AT, createdAt: AT }, base - 5000)).toBe(0);
    expect(computeTotalElapsed({ startedAt: 'bad', createdAt: 'bad' }, base)).toBe(0);
  });
});
