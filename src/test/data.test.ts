import { describe, expect, it } from 'vitest';
import {
  DIMENSION_META,
  MAIN_QUESTIONS,
  OPTIONAL_QUESTIONS,
  QUESTIONS,
  QUESTION_MAP,
  REAUTH_OPTIONS,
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
import {
  GENERAL_CARDS,
  KNOWLEDGE_CARDS,
  RESEARCH_CARDS,
  getAutoCardsForNode,
  getAutoLineIndex,
  getCardIdByCode,
  getKnowledgeCategoryLabel,
  getKnowledgeSummary,
  getPendingAutoCard,
  getReportEntryCard,
  getResearchArchiveSections,
  getUnlockedCardIds,
  isArchiveOnlyCard,
} from '../data/knowledge';
import { getStoryContext } from '../game/branching';
import { makeSession } from './helpers';
import type { KnowledgeId } from '../game/types';

describe('正式调研题目（12 道主线 + 1 道选填）', () => {
  it('题目数量、编号与顺序完整', () => {
    expect(QUESTIONS).toHaveLength(13);
    expect(MAIN_QUESTIONS).toHaveLength(12);
    expect(OPTIONAL_QUESTIONS.map((q) => q.id)).toEqual(['Q17']);
    expect(TOTAL_QUESTIONS).toBe(12);
    expect(MAIN_QUESTIONS.some((q) => q.id === 'Q17')).toBe(false);
    const ids = QUESTIONS.map((q) => q.id);
    expect(ids).toEqual([
      'Q01', 'Q02', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08',
      'Q11', 'Q12', 'Q14', 'Q15', 'Q16', 'Q17',
    ]);
    expect(ids).not.toContain('Q03');
    expect(ids).not.toContain('Q09');
    expect(ids).not.toContain('Q10');
    expect(ids).not.toContain('Q13');
    QUESTIONS.forEach((q) => {
      // 保留原始题号，删除的题目不重新编号
      expect(q.number).toBe(Number(q.id.slice(1)));
      expect(q.prompt.trim().length).toBeGreaterThan(0);
      expect(q.title.trim().length).toBeGreaterThan(0);
      expect(q.researchPurpose.trim().length).toBeGreaterThan(0);
      expect(DIMENSION_META[q.dimension]).toBeTruthy();
      expect(CHAPTER_MAP[q.chapterId]).toBeTruthy();
      expect(QUESTION_MAP[q.id]).toBe(q);
    });
  });

  it('各题选项与正式调研内容一致（已取消回避性选项）', () => {
    expect(QUESTIONS.find((q) => q.id === 'Q01')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q01')!.options.some((o) => /随机|不确定|系统替/.test(o.label))).toBe(false);
    expect(QUESTIONS.find((q) => q.id === 'Q02')!.options.map((o) => o.id)).toEqual(UPGRADE_AREAS.map((a) => a.id));
    expect(UPGRADE_AREAS).toHaveLength(5);
    expect(UPGRADE_TOTAL_POINTS).toBe(6);
    expect(QUESTIONS.find((q) => q.id === 'Q04')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C']);
    expect(QUESTIONS.find((q) => q.id === 'Q05')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q06')!.options.map((o) => o.id)).toEqual([
      'basis', 'process', 'limitations', 'human_review', 'validation',
    ]);
    expect(QUESTIONS.find((q) => q.id === 'Q07')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(QUESTIONS.find((q) => q.id === 'Q15')!.options.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(REAUTH_OPTIONS.map((o) => o.id)).toEqual(['A', 'B', 'C', 'D']);
    expect(REAUTH_OPTIONS.some((o) => /等待|建议|不确定/.test(o.label))).toBe(false);
    expect(SAFEGUARD_ITEMS.map((s) => s.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(SAFEGUARD_ITEMS.some((s) => /其他|不确定/.test(s.label))).toBe(false);
    expect(QUESTIONS.find((q) => q.id === 'Q16')!.options).toHaveLength(7);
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
    expect(getOptionLabel('Q15', 'D')).toContain('暂停AI自主调整虚拟研究方案的权限');
    expect(getOptionLabel('Q15', 'E')).toBe('E');
  });

  it('12 道主线题覆盖三大调研维度', () => {
    const primary = MAIN_QUESTIONS.map((q) => q.dimension);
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
    expect(STORY_NODES).toHaveLength(28);
    expect(getNextNodeId(getStoryNode('ch6_fb17')!)).toBe(COMPLETE_NODE_ID);
    expect(getNextNodeId(getStoryNode('ch6_q16')!)).toBe('ch6_fb17');
    expect(getStoryNode('ch6_fb16')).toBeNull();
    expect(getStoryNode('ch4_q09')).toBeNull();
    expect(getQuestionNode('Q17')).toBeNull();
    expect(getQuestionNode('Q03')).toBeNull();
    expect(getQuestionNode('Q13')).toBeNull();
    expect(order).toContain('ch2_link');
    expect(getNextNodeId(getStoryNode('ch1_fb02')!)).toBe('ch2_link');
    expect(getNextNodeId(getStoryNode('ch2_link')!)).toBe('ch2_q04');
    // 第 4 章精简后的连续节点：Q08 → ch4_fb08 → ch4_q10 → ch4_q11
    expect(getNextNodeId(getStoryNode('ch4_q08')!)).toBe('ch4_fb08');
    expect(getNextNodeId(getStoryNode('ch4_fb08')!)).toBe('ch4_q10');
    expect(getNextNodeId(getStoryNode('ch4_q10')!)).toBe('ch4_q11');
    expect(order.indexOf('ch4_q08')).toBeLessThan(order.indexOf('ch4_fb08'));
    expect(order.indexOf('ch4_fb08')).toBeLessThan(order.indexOf('ch4_q10'));
    expect(order.indexOf('ch4_q10')).toBeLessThan(order.indexOf('ch4_q11'));
    // 第 3 章精简后的连续节点：Q07 → ch3_fb07 → Q08
    expect(getNextNodeId(getStoryNode('ch3_q07')!)).toBe('ch3_fb07');
    expect(getNextNodeId(getStoryNode('ch3_fb07')!)).toBe('ch4_q08');
    expect(getNextNodeId(getStoryNode('ch3_fb06')!)).toBe('ch3_q07');
  });

  it('每个互动节点对应一道正式主线题，且 12 题顺序与题号一致', () => {
    const questionNodes = STORY_NODES.filter((n) => n.questionId);
    expect(questionNodes.map((n) => n.questionId)).toEqual(MAIN_QUESTIONS.map((q) => q.id));
    for (const q of MAIN_QUESTIONS) {
      const node = getQuestionNode(q.id);
      expect(node).toBeTruthy();
      expect(node!.kind).toBe('interaction');
    }
    const interactionNodes = STORY_NODES.filter((n) => n.kind === 'interaction');
    expect(interactionNodes).toHaveLength(12);
    interactionNodes.forEach((n) => expect(QUESTION_MAP[n.questionId ?? '']).toBeTruthy());
    expect(STORY_START_NODE_ID).toBe(questionNodes[0].id);
  });

  it('反馈节点不承载题目，且包含结尾节点', () => {
    const feedbackNodes = STORY_NODES.filter((n) => n.kind === 'feedback');
    expect(feedbackNodes.length).toBeGreaterThanOrEqual(MAIN_QUESTIONS.length);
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
      'showcase', 'prediction', 'crisis', 'future', 'letter',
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

  it('章节定义与 7 张通用科普卡 + 1 张科研档案卡完整', () => {
    expect(CHAPTERS.map((c) => c.id)).toEqual(['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ending']);
    CHAPTERS.forEach((c) => {
      expect(c.title.trim().length).toBeGreaterThan(0);
      expect(c.objective.trim().length).toBeGreaterThan(0);
    });
    expect(KNOWLEDGE_CARDS).toHaveLength(8);
    expect(KNOWLEDGE_CARDS.map((card) => card.code)).toEqual(['K01', 'K02', 'K03', 'K04', 'K05', 'K06', 'K07', 'R01']);
    expect(KNOWLEDGE_CARDS.map((card) => card.id)).toEqual(['k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07', 'r01']);
    expect(GENERAL_CARDS.map((card) => card.id)).toEqual(['k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07']);
    expect(RESEARCH_CARDS.map((card) => card.id)).toEqual(['r01']);
    expect(getCardIdByCode('K05')).toBe('k05');
    expect(getCardIdByCode('R01')).toBe('r01');
    expect(getCardIdByCode('K99')).toBeNull();
    expect(getKnowledgeCategoryLabel('general')).toBe('通用科普');
    expect(getKnowledgeCategoryLabel('research')).toBe('科研档案');
    KNOWLEDGE_CARDS.forEach((card) => {
      expect(card.title.length).toBeGreaterThan(0);
      expect(card.tagline.length).toBeGreaterThan(0);
      expect(card.points.length).toBeGreaterThan(0);
    });
    GENERAL_CARDS.forEach((card) => {
      const hanzi = card.summary.replace(/[^\u4e00-\u9fff]/g, '').length;
      expect(hanzi).toBeGreaterThanOrEqual(150);
      expect(hanzi).toBeLessThanOrEqual(220);
    });
    const r01 = RESEARCH_CARDS[0];
    expect(r01.category).toBe('research');
    expect(r01.summary).toContain('科研证据');
    expect(r01.summary).toContain('科普箱');
    expect(r01.summary.replace(/[^\u4e00-\u9fff]/g, '').length).toBeGreaterThanOrEqual(120);
    // K01 按研究方向提供定制文案，且四个方向均有对应介绍
    const k01 = KNOWLEDGE_CARDS.find((card) => card.id === 'k01')!;
    expect(k01.summaryByDirection?.disease).toContain('疾病研究');
    expect(k01.summaryByDirection?.disease).toContain('疾病机制模拟项目');
    expect(k01.summaryByDirection?.drug).toContain('药物研发');
    expect(k01.summaryByDirection?.drug).toContain('候选药物作用评估');
    expect(k01.summaryByDirection?.personalized).toContain('个体化医学研究');
    expect(k01.summaryByDirection?.personalized).toContain('个体差异响应模拟');
    expect(k01.summaryByDirection?.basic).toContain('基础生命科学研究');
    expect(k01.summaryByDirection?.basic).toContain('细胞应激响应模拟');
    expect(getKnowledgeSummary(k01, 'drug')).toBe(k01.summaryByDirection!.drug);
    expect(getKnowledgeSummary(k01, 'basic')).toBe(k01.summaryByDirection!.basic);
    expect(getKnowledgeSummary(k01, null)).toBe(k01.summary);
    expect(getKnowledgeSummary(k01, undefined)).toBe(k01.summary);
    expect(getKnowledgeSummary(r01, 'disease')).toBe(r01.summary);
  });

  it('科普箱解锁规则：已收起/已读卡片与自由查阅卡 K04，未解锁卡片不暴露', () => {
    expect(getUnlockedCardIds(new Set())).toEqual(['k04']);
    expect(getUnlockedCardIds([])).toEqual(['k04']);
    expect(getUnlockedCardIds(new Set<KnowledgeId>(['k01', 'r01']))).toEqual(['k01', 'k04', 'r01']);
    expect(getUnlockedCardIds(new Set<KnowledgeId>(['k03']))).toEqual(['k03', 'k04']);
    expect(getUnlockedCardIds(new Set<KnowledgeId>(['k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07', 'r01']))).toEqual([
      'k01', 'k02', 'k03', 'k04', 'k05', 'k06', 'k07', 'r01',
    ]);
    // 旧版本“已跳过”的卡片同样视为已解锁
    expect(getUnlockedCardIds(new Set<KnowledgeId>(['k06']))).toEqual(['k04', 'k06']);
  });

  it('科普卡片按剧情情境触发：6 张自动卡、1 张报告入口卡、1 张仅档案卡', () => {
    const ctx = getStoryContext(makeSession());
    const autoCards = KNOWLEDGE_CARDS.filter((c) => c.trigger.type === 'auto');
    expect(autoCards.map((c) => c.id)).toEqual(['k01', 'k02', 'k03', 'k06', 'k07', 'r01']);

    const nodeByCard: Record<string, string> = {
      k01: 'ch1_fb01',
      k02: 'ch2_link',
      k03: 'ch3_q05',
      r01: 'ch4_fb08',
      k06: 'ch5_fb12',
      k07: 'ch5_fb14',
    };
    for (const card of autoCards) {
      expect(card.trigger.type).toBe('auto');
      if (card.trigger.type !== 'auto') continue;
      expect(card.trigger.nodeId).toBe(nodeByCard[card.id]);
      expect(card.triggerLine).toBeTruthy();
      const node = STORY_NODE_MAP[card.trigger.nodeId];
      expect(node).toBeTruthy();
      const lines = node!.dialogue(ctx);
      const lineIndex = lines.findIndex((l) => l.text.includes(card.triggerLine!));
      expect(lineIndex).toBeGreaterThanOrEqual(0);
      expect(lineIndex).toBe(getAutoLineIndex(card, lines.length));
      expect(getAutoCardsForNode(card.trigger.nodeId).map((c) => c.id)).toContain(card.id);
      expect(getPendingAutoCard(card.trigger.nodeId, undefined)?.id).toBe(card.id);
      expect(getPendingAutoCard(card.trigger.nodeId, [card.id])).toBeNull();
    }
    // 触发节点互不重复
    const autoNodes = autoCards.map((c) => (c.trigger.type === 'auto' ? c.trigger.nodeId : ''));
    expect(new Set(autoNodes).size).toBe(autoNodes.length);

    // K01：完成 Q01 研究方向选择之后、进入升级规划（Q02）之前出现，不再提前到序章
    const k01Card = KNOWLEDGE_CARDS.find((c) => c.id === 'k01')!;
    expect(k01Card.trigger).toEqual({ type: 'auto', nodeId: 'ch1_fb01', afterLineIndex: 1 });
    expect(getNextNodeId(STORY_NODE_MAP.ch1_q01)).toBe('ch1_fb01');
    expect(getNextNodeId(STORY_NODE_MAP.ch1_fb01)).toBe('ch1_q02');
    expect(getAutoCardsForNode('prologue')).toEqual([]);
    expect(getAutoCardsForNode('ch1_q01')).toEqual([]);
    const fb01Lines = STORY_NODE_MAP.ch1_fb01.dialogue(ctx);
    expect(fb01Lines).toHaveLength(2);
    expect(fb01Lines[0].text).toContain('疾病研究');
    expect(fb01Lines[0].text).toContain('疾病机制模拟项目');
    expect(fb01Lines[1].text).toContain(k01Card.triggerLine!);
    expect(getAutoLineIndex(k01Card, fb01Lines.length)).toBe(1);
    expect(getPendingAutoCard('ch1_fb01', undefined)?.id).toBe('k01');
    // 卡片正文随所选方向变化，不提前介绍尚未发生的事件
    for (const [option, dirId, title] of [
      ['A', 'disease', '疾病研究'],
      ['B', 'drug', '药物研发'],
      ['C', 'personalized', '个体化医学研究'],
      ['D', 'basic', '基础生命科学研究'],
    ] as const) {
      const dirSession = makeSession({ directionOption: option });
      const dirCtx = getStoryContext(dirSession);
      expect(dirCtx.direction?.id).toBe(dirId);
      expect(getKnowledgeSummary(k01Card, dirCtx.direction?.id)).toContain(title);
      expect(STORY_NODE_MAP.ch1_fb01.dialogue(dirCtx)[0].text).toContain(title);
    }
    const k01Body = getKnowledgeSummary(k01Card, 'disease');
    expect(k01Body).not.toContain('黑盒');
    expect(k01Body).not.toContain('新证据');

    // K03：Q05 异常出现后、正式作答前的台词触发（互动节点仍在等待作答）
    const k03 = KNOWLEDGE_CARDS.find((c) => c.id === 'k03')!;
    expect(k03.trigger).toEqual({ type: 'auto', nodeId: 'ch3_q05', afterLineIndex: 2 });
    const q05Node = STORY_NODE_MAP.ch3_q05;
    expect(q05Node.kind).toBe('interaction');
    expect(q05Node.questionId).toBe('Q05');
    const q05Lines = q05Node.dialogue(ctx);
    expect(getAutoLineIndex(k03, q05Lines.length)).toBe(q05Lines.length - 1);

    // K05：Q06 锁定报告「推理过程」条目入口
    const k05 = KNOWLEDGE_CARDS.find((c) => c.id === 'k05')!;
    expect(k05.trigger).toEqual({ type: 'report-entry', questionId: 'Q06', itemId: 'process' });
    expect(k05.triggerLine).toBeTruthy();
    expect(getReportEntryCard('Q06', 'process')?.id).toBe('k05');
    expect(getReportEntryCard('Q06', 'basis')).toBeNull();
    expect(getAutoCardsForNode('ch3_fb06').some((c) => c.id === 'k05')).toBe(false);

    // K04：四方向剧情均无相似性分析场景，仅保留在知识档案（科普箱）中自由查阅
    const k04 = KNOWLEDGE_CARDS.find((c) => c.id === 'k04')!;
    expect(k04.trigger).toEqual({ type: 'archive-only' });
    expect(k04.triggerLine).toBeUndefined();
    expect(isArchiveOnlyCard(k04)).toBe(true);
    STORY_NODES.forEach((n) => {
      expect(getAutoCardsForNode(n.id).some((c) => c.id === 'k04')).toBe(false);
      expect(getPendingAutoCard(n.id, undefined)?.id).not.toBe('k04');
    });
    expect(getAutoLineIndex(k04, 3)).toBe(-1);
  });

  it('R01 研究档案卡：位于 Q08 之后、Q10 之前，一次性呈现依据/过程/局限且不透露后续实验结果', () => {
    const ctx = getStoryContext(makeSession());
    const r01 = KNOWLEDGE_CARDS.find((c) => c.id === 'r01')!;
    expect(r01.category).toBe('research');
    expect(r01.trigger).toEqual({ type: 'auto', nodeId: 'ch4_fb08', afterLineIndex: 1 });
    expect(isArchiveOnlyCard(r01)).toBe(false);
    expect(getReportEntryCard('Q06', 'process')?.id).toBe('k05');

    // 剧情顺序：Q08（初始信任）→ ch4_fb08（信任标记已记录 + R01）→ ch4_q10（人工审核）→ ch4_q11（独立验证）
    const order = ['ch3_fb07', 'ch4_q08', 'ch4_fb08', 'ch4_q10', 'ch4_q11'];
    const fb08Lines = STORY_NODE_MAP.ch4_fb08.dialogue(ctx);
    expect(fb08Lines).toHaveLength(2);
    expect(fb08Lines[0].text).toContain('信任');
    expect(fb08Lines[1].text).toContain(r01.triggerLine!);
    expect(getAutoLineIndex(r01, fb08Lines.length)).toBe(1);
    expect(getNextNodeId(STORY_NODE_MAP.ch4_q08)).toBe('ch4_fb08');
    expect(getNextNodeId(STORY_NODE_MAP.ch4_fb08)).toBe('ch4_q10');
    expect(STORY_NODE_MAP.ch4_q10.kind).toBe('narrative');
    expect(STORY_NODE_MAP.ch4_q10.questionId).toBeUndefined();
    expect(getNextNodeId(STORY_NODE_MAP.ch4_q10)).toBe('ch4_q11');
    expect(order).toHaveLength(5);
    // R01 不会早于 Q08 的初始信任测量触发
    STORY_NODES.forEach((n) => {
      if (getAutoCardsForNode(n.id).some((c) => c.id === 'r01')) {
        expect(order.indexOf(n.id)).toBeGreaterThan(order.indexOf('ch4_q08'));
      }
    });

    // 分段正文：预测依据 / 推理过程 / 局限与不确定性，取自当前研究方向，不含后续验证/新证据/修正结果
    for (const dirId of DIRECTION_ORDER) {
      const dirCtx = getStoryContext(makeSession({ directionOption: { disease: 'A', drug: 'B', personalized: 'C', basic: 'D' }[dirId] as 'A' | 'B' | 'C' | 'D' }));
      const dir = dirCtx.direction!;
      const sections = getResearchArchiveSections(dir);
      expect(sections.map((s) => s.key)).toEqual(['basis', 'logic', 'limitations']);
      expect(sections.map((s) => s.label)).toEqual(['预测依据', '推理过程', '局限与不确定性']);
      expect(sections.every((s) => s.text.length > 10 && s.icon.length > 0)).toBe(true);
      expect(sections[0].text).toBe(dir.predictionBasis);
      expect(sections[1].text).toBe(dir.analysisLogic);
      expect(sections[2].text).toBe(dir.modelLimitations);
      const joined = sections.map((s) => s.text).join('\n');
      expect(joined).not.toContain(dir.validationResult);
      expect(joined).not.toContain(dir.newEvidenceFinding);
      expect(joined).not.toContain(dir.correctionReport);
      expect(joined).not.toContain(dir.unexpectedFinding);
      expect(joined).not.toContain('验证结果');
      expect(joined).not.toContain('独立验证显示');
    }
    // 无方向时安全回退
    const fallback = getResearchArchiveSections(null);
    expect(fallback).toHaveLength(3);
    fallback.forEach((s) => expect(s.text.length).toBeGreaterThan(10));
  });
});
