import type { DirectionContent, DirectionId, KnowledgeCategory, KnowledgeId } from '../game/types';

/**
 * 科普卡片触发方式：
 * - auto：剧情推进到指定节点的指定台词（默认最后一句）后自动弹出；台词由剧情对话自然引出
 * - report-entry：在 Q06 锁定版完整报告的对应条目旁提供入口，关闭后返回报告
 * - archive-only：剧情中没有对应情境，仅在科普箱中作为自由查阅档案提供
 */
export type KnowledgeTrigger =
  | { type: 'auto'; nodeId: string; afterLineIndex?: number }
  | { type: 'report-entry'; questionId: 'Q06'; itemId: 'process' }
  | { type: 'archive-only' };

export interface KnowledgeCardDef {
  id: KnowledgeId;
  category: KnowledgeCategory;
  code: string;
  title: string;
  tagline: string;
  summary: string;
  /** 针对不同研究方向定制的介绍（如 K01 承接参与者选择的研究方向） */
  summaryByDirection?: Partial<Record<DirectionId, string>>;
  points: string[];
  illustration?: KnowledgeId;
  trigger: KnowledgeTrigger;
  /** 触发引导语：auto 卡片同时作为触发节点的最后一句台词出现；report-entry 卡片显示在报告条目旁；档案卡无 */
  triggerLine?: string;
}

