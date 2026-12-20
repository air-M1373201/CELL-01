import type { KnowledgeId } from '../game/types';

export interface KnowledgeCardDef {
  id: KnowledgeId;
  code: string;
  title: string;
  tagline: string;
  summary: string;
  points: string[];
  illustration: KnowledgeId;
  /** 自动弹出的剧情节点；null 表示仅可在自由查阅知识档案中阅读 */
  triggerNodeId: string | null;
  triggerLine?: string;
}

export const KNOWLEDGE_CARDS: KnowledgeCardDef[] = [
  {
    id: 'k01',
    code: 'K01',
    title: '虚拟细胞能做什么？',
    tagline: '在计算机里模拟细胞的活动',
    summary:
      '虚拟细胞是把真实细胞的结构、代谢和调控规律转化为计算模型，在计算机中模拟细胞的部分生命活动。它不是真实的细胞，却能帮助研究者更快地提出假设、预测变化：比如探索疾病发生发展的可能机制，或评估潜在药物的作用，从而减少一部分前期试错。',
    points: ['模拟细胞的部分生命活动，帮助提出假设', '可用于疾病研究、药物研发等方向', '是对真实生命的简化，结果仍需实验验证'],
    illustration: 'k01',
    triggerNodeId: 'ch1_fb01',
    triggerLine: '研究方向已确认。不过，你知道我们将在怎样的环境中开展这些研究吗？',
  },
  {
    id: 'k02',
    code: 'K02',
    title: '当 Agent 遇见虚拟细胞',
    tagline: '能理解任务、调用工具并分步执行的 AI',
    summary:
      'AI Agent 不只是回答问题的工具。普通问答工具通常只根据问题给出回答；而 Agent 能理解任务目标，调用模型和工具，分步执行分析，并根据中间结果调整下一步。在本项目中，CELL-01 由 AI Agent 与虚拟细胞模型组成：前者负责规划与调用，后者提供模拟能力。它的自主程度，受任务设计与人类设定的权限约束。',
    points: ['理解任务、调用工具、分步执行', '与虚拟细胞模型配合完成模拟分析', '自主程度受任务设计与权限设置约束'],
    illustration: 'k02',
    triggerNodeId: 'ch2_fb03',
    triggerLine: '协作模式已确认。作为一个 AI Agent，我和普通的 AI 问答工具其实有一些不同。',
  },
  {
    id: 'k03',
    code: 'K03',
    title: '数据不足时，虚拟细胞靠什么做预测？',
    tagline: '用已有规律推断尚未观察的情况',
    summary:
      '当缺乏直接实验数据时，虚拟细胞会依靠已有数据中总结出的规律、细胞状态之间的关系，以及合理的模型假设进行推断。它不是凭空猜测，但推断是否可靠，取决于数据覆盖的范围和假设是否成立。因此，这类结果始终带有不确定性，只能作为计算预测，不能等同于真实观察。',
    points: ['依靠已有数据规律与模型假设进行推断', '数据覆盖范围会影响预测的可靠性', '预测带有不确定性，不等同于真实观察'],
    illustration: 'k03',
    triggerNodeId: 'ch3_fb05',
    triggerLine: '这次模拟出现了此前未曾观察到的现象。那么，在缺乏直接实验数据的情况下，我是如何得到这一预测的呢？',
  },
  {
    id: 'k04',
    code: 'K04',
    title: '模型给出的‘相似’，究竟在比较什么？',
    tagline: '相似不等于完全相同',
    summary:
      '模型判断两个细胞是否相似，可以从多个维度比较：基因表达的强弱、蛋白质等分子的组成、代谢活动或功能状态等。但比较哪些指标、如何加权，都由模型设定决定。相似性高，只说明在某些指标上接近，并不等于两个细胞完全相同，也不能直接证明它们的行为或反应一致。',
    points: ['可从基因表达、分子组成、功能状态等维度比较', '相似性取决于比较了哪些指标', '相似不等于完全相同，不能直接证明行为一致'],
    illustration: 'k04',
    triggerNodeId: null,
  },
  {
    id: 'k05',
    code: 'K05',
    title: 'AI 的‘黑盒’究竟黑在哪里？',
    tagline: '看得见结果，却难以看懂过程',
    summary:
      'AI 的黑盒问题，指的是模型能给出结果，但人们很难理解它是如何一步步算出这个结果的。这是因为模型内部包含大量参数和复杂计算，连开发者也不一定能完整解释。可解释性与透明度研究，希望让分析依据和过程更清楚，帮助人们判断结果是否可信；但能提供解释，并不等于预测一定正确。',
    points: ['内部计算过程复杂，难以完整解释', '可解释性与透明度有助于判断结果', '能提供解释 ≠ 预测一定正确'],
    illustration: 'k05',
    triggerNodeId: 'ch3_fb06',
    triggerLine: '刚才的研究报告提供了关于预测的部分信息。但即使拥有这些信息，我们也未必能够完全理解模型内部的计算过程。这就是人工智能研究中的‘黑盒’问题。',
  },
  {
    id: 'k06',
    code: 'K06',
    title: '预测不等于事实',
    tagline: '计算结果与真实观察之间总有差距',
    summary:
      '预测是模型根据已有数据和假设得出的推断，真实观察则来自现实世界。两者之间可能出现偏差，原因包括数据不足、模型假设过于简化，以及真实细胞本身的复杂性。正因如此，预测需要真实实验和独立验证来检验。发现错误后，应检查问题来源、评估受影响的范围，主动修正结论，并说明仍然存在的不确定性。',
    points: ['数据、假设与细胞复杂性都可能导致偏差', '预测需要真实实验与独立验证', '发现错误后应及时检查、修正并说明不确定性'],
    illustration: 'k06',
    triggerNodeId: 'ch5_fb15',
    triggerLine: '本次预测已经完成修正。回顾整个研究过程，为什么计算结果与真实观察之间会出现偏差呢？',
  },
  {
    id: 'k07',
    code: 'K07',
    title: 'AI 能从自己的错误中学习吗？',
    tagline: '反馈与迭代，不等于能力必然提升',
    summary:
      '在科研任务中，AI 可以根据反馈调整后续工作：例如收到错误报告后修改分析步骤，或在下一轮任务中调整策略，这一过程常被称为反馈与迭代。但需要区分：记住一次错误，并不等于真正完成了学习；一次修正，也不代表已经掌握所有类似问题。自我迭代是否带来能力提升，仍需要持续的评估与验证。',
    points: ['Agent 可以依据反馈调整后续任务', '记住一次错误 ≠ 已完成学习', '自我迭代不意味着能力必然提升，仍需评估验证'],
    illustration: 'k07',
    triggerNodeId: 'ch6_fb17',
    triggerLine: '感谢你参与这次研究。我们的合作即将结束，但这次研究留下的反馈，还可能影响未来的科研任务。',
  },
];

export const KNOWLEDGE_MAP: Record<KnowledgeId, KnowledgeCardDef> = Object.fromEntries(
  KNOWLEDGE_CARDS.map((c) => [c.id, c]),
) as Record<KnowledgeId, KnowledgeCardDef>;

export function getKnowledgeCard(id: KnowledgeId): KnowledgeCardDef {
  return KNOWLEDGE_MAP[id];
}

export function getCardIdByCode(code: string): KnowledgeId | null {
  return KNOWLEDGE_CARDS.find((c) => c.code === code)?.id ?? null;
}

/** 返回某剧情节点上尚未阅读的自动科普卡片（每个节点最多一张） */
export function getPendingAutoCard(nodeId: string, seen: KnowledgeId[] | undefined): KnowledgeCardDef | null {
  const seenSet = new Set(seen ?? []);
  return KNOWLEDGE_CARDS.find((c) => c.triggerNodeId === nodeId && !seenSet.has(c.id)) ?? null;
}
