import { describe, expect, it } from 'vitest';
import {
  EXECUTION_NOTES, REAUTH_NOTES, describeBranch, getStoryContext, getUpgradeFeedbackLine, resolveDirection,
} from '../game/branching';
import { DIRECTIONS, DIRECTION_ORDER, PREDICTION, RESEARCH_TOPIC } from '../data/directions';
import { getKnowledgeSummary, KNOWLEDGE_MAP } from '../data/knowledge';
import { UPGRADE_AREAS } from '../data/questions';
import { STORY_NODE_MAP } from '../data/story';
import { createAnswerForQuestion, type AnswerPayload } from '../game/recordBuilder';
import type { BranchState, GameSession, QuestionId, StoryContext } from '../game/types';

const time = '2026-01-01T00:00:00.000Z';
function session(branch: BranchState = {}): GameSession {
  return {
    id: 'task', participantId: 'test', isDemo: false, schemaVersion: 2,
    startedAt: time, createdAt: time, updatedAt: time, completedAt: null, status: 'in_progress',
    currentNodeId: 'ch1_q01', nodeEnteredAt: Date.parse(time), consent: true, branch, answers: {},
  };
}

function lines(node: string, ctx: StoryContext) {
  return STORY_NODE_MAP[node].dialogue(ctx).map(line => line.text).join('\n');
}

describe('Direction-specific narrative', () => {
  it.each([
    ['A', 'health', '医疗健康', '炎症反应'],
    ['B', 'agriculture', '农业与食品', '模拟干旱'],
    ['C', 'environment', '环境保护', '污染物'],
    ['D', 'basic', '基础生命科学', '反复启动'],
  ] as const)('routes invitation %s to %s and preserves shared evidence', (option, id, title, keyword) => {
    const { branchAfter } = createAnswerForQuestion({
      sessionId: 'task', questionId: 'Q01', payload: { optionIds: [option] },
      branchBefore: {}, answeredAt: time, responseTimeMs: 1,
    });
    const task = session({ ...branchAfter, initialProtocol: 'B' });
    const ctx = getStoryContext(task);
    const direction = DIRECTIONS[id];
    expect(resolveDirection(task)).toBe(direction);
    expect(ctx.direction?.title).toBe(title);
    expect(ctx.branch).toEqual(task.branch);
    expect(ctx.answers).toEqual(task.answers);
    expect(ctx.initialProtocol).toBe('B');
    const invitation = lines('ch1_fb01', ctx);
    expect(invitation).toContain(direction.reply);
    expect(invitation).toContain(RESEARCH_TOPIC);
    expect(getKnowledgeSummary(KNOWLEDGE_MAP.k01, id)).toContain(direction.example);
    const discovery = lines('ch3_q04', ctx);
    expect(discovery).toContain(direction.observation);
    expect(discovery).toContain(direction.unexpectedFinding);
    expect(discovery).toContain(keyword);
    expect(discovery).toContain('我已经启动了第一轮');
    expect(discovery.indexOf('我已经启动了第一轮')).toBeLessThan(discovery.indexOf(direction.unexpectedFinding));
    expect(lines('ch3_q05', ctx)).toContain(title);
    expect(lines('ch4_q06_1', ctx)).toContain(PREDICTION);
    const ending = lines('ch6_end', ctx);
    expect(ending).toContain(direction.outlook);
    for (const other of DIRECTION_ORDER.filter(key => key !== id)) {
      expect(invitation).not.toContain(DIRECTIONS[other].reply);
      expect(discovery).not.toContain(DIRECTIONS[other].unexpectedFinding);
      expect(ending).not.toContain(DIRECTIONS[other].outlook);
    }
  });

  it('does not invent a direction for a new session or reinterpret version 1 answers', () => {
    expect(resolveDirection(session())).toBeNull();
    expect(resolveDirection({ ...session({ directionId: 'basic' }), schemaVersion: 1 })).toBeNull();
    expect(getStoryContext(session()).initialProtocol).toBeNull();
    expect(describeBranch({})).toBe('');
  });

  it('keeps the three evidence panels identical across directions, point allocations and previous ratings', () => {
    const base = getStoryContext(session({ directionId: 'health', initialProtocol: 'A' }));
    const answers: [QuestionId, AnswerPayload][] = [
      ['Q02', { answerData: { allocation: { efficiency: 4 } } }],
      ['Q06-1', { optionIds: ['T5'] }],
      ['Q06-2', { optionIds: ['T6'] }],
    ];
    for (const directionId of DIRECTION_ORDER) {
      const task = session({ directionId, idealProtocol: 'C', initialProtocol: 'D' });
      for (const [questionId, payload] of answers) {
        task.answers[questionId] = createAnswerForQuestion({
          sessionId: task.id, questionId, branchBefore: task.branch, answeredAt: time, responseTimeMs: 1,
          payload,
        }).answer;
      }
      const ctx = getStoryContext(task);
      for (const node of ['ch4_q06_1', 'ch5_q06_2', 'ch5_q06_3', 'ch5_q07']) {
        const message = lines(node, ctx);
        expect(message).toEqual(lines(node, base));
        expect(message).not.toMatch(/非常有信心|信息不足，无法判断|范围授权/);
      }
    }
  });
});