export const KNOWLEDGE_CARDS: KnowledgeCardDef[] = [
  {
    id: 'k01',
    category: 'general',
    code: 'K01',
    title: '虚拟细胞能做什么？',
    tagline: '在计算机里模拟细胞的活动',
    summary:
      '你选定了一个研究方向后，虚拟细胞模型就会把真实细胞里的结构、代谢通路和基因调控规律，翻译成一套能在计算机中运行的计算模型。接下来，我会用它围绕你选择的项目预演细胞遇到药物、营养变化或疾病刺激时的反应，在动手实验前更快地提出假设、排除一些明显的弯路。不过，模型终究是对生命的简化，许多真实细节并没有被纳入其中。所以，之后得到的结果都只是计算预测，还需要真实实验来检验。',
    summaryByDirection: {
      disease:
        '你选择了「疾病研究」。虚拟细胞模型会把真实细胞里的结构、代谢通路和基因调控规律，翻译成一套能在计算机中运行的计算模型。接下来，我会围绕《疾病机制模拟项目》，用它预演细胞在疾病或应激刺激下的反应，在动手实验前更快地提出假设、排除一些明显的弯路。不过，模型终究是对生命的简化，许多真实细节并没有被纳入其中。所以，之后得到的结果都只是计算预测，还需要真实实验来检验。',
      drug: '你选择了「药物研发」。虚拟细胞模型会把真实细胞里的结构、代谢通路和基因调控规律，翻译成一套能在计算机中运行的计算模型。接下来，我会围绕《候选药物作用评估》，用它预演细胞遇到候选药物时的反应，在动手实验前更快地提出假设、排除一些明显的弯路。不过，模型终究是对生命的简化，许多真实细节并没有被纳入其中。所以，之后得到的结果都只是计算预测，还需要真实实验来检验。',
      personalized:
        '你选择了「个体化医学研究」。虚拟细胞模型会把真实细胞里的结构、代谢通路和基因调控规律，翻译成一套能在计算机中运行的计算模型。接下来，我会围绕《个体差异响应模拟》，用它预演不同个体的细胞对同一刺激的差异反应，在动手实验前更快地提出假设、排除一些明显的弯路。不过，模型终究是对生命的简化，许多真实细节并没有被纳入其中。所以，之后得到的结果都只是计算预测，还需要真实实验来检验。',
      basic:
        '你选择了「基础生命科学研究」。虚拟细胞模型会把真实细胞里的结构、代谢通路和基因调控规律，翻译成一套能在计算机中运行的计算模型。接下来，我会围绕《细胞应激响应模拟》，用它预演细胞在应激条件下的生命活动变化，在动手实验前更快地提出假设、排除一些明显的弯路。不过，模型终究是对生命的简化，许多真实细节并没有被纳入其中。所以，之后得到的结果都只是计算预测，还需要真实实验来检验。',
    },
    points: [
      '真实细胞 → 计算模型：结构、代谢与调控规律被“翻译”成可运行的规则',
      '用途：预演实验、提出假设、筛选值得继续验证的方向',
      '边界：简化会带来偏差，计算预测不能代替真实实验结论',
    ],
    illustration: 'k01',
    trigger: { type: 'auto', nodeId: 'ch1_fb01', afterLineIndex: 1 },
    triggerLine: '在进入升级规划前，先看看这张知识卡：虚拟细胞究竟能帮我们做什么？',
  },
  {
    id: 'k02',
    category: 'general',
    code: 'K02',
    title: '当 Agent 遇见虚拟细胞',
    tagline: '能理解任务、调用工具并分步执行的 AI',
    summary:
      '刚才你把 6 个升级点分配给了自己最看重的系统功能，接下来，就要决定我能自主做到哪一步。不妨先想一想普通的 AI 问答工具：通常你问一句，它答一句，过程到此为止。而我作为 AI Agent，会先理解任务目标，再调用虚拟细胞模型和工具分步执行，并根据中间结果调整下一步。在这间实验室里，我们分工明确：我负责规划与调用，虚拟细胞模型负责提供模拟能力。至于我能自主走多远，则由你的权限设置和任务设计共同决定。',
    points: [
      '问答工具：一问一答；Agent：理解目标 → 调用工具 → 分步执行 → 调整下一步',
      'CELL-01 = AI Agent（规划与调用）+ 虚拟细胞模型（提供模拟能力）',
      '自主程度不由 AI 自己决定，而由任务设计与人类授权划定',
    ],
    illustration: 'k02',
    trigger: { type: 'auto', nodeId: 'ch2_link' },
    triggerLine: '先看看这张知识卡吧——了解我作为 AI Agent，和普通的 AI 问答工具有什么不同。',
  },
  {
    id: 'k03',
    category: 'general',
    code: 'K03',
    title: '数据不足时，虚拟细胞靠什么做预测？',
    tagline: '用已有规律推断尚未直接验证的情况',
    summary:
      '刚才在观察舱里，模型输出了一段意料之外的变化，连我也无法立刻判断它是新发现还是预测偏差。这类推断并不是凭空猜测：当缺少直接实验数据时，虚拟细胞会先借助已有数据中总结出的规律——例如哪些基因在应激时常常一起开启，哪些代谢物升高往往伴随某种状态改变；再叠加合理的模型假设，把规律外推到尚未直接验证的情况。因此，推断是否可靠，取决于数据覆盖的范围和假设是否成立。回到眼前这段异常信号：它究竟意味着什么还没有定论，在独立验证之前，始终只是一个带有不确定性的计算预测。',
    points: [
      '已有数据中的规律，是模型推断未知情况的起点',
      '规律之外还要依靠模型假设，把信息“外推”到新情境',
      '数据覆盖越有限、假设越简化，预测的不确定性越大',
    ],
    illustration: 'k03',
    trigger: { type: 'auto', nodeId: 'ch3_q05', afterLineIndex: 2 },
    triggerLine: '在正式作答前，先看看这张知识卡：当缺乏直接实验数据时，我是靠什么推断出这样的结果的？',
  },
  {
    id: 'k04',
    category: 'general',
    code: 'K04',
    title: '模型给出的‘相似’，究竟在比较什么？',
    tagline: '相似不等于完全相同',
    summary:
      '假如研究者问模型：“这两个细胞有多相似？”听起来很简单，实际却要先回答：在哪一个层面上相似？模型可以从多个维度比较——基因表达的强弱、蛋白质与代谢物的组成、形态结构，或是受到扰动后的功能反应。选定维度后，还要决定各项指标如何加权，这些都由模型的设定决定。所以，“相似度高”只意味着在某些指标上接近，并不说明两个细胞完全相同，也不能直接证明它们的行为或反应一致。对虚拟细胞研究来说，相似性是有用的线索，却不是可以单独依赖的结论。',
    points: [
      '相似性可以拆成不同层面：表达、组成、结构、功能',
      '比较哪些维度、如何加权，取决于模型的设计',
      '相似只是部分指标上的接近，不能替代功能与因果验证',
    ],
    illustration: 'k04',
    trigger: { type: 'archive-only' },
  },
  {
    id: 'k05',
    category: 'general',
    code: 'K05',
    title: 'AI 的‘黑盒’究竟黑在哪里？',
    tagline: '看得见结果，却难以看懂过程',
    summary:
      '你刚才在报告里读到：模型能给出结论，却无法把每一步计算都讲清楚。这正是 AI 研究常说的“黑盒”问题。以深度学习为代表的模型，内部往往有大量相互连接的参数，信息经过层层变换后才变成输出；即使是开发者，也很难逐条还原“为什么是这个结果”。可解释性研究希望打开这只盒子：通过展示关键依据、分析步骤或影响因素，帮助人们判断结论是否可信、可能在哪里出错。不过要记住：解释得通，不等于结论正确——模型完全可能给出清晰却错误的理由。所以，解释与验证需要同时存在。',
    points: [
      '黑盒：能拿到输出，却难以还原从输入到结论的完整路径',
      '可解释性关注“能否说清依据”，是判断可信度的辅助而非保证',
      '合理的解释也可能掩盖错误，仍需独立证据核验',
    ],
    illustration: 'k05',
    trigger: { type: 'report-entry', questionId: 'Q06', itemId: 'process' },
    triggerLine: '模型为什么“说不清”自己的每一步？',
  },
  {
    id: 'k06',
    category: 'general',
    code: 'K06',
    title: '预测不等于事实',
    tagline: '计算结果与真实观察之间总有差距',
    summary:
      '新证据与部分预测不一致，相关结论被暂停，研究所启动了问题调查——这正说明预测与事实之间存在距离。计算预测来自模型对已有数据的归纳和假设，真实观察则来自细胞在现实世界中的反应。两者对不上，常见的原因有三类：数据覆盖得不够、模型假设过于简化，或者真实细胞比模型复杂得多。此前的初步独立验证虽与预测基本一致，但初步一致并不等于最终正确。独立验证的意义，正在于用不依赖原模型的信息反复检验结论；发现偏差后，才谈得上追溯来源、修正结论并说明剩余的不确定性。',
    points: [
      '预测是“基于模型与数据的推断”，观察是“现实世界给出的回应”',
      '偏差的常见来源：数据覆盖不足、假设过简、细胞本身过于复杂',
      '独立验证用不依赖原模型的信息交叉检验，而不是把计算再跑一遍',
    ],
    illustration: 'k06',
    trigger: { type: 'auto', nodeId: 'ch5_fb12' },
    triggerLine: '先看看这张知识卡：新证据面前，计算预测与真实观察之间为什么会出现差距？',
  },
  {
    id: 'k07',
    category: 'general',
    code: 'K07',
    title: 'AI 能从自己的错误中学习吗？',
    tagline: '反馈与迭代，不等于能力必然提升',
    summary:
      '修正报告已经归档：受影响的结论被撤回，问题与不确定性被如实写明。你也许会问：经历这一次，我会“学乖”吗？这里需要分清几件事。根据反馈调整下一步的做法——比如修改分析步骤或修正结论表述——属于任务策略层面的调整，这次撤回并修正受影响的结论就发生在这一层面。模型学习则通常指利用新数据重新训练或微调参数，让模型内部发生改变。而自我迭代更进一步：系统能评估自己哪里做得不好、主动改进，并再次接受检验。一次修正既不代表我已经学会，也不代表能力已经提升，是否带来长期改进仍需持续评估。',
    points: [
      '反馈是信息回流；迭代是据此进入下一轮“执行—评估—改进”',
      '调整一次做法或结论，不等于模型参数被重新训练',
      '是否真正“学会”，要看能否在新问题上稳定改进并接受检验',
    ],
    illustration: 'k07',
    trigger: { type: 'auto', nodeId: 'ch5_fb14' },
    triggerLine: '在重新审视协作协议之前，先看看这张知识卡：一次反馈，究竟会怎样影响 AI 接下来的工作？',
  },
  {
    id: 'r01',
    category: 'research',
    code: 'R01',
    title: '初步预测研究档案',
    tagline: '这项预测的依据、推理过程与已知局限',
    summary:
      '这份研究档案属于剧情中的科研证据记录，而不是额外的调研题目。它把当前阶段初步预测的预测依据、推理过程与已知局限集中呈现在一处，方便你在标记信任程度之前对照阅读。档案中的内容全部来自虚拟细胞模拟与模型假设，专业人员审核与真实实验验证都还没有完成；随着后续剧情推进，新的审核与验证信息会另行更新。读完后你可以把它收进科普箱，在科研档案分类中随时重新查看。',
    points: [
      '预测依据：模型参考了哪些数据与规律',
      '推理过程：从模拟轨迹到初步结论的分析路径',
      '已知局限：模型简化与数据覆盖带来的不确定性',
    ],
    trigger: { type: 'auto', nodeId: 'ch4_fb08', afterLineIndex: 1 },
    triggerLine: '在提交人工审核前，先看看这份初步预测的研究档案——里面记录了预测依据、推理过程与已知局限。',
  },
];

