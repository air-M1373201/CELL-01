import { DIRECTIONS } from './directions';
import { getOptionLabel } from './questions';
import type { BranchState, DirectionId, GameSession, KnowledgeId, QuestionId } from '../game/types';

export interface KnowledgeCardPoint {
  label: string;
  text: string;
}

export interface KnowledgeCardDef {
  id: KnowledgeId;
  code: string;
  title: string;
  tagline: string;
  summary: string;
  points: KnowledgeCardPoint[];
  takeaway: string;
  /** 剧情节点自动展示时的过渡语 */
  sceneLead?: string;
  after: QuestionId;
  continueLabel: string;
}

export const KNOWLEDGE_CARDS: KnowledgeCardDef[] = [
  {
    id: 'k01', code: 'K01', title: '虚拟细胞能做什么', after: 'Q01',
    tagline: '真实细胞的研究沙盘',
    sceneLead: '方向已确认。在规划系统升级之前，先认识一下虚拟细胞能做什么。',
    continueLabel: '继续 · 规划系统升级',
    summary: '虚拟细胞是在计算机里搭建的细胞模型。它抓住真实细胞的一部分结构和活动，在电脑上模拟变化、比较不同情况。',
    points: [
      { label: '它能帮上什么忙', text: '把宽泛的问题缩小成几条值得追查的线索，帮助研究者决定下一步做哪些实验。' },
      { label: '它和真实细胞的关系', text: '模型只保留研究者关心的部分，真实细胞里的大量细节被简化了。它不是真实细胞的完全复制品。' },
    ],
    takeaway: '虚拟细胞负责在电脑里找线索，模拟结果仍要回到真实实验里检验。',
  },
  {
    id: 'k02', code: 'K02', title: '当 AI 助手遇见虚拟细胞', after: 'Q03-2',
    tagline: '能力与权限，是两件事',
    sceneLead: '协作协议已签署。进入虚拟细胞观察舱之前，先分清 AI 的能力与你授予的权限。',
    continueLabel: '继续 · 进入虚拟细胞观察舱',
    summary: 'AI Agent 可以先读懂研究目标，再把资料、数据和模拟工具串起来：分析信息、制定研究计划、根据中间结果调整方案。',
    points: [
      { label: 'AI 能参与的事', text: '分析信息、制定研究计划、调整研究方案，都是 AI 助手可以参与的工作。' },
      { label: '能不能自主执行', text: '取决于人类授予的操作权限：是每一步都要确认，还是在批准范围内自主制定、执行和调整。' },
    ],
    takeaway: '能力描述 AI 能做到什么，权限决定它此刻可以独立做到哪一步。',
  },
  {
    id: 'k05', code: 'K05', title: 'AI 的黑盒', after: 'Q05',
    tagline: '知道依据，不等于看懂过程',
    sceneLead: '读报告时选看。了解 AI 的预测、依据与内部过程有什么区别。',
    continueLabel: '收起并返回报告',
    summary: '报告展示的是预测结论和它所依据的数据；而模型内部如何一步步算出这个结论，往往很难完整说清。',
    points: [
      { label: '预测结果', text: '模型给出的结论。报告直接展示它，但展示结论不等于解释结论。' },
      { label: '数据依据', text: '模型参考了哪些记录和模拟变化。报告里的「数据来源」和「分析过程」主要在说明这些。' },
      { label: '内部过程', text: '大量参数如何共同影响输出，往往难以逐步讲清，这就是「黑盒」的来源。' },
    ],
    takeaway: '能说出依据，不等于能看懂过程；能给出解释，也不代表预测一定正确。这正是 AI 可解释性要研究的问题。',
  },
  {
    id: 'k07', code: 'K07', title: '模型如何从错误中学习', after: 'Q06-3',
    tagline: '认错、改模型、再验证',
    sceneLead: '模型已根据实验反馈调整。进入下一轮协议之前，先看看「从错误中学习」包含哪几步。',
    continueLabel: '继续 · 签署新的协作协议',
    summary: 'CELL-01 曾判断「这条通路活跃时，细胞会更快恢复稳定」，但第二组实验出现了例外。它承认自己把部分条件下的现象当成了普遍规律，并根据新的实验反馈调整了模型。',
    points: [
      { label: '发现错误', text: '实验结果和预测不一致，模型承认原来的判断忽略了环境条件的差异。' },
      { label: '调整模型', text: '把新数据纳入进来，修正原来的规律。这一步只说明模型变了，不代表它已经变对了。' },
      { label: '独立验证', text: '调整后的模型还要接受从未见过的新实验检验。只有新证据支持，才能说它的表现可能更可靠。' },
    ],
    takeaway: '模型能自我修正，不等于预测已经可靠。发现错误、调整模型、新的独立验证，三步缺一不可。',
  },
];

export const KNOWLEDGE_MAP = Object.fromEntries(KNOWLEDGE_CARDS.map((card) => [card.id, card])) as Record<KnowledgeId, KnowledgeCardDef>;

export function getUnlockedCardIds(answers: GameSession['answers'] = {}) {
  return KNOWLEDGE_CARDS.filter((card) => answers[card.after]).map((card) => card.id);
}

export function getKnowledgeSummary(
  card: KnowledgeCardDef,
  direction: DirectionId | null = null,
  branch: BranchState | null = null,
) {
  if (card.id === 'k01' && direction) {
    const content = DIRECTIONS[direction];
    return `你选择了「${content.title}」方向：围绕「${content.example}」，虚拟细胞可以先在电脑里模拟变化、比较不同情况，再帮你判断哪些线索值得进一步验证。\n\n${card.summary}`;
  }
  if (card.id === 'k02' && branch?.idealProtocol && branch.initialProtocol) {
    const ideal = getOptionLabel('Q03-1', branch.idealProtocol);
    const actual = getOptionLabel('Q03-2', branch.initialProtocol);
    return `你刚签下的协议里，理想的自主研究能力是「${ideal}」，实际授予的操作权限是「${actual}」。这两个答案可以不同——能力与权限，本来就是两件事。\n\n${card.summary}`;
  }
  return card.summary;
}