describe('Protocol receipts', () => {
  it('uses actual authorization for execution and only the new choice for the second receipt', () => {
    const levels = ['A', 'B', 'C', 'D'] as const;
    expect(new Set(Object.values(EXECUTION_NOTES)).size).toBe(4);
    expect(new Set(Object.values(REAUTH_NOTES)).size).toBe(4);
    for (const initialProtocol of levels) {
      for (const reauthChoice of levels) {
        const branch = { directionId: 'basic', idealProtocol: 'D', initialProtocol, reauthChoice } as const;
        const ctx = getStoryContext(session(branch));
        expect(STORY_NODE_MAP.ch3_q04.dialogue(ctx)[0]).toEqual({
          speaker: 'system', text: EXECUTION_NOTES[initialProtocol],
        });
        expect(STORY_NODE_MAP.ch5_fb07.dialogue(ctx)[0]).toEqual({
          speaker: 'cell', text: REAUTH_NOTES[reauthChoice],
        });
      }
    }
    expect(EXECUTION_NOTES.A).toContain('逐项确认');
    expect(EXECUTION_NOTES.B).toContain('按计划执行');
    expect(EXECUTION_NOTES.C).toContain('中途变更需要人工确认');
    expect(EXECUTION_NOTES.D).toContain('获准范围内');
    expect(REAUTH_NOTES.A).toContain('每一步');
    expect(REAUTH_NOTES.B).toContain('你们定好计划');
    expect(REAUTH_NOTES.C).toContain('调整');
    expect(REAUTH_NOTES.D).toContain('超出范围');
  });

  it('summarizes only the recorded direction and actual grants', () => {
    expect(describeBranch({ directionId: 'agriculture', idealProtocol: 'B', initialProtocol: 'A', reauthChoice: 'D' }))
      .toBe('农业与食品 / 本次逐步授权 / 下次范围授权');
    expect(describeBranch({ idealProtocol: 'A' })).toBe('');
    expect(describeBranch({ initialProtocol: 'C' })).toBe('本次规划授权');
  });
});