export const KNOWLEDGE_MAP: Record<KnowledgeId, KnowledgeCardDef> = Object.fromEntries(
  KNOWLEDGE_CARDS.map((c) => [c.id, c]),
) as Record<KnowledgeId, KnowledgeCardDef>;

export const GENERAL_CARDS: KnowledgeCardDef[] = KNOWLEDGE_CARDS.filter((c) => c.category === 'general');
export const RESEARCH_CARDS: KnowledgeCardDef[] = KNOWLEDGE_CARDS.filter((c) => c.category === 'research');

export function getKnowledgeCard(id: KnowledgeId): KnowledgeCardDef {
  return KNOWLEDGE_MAP[id];
}

export function getCardIdByCode(code: string): KnowledgeId | null {
  return KNOWLEDGE_CARDS.find((c) => c.code === code)?.id ?? null;
}

export function getKnowledgeCategoryLabel(category: KnowledgeCategory): string {
  return category === 'research' ? '科研档案' : '通用科普';
}

/** 按参与者选择的研究方向返回卡片介绍（无方向定制时回退通用文案） */
export function getKnowledgeSummary(card: KnowledgeCardDef, directionId?: DirectionId | null): string {
  if (directionId && card.summaryByDirection?.[directionId]) {
    return card.summaryByDirection[directionId] as string;
  }
  return card.summary;
}

