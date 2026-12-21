import { describe, expect, it, vi } from 'vitest';
import indexHtml from '../../index.html?raw';
import {
  ARCHIVE_LETTER_QUESTION_ID, AUTHORIZATION_OPTIONS, CONCERN_ITEMS, DIMENSION_META,
  MAIN_QUESTIONS, OPTIONAL_QUESTIONS, QUESTIONS, QUESTION_MAP, REPORT_INFO_ITEMS,
  SAFEGUARD_ITEMS, SAFEGUARD_TARGET_COUNT, TRUST_OPTIONS, TRUST_STAGES,
  UPGRADE_AREAS, UPGRADE_TOTAL_POINTS, getOptionLabel, getQuestion, getShortOptionLabel, getTrustOption,
} from '../data/questions';
import {
  COMPLETE_NODE_ID, FIRST_STORY_NODE_ID, STORY_NODES, STORY_NODE_MAP, STORY_START_NODE_ID,
  TRUST_EVIDENCE, TRUST_INTRO, completedQuestions, getNextNodeId, getQuestionNode, getStoryNode, getTotalStoryQuestions,
} from '../data/story';
import { CHAPTERS, CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { DIRECTION_OPTION_MAP, DIRECTION_ORDER, DIRECTIONS, PREDICTION } from '../data/directions';
import {
  KNOWLEDGE_CARDS, KNOWLEDGE_MAP, getKnowledgeSummary, getUnlockedCardIds,
} from '../data/knowledge';
import { getStoryContext } from '../game/branching';
import { createAnswerForQuestion, type AnswerPayload } from '../game/recordBuilder';
import { useGameStore } from '../game/store';
import type { GameSession, QuestionId } from '../game/types';
import { STORAGE_KEYS } from '../services/storageKeys';
import { surveyService } from '../services/surveyService';

vi.mock('../services/surveyService', async () => {
  const { LocalSurveyAdapter } = await import('../services/localSurveyAdapter');
  return { surveyService: new LocalSurveyAdapter() };
});

const ids = ['Q01', 'Q02', 'Q03-1', 'Q03-2', 'Q04', 'Q05', 'Q06-1', 'Q06-2', 'Q06-3', 'Q07', 'Q08'] as const;
const choices: Record<QuestionId, AnswerPayload> = {
  Q01: { optionIds: ['B'] }, Q02: { answerData: { allocation: { improvement: 4 } } },
  'Q03-1': { optionIds: ['C'] }, 'Q03-2': { optionIds: ['A'] },
  Q04: { optionIds: ['G'] }, Q05: { optionIds: ['C'] },
  'Q06-1': { optionIds: ['T5'] }, 'Q06-2': { optionIds: ['T6'] }, 'Q06-3': { optionIds: ['T3'] },
  Q07: { optionIds: ['D'] }, Q08: { optionIds: ['G', 'A'] }, Q09: { skipped: true },
};

it('keeps the public link description in sync with the number of main tasks', () => {
  const doc = new DOMParser().parseFromString(indexHtml, 'text/html');
  const description = doc.querySelector('meta[name="description"]')?.getAttribute('content');
  expect(description).toContain(`完成 ${getTotalStoryQuestions()} 项虚拟科研任务`);
});

function makeTask(answered: readonly QuestionId[]): GameSession {
  const now = '2026-01-01T00:00:00.000Z';
  const task: GameSession = {
    schemaVersion: 2, id: 'task-1', participantId: 'p', isDemo: false,
    createdAt: now, updatedAt: now, startedAt: now, completedAt: null, consent: true,
    status: 'in_progress', currentNodeId: 'ch3_q05', nodeEnteredAt: Date.parse(now), answers: {}, branch: {},
  };
  for (const questionId of answered) {
    const { answer, branchAfter } = createAnswerForQuestion({
      sessionId: task.id, questionId, payload: choices[questionId],
      branchBefore: task.branch, answeredAt: now, responseTimeMs: 1,
    });
    task.answers[questionId] = answer;
    task.branch = branchAfter;
  }
  return task;
}

describe('Version 2 questionnaire', () => {
  it('covers eight tasks, eleven response fields, three research dimensions and a separate optional letter', () => {
    expect(TOTAL_QUESTIONS).toBe(8);
    expect(getTotalStoryQuestions()).toBe(TOTAL_QUESTIONS);
    expect(MAIN_QUESTIONS.map(q => q.id)).toEqual(ids);
    expect(MAIN_QUESTIONS.map(q => q.number)).toEqual([1, 2, 3, 3, 4, 5, 6, 6, 6, 7, 8]);
    expect(ARCHIVE_LETTER_QUESTION_ID).toBe('Q09');
    expect(OPTIONAL_QUESTIONS.map(q => q.id)).toEqual(['Q09']);
    expect(QUESTIONS.map(q => q.id)).toEqual([...ids, 'Q09']);
    expect(getQuestion('Q09')).toMatchObject({ chapterId: 'ending', kind: 'open', options: [] });
    expect(MAIN_QUESTIONS.filter(q => q.dimension === 'expectation').map(q => q.id)).toEqual(['Q01', 'Q02', 'Q03-1']);
    expect(MAIN_QUESTIONS.filter(q => q.dimension === 'concern').map(q => q.id)).toEqual(['Q04', 'Q05', 'Q08']);
    expect(MAIN_QUESTIONS.filter(q => q.dimension === 'trust').map(q => q.id))
      .toEqual(['Q03-2', 'Q06-1', 'Q06-2', 'Q06-3', 'Q07']);
    for (const q of QUESTIONS) {
      expect(q.number).toBe(Number(q.id.slice(1, 3)));
      expect(q.prompt.trim()).not.toBe('');
      expect(q.title.trim()).not.toBe('');
      expect(q.researchPurpose.trim()).not.toBe('');
      expect(DIMENSION_META[q.dimension]).toBeTruthy();
      expect(q.chapterNumber).toBe(CHAPTER_MAP[q.chapterId].number ?? 0);
      expect(QUESTION_MAP[q.id]).toBe(q);
      expect(new Set(q.options.map(o => o.id)).size).toBe(q.options.length);
    }
  });

  it('counts the two agreement responses and three confidence judgments as one task each only when complete', () => {
    const progress = Array.from({ length: ids.length + 1 }, (_, n) => completedQuestions(makeTask(ids.slice(0, n)).answers));
    expect(progress).toEqual([0, 1, 2, 2, 3, 4, 5, 5, 5, 6, 7, 8]);
    expect(completedQuestions(makeTask(['Q03-2', 'Q06-1', 'Q06-3', 'Q09']).answers)).toBe(0);
    expect(completedQuestions(makeTask([...ids, 'Q09']).answers)).toBe(8);
  });

  it('uses four explicit invitations and a four-point budget across the five new upgrade areas', () => {
    expect(DIRECTION_OPTION_MAP).toEqual({ A: 'health', B: 'agriculture', C: 'environment', D: 'basic' });
    expect(DIRECTION_ORDER).toEqual(['health', 'agriculture', 'environment', 'basic']);
    const invitations = getQuestion('Q01').options;
    expect(invitations.map(o => o.label)).toEqual(['医疗健康', '农业与食品', '环境保护', '基础生命科学']);
    expect(invitations.map(o => o.id)).toEqual(['A', 'B', 'C', 'D']);
    for (const opt of invitations) {
      const dir = DIRECTIONS[DIRECTION_OPTION_MAP[opt.id]];
      expect(dir.id).toBe(DIRECTION_OPTION_MAP[opt.id]);
      expect(opt.description).toBe(dir.invitation);
      for (const text of [dir.title, dir.invitation, dir.observation, dir.reply, dir.unexpectedFinding, dir.outlook, dir.example]) {
        expect(text.trim()).not.toBe('');
      }
    }
    expect(UPGRADE_TOTAL_POINTS).toBe(4);
    expect(getQuestion('Q02').options).toEqual(UPGRADE_AREAS);
    expect(UPGRADE_AREAS.map(o => o.id)).toEqual(['efficiency', 'reliability', 'discovery', 'transparency', 'improvement']);
    expect(UPGRADE_AREAS.map(o => o.label)).toEqual(['研究效率', '预测可靠性', '科学发现能力', '信息透明度', '自我改进能力']);
  });

  it('distinguishes ideal capability and actual access, with exactly the same four access levels on both contracts', () => {
    const ideal = getQuestion('Q03-1');
    expect(ideal.options.map(o => o.label)).toEqual(['按照指令执行', '自主执行计划', '自主制定计划', '自主调整计划']);
    expect(ideal.options.map(o => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(AUTHORIZATION_OPTIONS.map(o => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(AUTHORIZATION_OPTIONS.map(o => o.label)).toEqual(['逐步授权', '执行授权', '规划授权', '范围授权']);
    expect(getQuestion('Q03-2').options).toEqual(AUTHORIZATION_OPTIONS);
    expect(getQuestion('Q07').options).toEqual(AUTHORIZATION_OPTIONS);
    expect(getQuestion('Q03-2').prompt).toContain('本次');
    expect(getQuestion('Q07').prompt).toContain('下一项');
  });

  it('assigns separate meanings to option G on the two multi-select questions', () => {
    expect(getQuestion('Q04')).toMatchObject({ kind: 'multi', options: CONCERN_ITEMS });
    expect(CONCERN_ITEMS.map(o => o.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(CONCERN_ITEMS.map(o => o.label)).toEqual([
      '预测错误', '数据偏差', '过程不透明', '自主行为越界', '过度依赖', '责任不明确', '暂无特别顾虑',
    ]);
    expect(getQuestion('Q08')).toMatchObject({ kind: 'multi', options: SAFEGUARD_ITEMS });
    expect(SAFEGUARD_ITEMS.map(o => o.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(SAFEGUARD_ITEMS.map(o => o.label)).toEqual([
      '独立验证', '数据质量检查', '提高透明度', '限制自主权限', '保持独立判断', '明确责任归属', '错误追踪与修正',
    ]);
    expect(SAFEGUARD_TARGET_COUNT).toBe(2);
  });

  it('presents the same four report questions in fixed order before the first choice', () => {
    const report = getQuestion('Q05');
    expect(report.kind).toBe('single');
    expect(report.options.map(o => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(REPORT_INFO_ITEMS.map(i => i.shortTitle)).toEqual(['数据来源', '分析过程', '出错因素', '实验验证']);
    expect(report.options.map(o => o.label)).toEqual(REPORT_INFO_ITEMS.map(i => i.question));
    expect(REPORT_INFO_ITEMS[3].answer).toContain('还没有独立实验');
    const cover = STORY_NODE_MAP.ch3_q05.dialogue(getStoryContext(makeTask(ids.slice(0, 5)))).map(l => l.text).join('');
    expect(cover).toContain('模拟预测，尚未独立验证');
    expect(cover).not.toContain(PREDICTION);
    for (const item of REPORT_INFO_ITEMS) expect(cover).not.toContain(item.answer);
  });

  it('uses one question and an identical scale for all three evidence updates', () => {
    expect(TRUST_OPTIONS.map(o => o.id)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']);
    expect(TRUST_OPTIONS.map(o => o.score)).toEqual([1, 2, 3, 4, 5, null]);
    expect(TRUST_STAGES.map(s => s.questionId)).toEqual(['Q06-1', 'Q06-2', 'Q06-3']);
    expect(TRUST_STAGES.map(s => s.label)).toEqual(['第一组结果', '第二组结果', '模型调整后']);
    for (const stage of TRUST_STAGES) {
      expect(getQuestion(stage.questionId)).toMatchObject({
        kind: 'trust', prompt: '此刻，你对 CELL-01 未来的研究预测有多大信心？', options: TRUST_OPTIONS,
      });
    }
    expect(TRUST_INTRO).toContain('从没见过的同类数据');
    const evidence = TRUST_STAGES.map(stage => TRUST_EVIDENCE[stage.questionId].map(line => line.text).join(''));
    expect(evidence[0]).toContain('基本一致');
    expect(evidence[0]).not.toMatch(/预测出错|调整模型|第二组/);
    expect(evidence[1]).toContain('未见加快');
    expect(evidence[1]).toContain('预测出错');
    expect(evidence[1]).not.toContain('调整');
    expect(evidence[2]).toContain('收到反馈 → 核对偏差 → 调整模型');
    expect(evidence[2]).toContain('尚未经过新一轮独立验证');
  });

  it('resolves full and short labels and preserves unknown raw option IDs', () => {
    expect(getOptionLabel('Q01', 'A')).toBe('医疗健康');
    expect(getShortOptionLabel('Q01', 'B')).toBe('农业与食品');
    expect(getOptionLabel('Q06-3', 'T6')).toBe('信息不足，无法判断');
    expect(getShortOptionLabel('Q03-2', 'B')).toBe('执行授权');
    expect(getOptionLabel('Q07', 'E')).toBe('E');
    expect(getShortOptionLabel('Q06-1', 'T7')).toBe('T7');
    expect(getOptionLabel('Q17', 'OPEN')).toBe('OPEN');
    expect(getTrustOption('T6')?.score).toBeNull();
    expect(getTrustOption('T5')?.score).toBe(5);
    expect(getTrustOption('X')).toBeNull();
    expect(() => getQuestion('Q17')).toThrow();
  });
});

describe('Story graph and report lock', () => {
  it('reaches every node exactly once from consent through the final archive action', () => {
    const visited = new Set<string>();
    let cursor: string | null = FIRST_STORY_NODE_ID;
    while (cursor && cursor !== COMPLETE_NODE_ID) {
      expect(visited.has(cursor)).toBe(false);
      const node = getStoryNode(cursor);
      expect(node).toBeTruthy();
      visited.add(cursor);
      cursor = getNextNodeId(node!);
    }
    expect(cursor).toBe(COMPLETE_NODE_ID);
    expect([...visited]).toEqual([
      'prologue', 'ch1_q01', 'ch1_fb01', 'ch1_q02', 'ch1_fb02', 'ch2_q03', 'ch2_fb03',
      'ch3_explore', 'ch3_q04', 'ch3_fb04', 'ch3_q05', 'ch4_q06_1', 'ch5_q06_2', 'ch5_q06_3',
      'ch5_q07', 'ch5_fb07', 'ch6_q08', 'ch6_end',
    ]);
    expect(visited.size).toBe(STORY_NODES.length);
    expect(STORY_NODE_MAP[COMPLETE_NODE_ID]).toBeUndefined();
    expect(getNextNodeId(STORY_NODE_MAP.prologue)).toBe(STORY_START_NODE_ID);
    expect(getStoryNode('ch3_q07')).toBeNull();
    expect(getQuestionNode('Q09')).toBeNull();
    expect(getQuestionNode('Q03-2')).toBe(getQuestionNode('Q03-1'));
    expect(getQuestionNode('Q15')).toBeNull();
    expect(STORY_NODE_MAP.ch6_end.primaryActionLabel).toBe('生成我的协作档案');
  });

  it('uses only known stages and chapters, ten decision screens and a separate exploration', () => {
    const ctx = getStoryContext(makeTask(ids));
    const visuals = ['core', 'invitations', 'upgrade', 'permissions', 'cell', 'signal', 'report', 'prediction', 'crisis', 'future', 'letter'];
    for (const node of STORY_NODES) {
      expect(visuals).toContain(node.visual);
      expect(['idle', 'talking', 'thinking', 'analyzing', 'alert', 'complete']).toContain(node.cellState);
      expect(['prologue', 'explore', 'narrative', 'interaction', 'feedback']).toContain(node.kind);
      expect(CHAPTER_MAP[node.chapterId]).toBeTruthy();
      expect(node.sceneLabel.trim()).not.toBe('');
      expect(node.cellStatusLabel.trim()).not.toBe('');
      expect(node.dialogue(ctx).length).toBeGreaterThan(0);
      for (const line of node.dialogue(ctx)) expect(line.text.trim()).not.toBe('');
      if (node.kind === 'interaction') {
        expect(node.chapterId).toBe(getQuestion(node.questionId!).chapterId);
      } else {
        expect(node.questionId).toBeUndefined();
      }
    }
    expect(STORY_NODES.filter(n => n.kind === 'interaction').map(n => n.questionId)).toEqual(ids.filter(id => id !== 'Q03-2'));
    expect(STORY_NODES.filter(n => n.kind === 'explore').map(n => n.id)).toEqual(['ch3_explore']);
    expect(getQuestionNode('Q03-1')?.id).toBe('ch2_q03');
    expect(getQuestionNode('Q05')?.next).toBe('ch4_q06_1');
  });

  it('locks the first report question across duplicate submissions, reload and explicit review', async () => {
    const state = useGameStore.getState;
    const original = state();
    const task = makeTask(ids.slice(0, 5));
    try {
      sessionStorage.setItem(STORAGE_KEYS.currentSessionId, task.id);
      useGameStore.setState({ session: task, hydrated: true, error: null });
      await state().completeAnsweredNode();
      expect(state().session?.currentNodeId).toBe('ch3_q05');
      await Promise.all([
        state().answerQuestion('Q05', { optionIds: ['C'] }),
        state().answerQuestion('Q05', { optionIds: ['B'] }),
      ]);
      await state().advance();
      expect(state().session?.currentNodeId).toBe('ch3_q05');
      await state().hydrate();
      const saved = state().session?.answers.Q05;
      expect(saved?.optionIds).toEqual(['C']);
      expect(saved?.answerData.presentationOrder).toEqual(['C', 'A', 'B', 'D']);
      expect((await surveyService.listResponses()).filter(record => record.questionId === 'Q05')).toHaveLength(1);
      await state().completeAnsweredNode();
      await state().completeAnsweredNode();
      expect(state().session?.currentNodeId).toBe('ch4_q06_1');
    } finally {
      useGameStore.setState(original, true);
      sessionStorage.removeItem(STORAGE_KEYS.currentSessionId);
      await surveyService.clearAll();
    }
  });
});

describe('Chapters and optional reading', () => {
  it('indexes all chapters and exactly four general science cards', () => {
    expect(CHAPTERS.map(c => c.id)).toEqual(['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ending']);
    for (const chapter of CHAPTERS) {
      expect(chapter.title.trim()).not.toBe('');
      expect(chapter.objective.trim()).not.toBe('');
    }
    expect(KNOWLEDGE_CARDS.map(card => card.code)).toEqual(['K01', 'K02', 'K05', 'K07']);
    expect(KNOWLEDGE_CARDS.map(card => card.id)).toEqual(['k01', 'k02', 'k05', 'k07']);
    expect(Object.keys(KNOWLEDGE_MAP)).toEqual(['k01', 'k02', 'k05', 'k07']);
    const serialized = JSON.stringify(KNOWLEDGE_CARDS);
    expect(serialized).not.toMatch(/K03|K04|K06|R01|k03|k04|k06|r01/);
    for (const card of KNOWLEDGE_CARDS) {
      expect(KNOWLEDGE_MAP[card.id]).toBe(card);
      expect(card.summary.trim()).not.toBe('');
      expect(card.title.trim()).not.toBe('');
      expect(card.tagline.trim()).not.toBe('');
      expect(card.takeaway.trim()).not.toBe('');
      expect(card.continueLabel.trim()).not.toBe('');
      expect(card.sceneLead?.trim()).toBeTruthy();
      expect(card.points.length).toBeGreaterThanOrEqual(2);
      for (const point of card.points) {
        expect(point.label.trim()).not.toBe('');
        expect(point.text.trim()).not.toBe('');
      }
    }
  });

  it('unlocks cards only at the relevant answers and schedules the automatic scenes', () => {
    expect(getUnlockedCardIds()).toEqual([]);
    expect(getUnlockedCardIds(makeTask([]).answers)).toEqual([]);
    expect(getUnlockedCardIds(makeTask(['Q01']).answers)).toEqual(['k01']);
    expect(getUnlockedCardIds(makeTask(['Q01', 'Q02', 'Q03-1']).answers)).toEqual(['k01']);
    expect(getUnlockedCardIds(makeTask(ids.slice(0, 5)).answers)).toEqual(['k01', 'k02']);
    expect(getUnlockedCardIds(makeTask(ids.slice(0, 6)).answers)).toEqual(['k01', 'k02', 'k05']);
    expect(getUnlockedCardIds(makeTask(ids.slice(0, 8)).answers)).toEqual(['k01', 'k02', 'k05']);
    expect(getUnlockedCardIds(makeTask(ids.slice(0, 9)).answers)).toEqual(['k01', 'k02', 'k05', 'k07']);
    expect(getUnlockedCardIds(makeTask(ids).answers)).toEqual(['k01', 'k02', 'k05', 'k07']);
    expect(STORY_NODES.filter(node => node.knowledgeCards.length > 0).map(node => [node.id, node.knowledgeCards]))
      .toEqual([['ch1_fb01', ['k01']], ['ch2_fb03', ['k02']], ['ch5_q07', ['k07']]]);
    expect(STORY_NODE_MAP.ch1_fb01.next).toBe('ch1_q02');
    expect(STORY_NODE_MAP.ch1_q02.kind).toBe('interaction');
    expect(STORY_NODE_MAP.ch2_fb03.next).toBe('ch3_explore');
    expect(STORY_NODE_MAP.ch5_q06_3.next).toBe('ch5_q07');
    expect(STORY_NODE_MAP.ch5_q07.questionId).toBe('Q07');
    expect(STORY_NODE_MAP.ch3_q05.knowledgeCards).toEqual([]);
  });

  it('keeps early cards free of later evidence and ties K01/K02 to the recent choices', () => {
    for (const direction of DIRECTION_ORDER) {
      const summary = getKnowledgeSummary(KNOWLEDGE_MAP.k01, direction);
      expect(summary).toContain(DIRECTIONS[direction].title);
      expect(summary).toContain(DIRECTIONS[direction].example);
      expect(KNOWLEDGE_MAP.k01.points.map(point => point.label + point.text).join('')).toContain('不是真实细胞的完全复制品');
      expect(summary).not.toMatch(/黑盒|第二组|调整后的模型/);
    }
    expect(getKnowledgeSummary(KNOWLEDGE_MAP.k01, null)).toBe(KNOWLEDGE_MAP.k01.summary);
    expect(getKnowledgeSummary(KNOWLEDGE_MAP.k01)).toBe(KNOWLEDGE_MAP.k01.summary);
    expect(getKnowledgeSummary(KNOWLEDGE_MAP.k02)).toBe(KNOWLEDGE_MAP.k02.summary);
    const task = makeTask(ids.slice(0, 5));
    const k02Summary = getKnowledgeSummary(KNOWLEDGE_MAP.k02, task.branch.directionId, task.branch);
    expect(k02Summary).toContain(getOptionLabel('Q03-1', 'C'));
    expect(k02Summary).toContain(getOptionLabel('Q03-2', 'A'));
    expect(k02Summary).toContain('能力与权限');
    expect(k02Summary).not.toMatch(/黑盒|第二组|调整后的模型/);
    expect(KNOWLEDGE_MAP.k02.points.map(point => point.label)).toEqual(['AI 能参与的事', '能不能自主执行']);
  });

  it('frames K05 as optional explainability reading and K07 as error-feedback-verification', () => {
    expect(KNOWLEDGE_MAP.k01.title).toBe('虚拟细胞能做什么');
    expect(KNOWLEDGE_MAP.k01.after).toBe('Q01');
    expect(KNOWLEDGE_MAP.k02.title).toBe('当 AI 助手遇见虚拟细胞');
    expect(KNOWLEDGE_MAP.k02.after).toBe('Q03-2');
    expect(KNOWLEDGE_MAP.k05.title).toBe('AI 的黑盒');
    expect(KNOWLEDGE_MAP.k05.after).toBe('Q05');
    expect(KNOWLEDGE_MAP.k05.points.map(point => point.label)).toEqual(['预测结果', '数据依据', '内部过程']);
    expect(KNOWLEDGE_MAP.k05.takeaway).toContain('可解释性');
    expect(KNOWLEDGE_MAP.k07.title).toBe('模型如何从错误中学习');
    expect(KNOWLEDGE_MAP.k07.after).toBe('Q06-3');
    expect(KNOWLEDGE_MAP.k07.points.map(point => point.label)).toEqual(['发现错误', '调整模型', '独立验证']);
    expect(KNOWLEDGE_MAP.k07.summary).toContain('第二组实验');
    expect(KNOWLEDGE_MAP.k07.takeaway).toContain('不等于预测已经可靠');
    expect(KNOWLEDGE_MAP.k07.takeaway).toContain('独立验证');
    expect(KNOWLEDGE_MAP.k07.sceneLead).toContain('实验反馈');
  });
});
