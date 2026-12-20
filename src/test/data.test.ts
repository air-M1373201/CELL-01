import { describe, expect, it } from 'vitest';
import {
  DIMENSION_META,
  QUESTIONS,
  QUESTION_MAP,
  SAFEGUARD_ITEMS,
  TRUST_OPTIONS,
  TRUST_STAGES,
  UPGRADE_AREAS,
  UPGRADE_TOTAL_POINTS,
  getOptionLabel,
  getQuestion,
  getShortOptionLabel,
  getTrustOption,
} from '../data/questions';
import {
  COMPLETE_NODE_ID,
  FIRST_STORY_NODE_ID,
  STORY_NODES,
  STORY_NODE_MAP,
  STORY_START_NODE_ID,
  getNextNodeId,
  getQuestionNode,
  getStoryNode,
} from '../data/story';
import { CHAPTERS, CHAPTER_MAP, TOTAL_QUESTIONS } from '../data/chapters';
import { DIRECTION_OPTION_MAP, DIRECTION_ORDER, DIRECTIONS } from '../data/directions';
import { KNOWLEDGE_CARDS } from '../data/knowledge';
import { getStoryContext } from '../game/branching';
import { makeSession } from './helpers';

describe('正式调研题目（15 题）', () => {
  it('题目数量、编号与顺序完整', () => {
    expect(QUESTIONS).toHaveLength(15);
    expect(TOTAL_QUESTIONS).toBe(15);
    const ids = QUESTIONS.map((q) => q.id);
    expect(ids).toEqual([
      'Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08',
      'Q11', 'Q12', 'Q13', 'Q14', 'Q15', 'Q16', 'Q17',
    ]);
    expect(ids).not.toContain('Q09');
    expect(ids).not.toContain('Q10');
    QUESTIONS.forEach((q) => {
      // 保留原始题号，Q09/Q10 移除后其余题目不重新编号
      expect(q.number).toBe(Number(q.id.slice(1)));
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.title.trim().length).toBeGreaterThan(0);
      expect(q.researchPurpose.trim().length).toBeGreaterThan(0);
      expect(DIMENSION_META[q.dimension]).toBeTruthy();
      expect(CHAPTER_MAP[q.chapterId]).toBeTruthy();
      expect(QUESTION_MAP[q.id]).toBe(q);
    });
  });

  it('各题选项与正式调研内容一致', () => {
    expect(QUESTIONS.find((q) => q.id === 'Q01')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(QUESTIONS.find((q) => q.id === 'Q02')!.options.map((o) => o.id)).toEqual(UPGRADE_AREAS.map((a) => a.id));
    expect(UPGRADE_AREAS).toHaveLength(5);
    expect(UPGRADE_TOTAL_POINTS).toBe(6);
    expect(QUESTIONS.find((q) => q.id === 'Q03')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C']);
    expect(QUESTIONS.find((q) => q.id === 'Q04')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q05')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q06')!.options.map((o) => o.id)).toEqual([
      'basis', 'process', 'limitations', 'human_review', 'validation',
    ]);
    expect(QUESTIONS.find((q) => q.id === 'Q07')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q13')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q15')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(SAFEGUARD_ITEMS.map((s) => s.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
    expect(QUESTIONS.find((q) => q.id === 'Q16')!.options).toHaveLength(8);
    expect(QUESTIONS.find((q) => q.id === 'Q17')!.kind).toBe('open');
    expect(QUESTIONS.find((q) => q.id === 'Q17')!.options).toHaveLength(0);
  });

  it('Q06 为五选二的信息优先级题目', () => {
    const q06 = getQuestion('Q06');
    expect(q06.kind).toBe('priority-pair');
    expect(q06.prompt).toContain('两项');
    expect(q06.options.map((o) => o.id)).toEqual(['basis', 'process', 'limitations', 'human_review', 'validation']);
    expect(q06.options[0].label).toBe('你是根据什么得出这个结果的？');
  });

  it('信任量表包含 6 个选项与 4 个阶段，T1–T5 计分 0–4、T6 不计分', () => {
    expect(TRUST_OPTIONS.map((t) => t.id)).toEqual(['T1', 'T2', 'T3', 'T4', 'T5', 'T6']);
    expect(TRUST_OPTIONS.map((t) => t.score)).toEqual([0, 1, 2, 3, 4, null]);
    expect(TRUST_STAGES.map((s) => s.questionId)).toEqual(['Q08', 'Q11', 'Q12', 'Q14']);
    expect(TRUST_STAGES.map((s) => s.label)).toEqual(['初始信任', '信任建立', '信任受损', '信任修复']);
    for (const stage of TRUST_STAGES) {
      const q = getQuestion(stage.questionId);
      expect(q.kind).toBe('trust');
      expect(q.options.map((o) => o.id)).toEqual(TRUST_OPTIONS.map((t) => t.id));
    }
    expect(getTrustOption('T6')?.score).toBeNull();
    expect(getTrustOption('T5')?.score).toBe(4);
    expect(getTrustOption('X')).toBeNull();
  });

  it('标签工具函数可用', () => {
    expect(getOptionLabel('Q01', 'A')).toContain('疾病研究');
    expect(getShortOptionLabel('Q01', 'A')).toBe('疾病研究');
    expect(getOptionLabel('Q08', 'T6')).toBe('信息不足，无法判断');
    expect(getShortOptionLabel('Q04', 'B')).toBe('分级授权');
    expect(getOptionLabel('Q15', 'E')).toContain('专业人员');
  });

  it('15 题覆盖三大调研维度', () => {
    const primary = QUESTIONS.map((q) => q.dimension);
    expect(primary.filter((d) => d === 'expectation').length).toBeGreaterThan(0);
    expect(primary.filter((d) => d === 'concern').length).toBeGreaterThan(0);
    expect(primary.filter((d) => d === 'trust').length).toBeGreaterThan(0);
  });
});

describe('剧情结构', () => {
  it('从序章出发可沿剧情推进走完全部节点并抵达结局，无孤立节点', () => {
    const visited = new Set<string>();
    const order: string[] = [];
    let cursor: string | null = FIRST_STORY_NODE_ID;
    let guard = 0;
    while (cursor && cursor !== COMPLETE_NODE_ID) {
      expect(visited.has(cursor)).toBe(false);
      const node = getStoryNode(cursor);
      expect(node).toBeTruthy();
      visited.add(cursor);
      order.push(cursor);
      cursor = node!.kind === 'prologue' ? STORY_START_NODE_ID : getNextNodeId(node!);
      guard += 1;
      expect(guard).toBeLessThanOrEqual(STORY_NODES.length + 2);
    }
    expect(cursor).toBe(COMPLETE_NODE_ID);
    expect(visited.size).toBe(STORY_NODES.length);
    STORY_NODES.forEach((n) => expect(visited.has(n.id)).toBe(true));
    expect(STORY_NODE_MAP[COMPLETE_NODE_ID]).toBeUndefined();
    expect(order[0]).toBe('prologue');
    expect(order[order.length - 1]).toBe('ch6_fb17');
    expect(getNextNodeId(getQuestionNode('Q17')!)).toBe('ch6_fb17');
    expect(getNextNodeId(getStoryNode('ch6_fb17')!)).toBe(COMPLETE_NODE_ID);
  });

  it('每个互动节点对应一道正式调研题，且 15 题顺序与题号一致', () => {
    const questionNodes = STORY_NODES.filter((n) => n.questionId);
    expect(questionNodes.map((n) => n.questionId)).toEqual(QUESTIONS.map((q) => q.id));
    for (const q of QUESTIONS) {
      const node = getQuestionNode(q.id);
      expect(node).toBeTruthy();
      expect(node!.kind).toBe('interaction');
    }
    const interactionNodes = STORY_NODES.filter((n) => n.kind === 'interaction');
    interactionNodes.forEach((n) => expect(QUESTION_MAP[n.questionId ?? '']).toBeTruthy());
    expect(STORY_START_NODE_ID).toBe(questionNodes[0].id);
  });

  it('反馈节点不承载题目，且包含结尾节点', () => {
    const feedbackNodes = STORY_NODES.filter((n) => n.kind === 'feedback');
    expect(feedbackNodes.length).toBeGreaterThanOrEqual(15);
    feedbackNodes.forEach((n) => {
      expect(n.questionId).toBeUndefined();
      expect(typeof n.next).toBe('string');
    });
    const last = STORY_NODES[STORY_NODES.length - 1];
    expect(last.next).toBe(COMPLETE_NODE_ID);
  });

  it('所有节点使用合法的场景、状态与章节', () => {
    const visuals = [
      'core', 'invitations', 'upgrade', 'link', 'permissions', 'cell', 'signal', 'report',
      'showcase', 'prediction', 'crisis', 'investigation', 'future', 'letter',
    ];
    const states = ['idle', 'talking', 'thinking', 'analyzing', 'alert', 'complete'];
    const kinds = ['prologue', 'explore', 'narrative', 'interaction', 'feedback'];
    const chapterIds = CHAPTERS.map((c) => c.id);
    const ids = new Set<string>();
    STORY_NODES.forEach((n) => {
      expect(ids.has(n.id)).toBe(false);
      ids.add(n.id);
      expect(visuals).toContain(n.visual);
      expect(states).toContain(n.cellState);
      expect(kinds).toContain(n.kind);
      expect(chapterIds).toContain(n.chapterId);
      expect(n.sceneLabel.trim().length).toBeGreaterThan(0);
      expect(n.cellStatusLabel.trim().length).toBeGreaterThan(0);
    });
  });
});

describe('方向、章节与知识卡数据', () => {
  it('四个研究方向与选项 A–D 一一对应', () => {
    expect(DIRECTION_ORDER).toHaveLength(4);
    expect(Object.keys(DIRECTION_OPTION_MAP)).toEqual(['A', 'B', 'C', 'D']);
    expect(new Set(Object.values(DIRECTION_OPTION_MAP)).size).toBe(4);
    DIRECTION_ORDER.forEach((id) => {
      const dir = DIRECTIONS[id];
      expect(dir.id).toBe(id);
      expect(dir.title.length).toBeGreaterThan(0);
      expect(dir.programName.length).toBeGreaterThan(0);
      expect(dir.modelSystem.length).toBeGreaterThan(0);
      expect(dir.unexpectedFinding.length).toBeGreaterThan(0);
      expect(dir.predictionBasis.length).toBeGreaterThan(0);
      expect(dir.analysisLogic.length).toBeGreaterThan(0);
      expect(dir.modelLimitations.length).toBeGreaterThan(0);
      expect(dir.validationResult.length).toBeGreaterThan(0);
    });
    expect(DIRECTION_OPTION_MAP.A).toBe('disease');
    expect(DIRECTION_OPTION_MAP.B).toBe('drug');
    expect(DIRECTION_OPTION_MAP.C).toBe('personalized');
    expect(DIRECTION_OPTION_MAP.D).toBe('basic');
  });

  it('章节定义与 7 张科普知识卡完整', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ending']);
    CHAPTERS.forEach((c) => {
      expect(c.title.trim().length).toBeGreaterThan(0);
      expect(c.objective.trim().length).toBeGreaterThan(0);
    });
    expect(KNOWLEDGE_CARDS).toHaveLength(7);
    expect(KNOWLEDGE_CARDS.map((card) => card.code)).toEqual(['K01', 'K02', 'K03', 'K04', 'K05', 'K06', 'K07']);
    const ctx = getStoryContext(makeSession());
    const autoNodes: string[] = [];
    KNOWLEDGE_CARDS.forEach((card) => {
      expect(card.title.length).toBeGreaterThan(0);
      expect(card.tagline.length).toBeGreaterThan(0);
      expect(card.summary.length).toBeGreaterThan(0);
      expect(card.points.length).toBeGreaterThan(0);
      if (card.id === 'k04') {
        expect(card.triggerNodeId).toBeNull();
      } else {
        expect(card.triggerNodeId).toBeTruthy();
        expect(card.triggerLine).toBeTruthy();
        const node = STORY_NODE_MAP[card.triggerNodeId!];
        expect(node).toBeTruthy();
        const lines = node!.dialogue(ctx);
        expect(lines.some((l) => l.text.includes(card.triggerLine!))).toBe(true);
        autoNodes.push(card.triggerNodeId!);
      }
    });
    expect(new Set(autoNodes).size).toBe(autoNodes.length);
  });
});