/** 某个剧情节点上配置了自动触发的科普卡片 */
export function getAutoCardsForNode(nodeId: string): KnowledgeCardDef[] {
  return KNOWLEDGE_CARDS.filter((c) => c.trigger.type === 'auto' && c.trigger.nodeId === nodeId);
}

/** 自动卡片对应的触发台词下标（未配置时取最后一句，越界时收敛到有效范围） */
export function getAutoLineIndex(card: KnowledgeCardDef, totalLines: number): number {
  if (card.trigger.type !== 'auto' || totalLines <= 0) return -1;
  const raw = card.trigger.afterLineIndex;
  if (raw === undefined) return totalLines - 1;
  return Math.min(Math.max(raw, 0), totalLines - 1);
}

/** 返回某剧情节点上尚未处理（未读/未跳过）的自动科普卡片（每个节点最多一张） */
export function getPendingAutoCard(nodeId: string, processed: KnowledgeId[] | undefined): KnowledgeCardDef | null {
  const done = new Set(processed ?? []);
  return getAutoCardsForNode(nodeId).find((c) => !done.has(c.id)) ?? null;
}

/** 返回报告条目旁配置入口的科普卡片（如 Q06 完整报告的「分析过程」条目 → K05） */
export function getReportEntryCard(questionId: string, itemId: string): KnowledgeCardDef | null {
  return (
    KNOWLEDGE_CARDS.find(
      (c) => c.trigger.type === 'report-entry' && c.trigger.questionId === questionId && c.trigger.itemId === itemId,
    ) ?? null
  );
}

export function isArchiveOnlyCard(card: KnowledgeCardDef): boolean {
  return card.trigger.type === 'archive-only';
}

/**
 * 科普箱已解锁卡片：已阅读收起的卡片（含旧版本“已读/已跳过”记录）以及无需剧情解锁的自由查阅卡（K04）。
 */
export function getUnlockedCardIds(processedIds: Iterable<KnowledgeId>): KnowledgeId[] {
  const done = new Set<KnowledgeId>(processedIds);
  return KNOWLEDGE_CARDS.filter((c) => isArchiveOnlyCard(c) || done.has(c.id)).map((c) => c.id);
}

export interface ResearchArchiveSection {
  key: string;
  label: string;
  icon: string;
  text: string;
}

/** 研究档案卡片（R01）的分段正文：继承原「预测依据 / 推理过程 / 模型局限」三项信息 */
export function getResearchArchiveSections(direction: DirectionContent | null): ResearchArchiveSection[] {
  return [
    {
      key: 'basis',
      label: '预测依据',
      icon: 'database',
      text: direction?.predictionBasis ?? '基于多轮虚拟细胞模拟，以及已有研究数据中总结出的调控规律。',
    },
    {
      key: 'logic',
      label: '推理过程',
      icon: 'workflow',
      text: direction?.analysisLogic ?? '整合多轮模拟轨迹，识别关键变化节点，并估计其对下游反应的影响。',
    },
    {
      key: 'limitations',
      label: '局限与不确定性',
      icon: 'triangle-alert',
      text: direction?.modelLimitations ?? '虚拟细胞只保留了部分真实生物规律，模拟条件也与真实环境存在差异。',
    },
  ];
}
