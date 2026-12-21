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
  it('uses the matching response for every sole priority and gives neutral feedback without a record', () => {
    for (const area of UPGRADE_AREAS) {
      const points = Object.fromEntries(UPGRADE_AREAS.map(a => [a.id, a.id === area.id ? 4 : 0]));
      expect(getUpgradeFeedbackLine(points)).toBe(area.reply);
    }
    expect(getUpgradeFeedbackLine(undefined)).toBe('升级计划已记录。');
    expect(getUpgradeFeedbackLine(null)).toBe('升级计划已记录。');
    expect(getUpgradeFeedbackLine({})).toBe('升级计划已记录。');
    expect(getUpgradeFeedbackLine({ improvement: 4 })).toContain('新证据');
  });

  it('names all tied priorities exactly once and excludes unselected capabilities', () => {
    const allocation = { efficiency: 1, reliability: 1, discovery: 1, transparency: 0, improvement: 1 };
    const first = getUpgradeFeedbackLine(allocation);
    expect(first).toContain('同样重要');
    expect(first).not.toContain('信息透明度');
    for (const name of ['研究效率', '预测可靠性', '科学发现能力', '自我改进能力']) {
      expect(first.split(name)).toHaveLength(2);
    }
    expect(getUpgradeFeedbackLine(allocation)).toBe(first);
  });
});
