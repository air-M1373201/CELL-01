import { DIRECTIONS, PREDICTION } from './directions';
import type { DirectionId, GameSession, KnowledgeCategory, KnowledgeId, QuestionId } from '../game/types';

export interface KnowledgeCardDef {
  id: KnowledgeId;
  category: KnowledgeCategory;
  code: string;
  title: string;
  tagline: string;
  summary: string;
  after?: QuestionId;
}

export const KNOWLEDGE_CARDS: KnowledgeCardDef[] = [
  {
    id: 'k01', category: 'general', code: 'K01', title: '虚拟细胞能做什么', after: 'Q01',
    tagline: '虚拟细胞模型',
    summary: '虚拟细胞是计算机里的细胞模型。它能帮助我们先在电脑上比较不同情况，再决定哪些线索值得追查。',
  },
  {
    id: 'k02', category: 'general', code: 'K02', title: '当 AI 助手遇见虚拟细胞', after: 'Q03-2',
    tagline: '能力与权限',
    summary: '虚拟细胞用来模拟变化。AI 助手可以接收目标、安排任务、解读模拟结果。它能做到哪些事，和你允许它做哪些事，可以分开决定。',
  },
  {
    id: 'k03', category: 'general', code: 'K03', title: '数据不足时怎样预测', after: 'Q05',
    tagline: '数据覆盖范围',
    summary: '缺少直接记录时，模型会参考已有数据里的规律。如果新情况与旧记录相差很大，原来适用的规律就可能失效。',
  },
  {
    id: 'k04', category: 'general', code: 'K04', title: '相似在哪里',
    tagline: '比较的维度',
    summary: '两个细胞的外形接近，恢复所需的时间却可能不同。说它们相似之前，先问一句，比较的是外形、活动，还是恢复时间？',
  },
  {
    id: 'k05', category: 'general', code: 'K05', title: 'AI 的黑盒', after: 'Q05',
    tagline: '分析过程与解释',
    summary: '知道模型看过哪些数据，不等于能解释它为什么给出某个判断。可以回看报告里“使用了什么”和“如何分析”这两个问题。',
  },
  {
    id: 'k06', category: 'general', code: 'K06', title: '预测与证据', after: 'Q08',
    tagline: '两个验证结果',
    summary: '第一组结果支持了预测，第二组却出现例外。两组记录都要保留，才能看出原来的判断可能忽略了哪些条件。',
  },
  {
    id: 'k07', category: 'general', code: 'K07', title: '模型如何从错误中学习', after: 'Q08',
    tagline: '旧例子与新数据',
    summary: '记录错误、调整模型、检查新表现是三件事。即使调整后的模型能解释旧例子，也要用从未见过的同类数据检查它的表现。',
  },
  {
    id: 'r01', category: 'research', code: 'R01', title: '初步预测研究档案', after: 'Q05',
    tagline: '初步预测时的记录', summary: '归档时尚未独立验证。此处保留初步报告原文。',
  },
];

export const KNOWLEDGE_MAP = Object.fromEntries(KNOWLEDGE_CARDS.map((c) => [c.id, c])) as Record<KnowledgeId, KnowledgeCardDef>;
export const GENERAL_CARDS = KNOWLEDGE_CARDS.filter((c) => c.category === 'general');
export const RESEARCH_CARDS = KNOWLEDGE_CARDS.filter((c) => c.category === 'research');

export function getUnlockedCardIds(answers: GameSession['answers'] = {}) {
  return KNOWLEDGE_CARDS.filter((c) => !c.after || answers[c.after]).map((c) => c.id);
}

export function getKnowledgeCategoryLabel(category: KnowledgeCategory) {
  return category === 'general' ? '通用科普' : '研究档案';
}

export function getKnowledgeSummary(card: KnowledgeCardDef, direction?: DirectionId | null) {
  return direction && card.id === 'k01' ? card.summary + '本次任务的例子是' + DIRECTIONS[direction].example + '。' : card.summary;
}

export function getResearchArchiveSections() {
  return [
    { key: 'basis', label: '依据', icon: 'database', text: '已有的细胞状态记录、模拟中通路的活动变化和细胞恢复所用的时间。' },
    { key: 'prediction', label: '初步预测', icon: 'workflow', text: PREDICTION },
    { key: 'limits', label: '局限', icon: 'triangle-alert', text: '已有记录可能只覆盖部分环境，换个环境，规律就可能不成立。' },
  ];
}