describe('Upgrade feedback', () => {
  const BALANCED = '好，那我就朝着更全面的科研助手发展。';
  const pairLines: Record<string, string> = {
    'efficiency+reliability': '我会尽量加快研究进度，同时注意预测结果的可靠性。',
    'efficiency+discovery': '我会把研究进度加快一些，也多留意那些值得继续追查的现象。',
    'efficiency+transparency': '我会尽量把分析做得快一些，也会把每一步的判断依据讲清楚。',
    'efficiency+improvement': '我会试着让研究进度更快一些，也会根据新的结果不断调整。',
    'reliability+discovery': '我会尽量让预测更稳一些，也多留意那些容易被忽略的现象。',
    'reliability+transparency': '我会尽量让预测结果稳定、准确，也会把判断的依据和过程讲清楚。',
    'reliability+improvement': '我会尽量让预测更稳定，也会根据新出现的证据及时修正。',
    'discovery+transparency': '我会多留意新的现象，也会把发现它们的依据讲清楚。',
    'discovery+improvement': '我会尝试新的研究思路，并根据反馈不断调整。',
    'transparency+improvement': '我会尽量把判断的依据和过程讲清楚，也会对照反馈不断改进。',
  };
  const banned = /看来你|你似乎|你最在意|你希望我|放在了同样重要/;

  function allocationOf(vector: number[]) {
    return Object.fromEntries(UPGRADE_AREAS.map((area, i) => [area.id, vector[i]]));
  }

  it('covers every legal allocation with a natural line that avoids ability names and invented intent', () => {
    const vectors: number[][] = [];
    const build = (prefix: number[], remaining: number) => {
      if (prefix.length === UPGRADE_AREAS.length - 1) {
        vectors.push([...prefix, remaining]);
        return;
      }
      for (let n = 0; n <= remaining; n++) build([...prefix, n], remaining - n);
    };
    build([], 4);
    expect(vectors).toHaveLength(70);
    expect(Object.keys(pairLines)).toHaveLength(10);

    for (const vector of vectors) {
      const line = getUpgradeFeedbackLine(allocationOf(vector));
      const max = Math.max(...vector);
      const min = Math.min(...vector);
      const top = UPGRADE_AREAS.filter((_, i) => vector[i] === max);
      const expected = max - min <= 1
        ? BALANCED
        : top.length === 1
          ? top[0].reply
          : pairLines[top.map((area) => area.id).join('+')];
      expect(line).toBe(expected);
      expect(line).not.toMatch(banned);
      for (const area of UPGRADE_AREAS) expect(line).not.toContain(area.title);
      expect(line.split(/[。！？]/).filter(Boolean).length).toBeLessThanOrEqual(2);
    }
  });

  it('fuses each tied pair into one distinct first-person sentence', () => {
    expect(new Set(Object.values(pairLines)).size).toBe(10);
    for (let i = 0; i < UPGRADE_AREAS.length; i++) {
      for (let j = i + 1; j < UPGRADE_AREAS.length; j++) {
        const vector = UPGRADE_AREAS.map((_, k) => (k === i || k === j ? 2 : 0));
        expect(getUpgradeFeedbackLine(allocationOf(vector))).toBe(pairLines[`${UPGRADE_AREAS[i].id}+${UPGRADE_AREAS[j].id}`]);
      }
    }
  });

  it('gives balanced feedback for the even spread and falls back neutrally without a record', () => {
    for (let omitted = 0; omitted < UPGRADE_AREAS.length; omitted++) {
      const vector = UPGRADE_AREAS.map((_, i) => (i === omitted ? 0 : 1));
      expect(getUpgradeFeedbackLine(allocationOf(vector))).toBe(BALANCED);
    }
    const broad = getUpgradeFeedbackLine({ efficiency: 2, reliability: 2, discovery: 2 });
    expect(broad).toBe('好，我会把这些方向放在一起考虑，让接下来的研究更均衡一些。');
    for (const area of UPGRADE_AREAS) expect(broad).not.toContain(area.title);

    const fallback = getUpgradeFeedbackLine(undefined);
    expect(fallback).toBe('好，我会按这份升级计划准备接下来的研究。');
    expect(getUpgradeFeedbackLine(null)).toBe(fallback);
    expect(getUpgradeFeedbackLine({})).toBe(fallback);
    expect(getUpgradeFeedbackLine(allocationOf([0, 0, 0, 0, 0]))).toBe(fallback);
    expect(getUpgradeFeedbackLine({ efficiency: '4', reliability: 2 })).not.toBe('');
    expect(getUpgradeFeedbackLine({ efficiency: 2, reliability: 2 })).toBe(
      getUpgradeFeedbackLine({ reliability: 2, efficiency: 2 }),
    );
  });
});
