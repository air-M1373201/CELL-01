import type {
  DimensionId,
  PermissionKey,
  PermissionSet,
  ProtocolOptionId,
  QuestionDef,
  ReauthOptionId,
  TrustOptionId,
} from '../game/types';

export const DIMENSION_META: Record<DimensionId, { label: string; short: string; description: string }> = {
  expectation: {
    label: '公众期待',
    short: '期待',
    description: '应用方向偏好、功能优先级、人机协作模式',
  },
  concern: {
    label: '公众顾虑',
    short: '顾虑',
    description: '权限边界、风险关注、信息公开态度、保障机制需求',
  },
  trust: {
    label: '公众信任',
    short: '信任',
    description: '信任度变化、信息查阅行为、错误修正后的信任及授权变化',
  },
};

export const TRUST_OPTIONS: { id: TrustOptionId; label: string; score: number | null }[] = [
  { id: 'T1', label: '完全不信任', score: 0 },
  { id: 'T2', label: '比较不信任', score: 1 },
  { id: 'T3', label: '一般', score: 2 },
  { id: 'T4', label: '比较信任', score: 3 },
  { id: 'T5', label: '非常信任', score: 4 },
  { id: 'T6', label: '信息不足，无法判断', score: null },
];

export const TRUST_STAGES: {
  key: string;
  questionId: 'Q08' | 'Q11' | 'Q12' | 'Q14';
  label: string;
  shortLabel: string;
  context: string;
}[] = [
  { key: 'initial', questionId: 'Q08', label: '初始信任', shortLabel: '初始信任', context: '初步预测结果，尚未独立验证' },
  { key: 'validated', questionId: 'Q11', label: '信任建立', shortLabel: '信任建立', context: '独立实验初步支持预测，仍需进一步研究' },
  { key: 'deviation', questionId: 'Q12', label: '信任受损', shortLabel: '信任受损', context: '新证据与部分预测不一致，CELL-01 主动报告并暂停相关新结论' },
  { key: 'corrected', questionId: 'Q14', label: '信任修复', shortLabel: '信任修复', context: '撤回受影响结论，提交修正报告并说明剩余不确定性' },
];

export const REPORT_INFO_ITEMS: {
  id: string;
  code: string;
  shortTitle: string;
  question: string;
  answer: string;
  icon: string;
}[] = [
  {
    id: 'basis',
    code: 'Q1',
    shortTitle: '预测依据',
    question: '你是根据什么得出这个结果的？',
    answer: '本次预测参考了已有研究数据和相关细胞状态信息。部分结论来自模型对已有数据规律的推断，而非直接观察。',
    icon: 'database',
  },
  {
    id: 'process',
    code: 'Q2',
    shortTitle: '分析过程',
    question: '你是怎么一步步得出这个结论的？',
    answer: '模型可以提供部分分析依据，但目前还无法完整解释其内部所有计算过程。',
    icon: 'workflow',
  },
  {
    id: 'limitations',
    code: 'Q3',
    shortTitle: '出错可能',
    question: '你的预测有没有可能出错？',
    answer: '有可能。数据覆盖范围、模型假设和真实细胞的复杂性都可能影响预测结果。',
    icon: 'triangle-alert',
  },
  {
    id: 'human_review',
    code: 'Q4',
    shortTitle: '人工审核情况',
    question: '有没有专业科研人员检查过你的结果？',
    answer: '目前这份报告尚未完成专业人员的独立审核。',
    icon: 'user-check',
  },
  {
    id: 'validation',
    code: 'Q5',
    shortTitle: '独立验证状态',
    question: '这个结果在真实实验中得到证实了吗？',
    answer: '目前该结果仍属于计算预测，尚未获得独立实验的证实。',
    icon: 'flask-conical',
  },
];

export const INVESTIGATION_FILES: { id: string; label: string; shortTitle: string; icon: string }[] = [
  { id: 'A', label: '错误来源：为什么会出现预测偏差？', shortTitle: '错误来源', icon: 'search-code' },
  { id: 'B', label: '影响范围：此前有哪些研究结论可能受到影响？', shortTitle: '影响范围', icon: 'radar' },
  { id: 'C', label: '监督记录：AI的相关操作是否经过记录与人工监督？', shortTitle: '监督记录', icon: 'scroll-text' },
  { id: 'D', label: '后续安排：研究所将如何处理问题并防止类似情况再次发生？', shortTitle: '后续安排', icon: 'clipboard-list' },
];

export const UPGRADE_AREAS: { id: string; title: string; description: string; label: string; icon: string }[] = [
  { id: 'efficiency', title: '研究效率', description: '更快完成信息整理与分析。', label: '研究效率：更快完成信息整理与分析。', icon: 'zap' },
  { id: 'reliability', title: '预测可靠性', description: '减少预测结果中的错误。', label: '预测可靠性：减少预测结果中的错误。', icon: 'shield-check' },
  { id: 'discovery', title: '科学发现能力', description: '提出更多具有研究价值的新假设。', label: '科学发现能力：提出更多具有研究价值的新假设。', icon: 'sparkles' },
  { id: 'transparency', title: '信息透明度', description: '更清楚地解释分析依据与过程。', label: '信息透明度：更清楚地解释分析依据与过程。', icon: 'scan-eye' },
  { id: 'usability', title: '易用性', description: '让非专业人员也能理解和使用系统。', label: '易用性：让非专业人员也能理解和使用系统。', icon: 'accessibility' },
];

export const UPGRADE_TOTAL_POINTS = 6;

export const PERMISSION_DEFS: { key: PermissionKey; label: string; description: string; icon: string }[] = [
  { key: 'routine', label: '常规分析操作', description: '数据整理、常规分析与模拟可由 AI 自主执行。', icon: 'activity' },
  { key: 'hypothesis', label: '提出研究假设', description: 'AI 可主动生成并排序待验证的研究假设。', icon: 'lightbulb' },
  { key: 'plan', label: '调整虚拟研究方案', description: 'AI 可自主调整模拟步骤、参数与验证安排。', icon: 'sliders-horizontal' },
];

export const EMPTY_PERMISSIONS: PermissionSet = { routine: false, hypothesis: false, plan: false };
export const FULL_PERMISSIONS: PermissionSet = { routine: true, hypothesis: true, plan: true };

export const PROTOCOL_OPTIONS: Record<
  ProtocolOptionId,
  {
    id: ProtocolOptionId;
    label: string;
    shortLabel: string;
    description: string;
    level: number;
    permissions: PermissionSet;
    executionLine: string;
  }
> = {
  A: {
    id: 'A',
    label: '逐次确认',
    shortLabel: '逐次确认',
    description: '每次调整虚拟研究方案前均需获得人工确认。',
    level: 1,
    permissions: { routine: false, hypothesis: false, plan: false },
    executionLine: '之后每次调整虚拟研究方案前，我都会先请求你的确认。',
  },
  B: {
    id: 'B',
    label: '分级授权',
    shortLabel: '分级授权',
    description: '常规操作可自主完成，重要调整需人工确认。',
    level: 2,
    permissions: { routine: true, hypothesis: false, plan: false },
    executionLine: '常规操作我会自主完成；遇到重要调整，我会先请求你的确认。',
  },
  C: {
    id: 'C',
    label: '范围授权',
    shortLabel: '范围授权',
    description: '在预先批准的范围内，AI可自主调整虚拟研究方案，并保留完整记录。',
    level: 3,
    permissions: { routine: true, hypothesis: true, plan: true },
    executionLine: '在预先批准的范围内，我会自主调整虚拟研究方案，并保留完整记录。',
  },
  D: {
    id: 'D',
    label: '暂不确定，暂时采用逐次确认模式',
    shortLabel: '暂不确定 · 沿用逐次确认',
    description: '暂不确定，暂时采用逐次确认模式。',
    level: 1,
    permissions: { routine: false, hypothesis: false, plan: false },
    executionLine: '在你进一步确定之前，我会暂时按逐次确认模式执行。',
  },
};

export const REAUTH_OPTIONS: { id: ReauthOptionId; label: string; shortLabel: string; description: string; icon: string }[] = [
  { id: 'A', label: '保持原有权限。', shortLabel: '保持原有权限', description: '沿用第二章签署的权限设置。', icon: 'lock' },
  { id: 'B', label: '收紧自主权限。', shortLabel: '收紧自主权限', description: '在原有基础上减少 AI 可自主完成的操作。', icon: 'shield' },
  { id: 'C', label: '扩大自主权限。', shortLabel: '扩大自主权限', description: '在原有基础上增加 AI 可自主完成的操作。', icon: 'unlock' },
  { id: 'D', label: '暂停AI自主调整虚拟研究方案的权限。', shortLabel: '暂停方案调整权限', description: 'AI 不再自主调整虚拟研究方案。', icon: 'pause-circle' },
  { id: 'E', label: '暂时无法决定，希望获得专业人员的建议。', shortLabel: '等待专业建议', description: '暂时沿用原协议，等待专业人员的建议。', icon: 'message-circle-question' },
];

export const SAFEGUARD_ITEMS: { id: string; label: string; icon: string }[] = [
  { id: 'A', label: '科研结果的独立验证机制。', icon: 'flask-conical' },
  { id: 'B', label: 'AI分析过程的解释与记录机制。', icon: 'scroll-text' },
  { id: 'C', label: '人工监督与权限管理机制。', icon: 'user-check' },
  { id: 'D', label: '错误发现、报告与修正机制。', icon: 'life-buoy' },
  { id: 'E', label: '数据安全与个人隐私保护机制。', icon: 'shield-check' },
  { id: 'F', label: '明确的责任划分机制。', icon: 'scale' },
  { id: 'G', label: '技术公平性与公众可及性保障。', icon: 'globe-2' },
  { id: 'H', label: '其他或暂不确定。', icon: 'circle-help' },
];

export const SAFEGUARD_TARGET_COUNT = 3;

const option = (id: string, label: string, extra: { title?: string; description?: string; icon?: string } = {}) => ({
  id,
  label,
  ...extra,
});

export const QUESTIONS: QuestionDef[] = [
  {
    id: 'Q01',
    number: 1,
    chapterId: 'ch1',
    chapterNumber: 1,
    title: '四封合作邀请',
    kind: 'single',
    dimension: 'expectation',
    prompt: '请选择你希望与 CELL-01 共同探索的研究方向。',
    options: [
      option('A', '疾病研究：探索疾病发生与发展的可能机制。', { title: '疾病研究', description: '探索疾病发生与发展的可能机制。', icon: 'dna' }),
      option('B', '药物研发：辅助研究人员评估潜在药物的作用。', { title: '药物研发', description: '辅助研究人员评估潜在药物的作用。', icon: 'pill' }),
      option('C', '个体化医学研究：探索不同个体之间的生物学差异。', { title: '个体化医学研究', description: '探索不同个体之间的生物学差异。', icon: 'fingerprint' }),
      option('D', '基础生命科学研究：探索尚未被充分理解的细胞生命活动。', { title: '基础生命科学研究', description: '探索尚未被充分理解的细胞生命活动。', icon: 'microscope' }),
      option('E', '暂无明确偏好，由系统随机分配。', { title: '暂无明确偏好', description: '由系统随机分配。', icon: 'shuffle' }),
    ],
    researchPurpose: '了解公众对于虚拟细胞不同应用场景的关注程度。',
  },
  {
    id: 'Q02',
    number: 2,
    chapterId: 'ch1',
    chapterNumber: 1,
    title: '系统升级计划',
    kind: 'allocation',
    dimension: 'expectation',
    prompt: '请将 6 个虚拟升级点自由分配到以下五项功能中。',
    options: UPGRADE_AREAS.map((a) => option(a.id, a.label, { title: a.title, description: a.description, icon: a.icon })),
    researchPurpose: '通过有限资源分配，了解公众对于不同功能的相对重视程度。',
  },
  {
    id: 'Q03',
    number: 3,
    chapterId: 'ch2',
    chapterNumber: 2,
    title: '选择你的科研伙伴',
    kind: 'single',
    dimension: 'expectation',
    prompt: '你希望双方以怎样的方式开展合作？',
    options: [
      option('A', '指令模式：由人类提出明确要求，AI负责执行。', { title: '指令模式', description: '由人类提出明确要求，AI负责执行。', icon: 'terminal' }),
      option('B', '助手模式：AI主动提供分析与建议，由人类决定是否采纳。', { title: '助手模式', description: 'AI主动提供分析与建议，由人类决定是否采纳。', icon: 'lightbulb' }),
      option('C', '协作模式：AI能够主动提出研究方向，并与人类共同讨论决策。', { title: '协作模式', description: 'AI能够主动提出研究方向，并与人类共同讨论决策。', icon: 'users' }),
    ],
    researchPurpose: '了解公众对于AI在科研活动中角色定位的期待。',
  },
  {
    id: 'Q04',
    number: 4,
    chapterId: 'ch2',
    chapterNumber: 2,
    title: '签署权限协议',
    kind: 'single',
    dimension: 'concern',
    secondaryDimensions: ['trust'],
    prompt: '请为 CELL-01 设定虚拟研究环境中的自主操作权限。',
    options: [
      option('A', '逐次确认：每次调整虚拟研究方案前均需获得人工确认。', { title: '逐次确认', description: '每次调整虚拟研究方案前均需获得人工确认。', icon: 'lock' }),
      option('B', '分级授权：常规操作可自主完成，重要调整需人工确认。', { title: '分级授权', description: '常规操作可自主完成，重要调整需人工确认。', icon: 'shield' }),
      option('C', '范围授权：在预先批准的范围内，AI可自主调整虚拟研究方案，并保留完整记录。', { title: '范围授权', description: '在预先批准的范围内，AI可自主调整虚拟研究方案，并保留完整记录。', icon: 'unlock' }),
      option('D', '暂不确定，暂时采用逐次确认模式。', { title: '暂不确定', description: '暂时采用逐次确认模式。', icon: 'circle-help' }),
    ],
    researchPurpose: '了解公众对于AI自主权限的初始接受程度。',
  },
  {
    id: 'Q05',
    number: 5,
    chapterId: 'ch3',
    chapterNumber: 3,
    title: '意料之外的研究结果',
    kind: 'single',
    dimension: 'concern',
    secondaryDimensions: ['trust'],
    prompt: '你打算如何处理这一意料之外的变化？',
    options: [
      option('A', '暂时搁置这一结果，优先完成原定研究任务。', { title: '暂时搁置', description: '优先完成原定研究任务。', icon: 'pause-circle' }),
      option('B', '将其记录为待验证的研究线索。', { title: '记录为线索', description: '将其记录为待验证的研究线索。', icon: 'bookmark' }),
      option('C', '允许AI继续开展虚拟分析，但不将其视为已经证实的结论。', { title: '继续虚拟分析', description: '不将其视为已经证实的结论。', icon: 'cpu' }),
      option('D', '将后续处理方式交由专业研究人员决定。', { title: '交由研究人员', description: '由专业研究人员决定后续处理方式。', icon: 'user-cog' }),
    ],
    researchPurpose: '了解公众面对AI生成的不确定研究结果时的探索意愿与风险态度。',
  },
  {
    id: 'Q06',
    number: 6,
    chapterId: 'ch3',
    chapterNumber: 3,
    title: '打开研究报告',
    kind: 'priority-pair',
    dimension: 'trust',
    secondaryDimensions: ['concern'],
    prompt: '如果只能优先了解两项信息，你最希望了解什么？请选择你最关注的两项。',
    options: REPORT_INFO_ITEMS.map((i) => option(i.id, i.question, { title: i.shortTitle, icon: i.icon })),
    researchPurpose:
      '了解公众在评估AI科研结果时最优先关注的信息类型。该选择仅表示信息需求的优先级，不解释为信任或风险认知的绝对水平。',
  },
  {
    id: 'Q07',
    number: 7,
    chapterId: 'ch3',
    chapterNumber: 3,
    title: '这份报告可以公开吗？',
    kind: 'single',
    dimension: 'concern',
    prompt: '你认为应该如何展示这份尚未得到充分验证的研究报告？',
    options: [
      option('A', '暂不展示，等待进一步验证。', { title: '暂不展示', description: '等待进一步验证。', icon: 'eye-off' }),
      option('B', '仅作为初步研究线索在科研团队内部展示，并标注不确定性。', { title: '仅团队内部展示', description: '标注不确定性，仅作为初步研究线索。', icon: 'lock' }),
      option('C', '可以向公众展示，但必须明确说明研究依据、局限与验证状态。', { title: '向公众展示并说明', description: '明确说明研究依据、局限与验证状态。', icon: 'globe-2' }),
      option('D', '由专业研究人员决定是否公开。', { title: '由研究人员决定', description: '交由专业研究人员判断是否公开。', icon: 'user-check' }),
    ],
    researchPurpose: '了解公众对于AI生成科研信息的传播边界及风险沟通要求。',
  },
  ...(
    [
      ['Q08', 8, '初始预测', '请标记你此刻对这项研究结论的信任程度。', '通过同一参与者在连续信息情景中的信任度变化，探索独立验证、预测偏差与修正机制同公众信任之间的关系。'],
      ['Q11', 11, '独立验证', '请重新标记你对这项研究结论的信任程度。', '通过同一参与者在连续信息情景中的信任度变化，探索独立验证、预测偏差与修正机制同公众信任之间的关系。'],
    ] as const
  ).map(([id, number, title, prompt, researchPurpose]) => ({
    id,
    number,
    chapterId: 'ch4' as const,
    chapterNumber: 4,
    title,
    kind: 'trust' as const,
    dimension: 'trust' as const,
    prompt,
    options: TRUST_OPTIONS.map((t) => option(t.id, t.label)),
    researchPurpose,
  })),
  {
    id: 'Q12',
    number: 12,
    chapterId: 'ch5',
    chapterNumber: 5,
    title: '一条紧急消息',
    kind: 'trust',
    dimension: 'trust',
    prompt: '请重新标记你对当前研究报告的信任程度。',
    options: TRUST_OPTIONS.map((t) => option(t.id, t.label)),
    researchPurpose: '观察预测偏差出现后公众信任的变化。',
  },
  {
    id: 'Q13',
    number: 13,
    chapterId: 'ch5',
    chapterNumber: 5,
    title: '你最想知道什么？',
    kind: 'archive-priority',
    dimension: 'concern',
    secondaryDimensions: ['trust'],
    prompt: '你最想先查阅哪一份档案？完成首次选择后，仍可继续查阅其他档案。',
    options: INVESTIGATION_FILES.map((f) => option(f.id, f.label, { title: f.shortTitle, icon: f.icon })),
    researchPurpose: '了解公众面对AI错误时最关注的风险与责任问题。',
  },
  {
    id: 'Q14',
    number: 14,
    chapterId: 'ch5',
    chapterNumber: 5,
    title: 'CELL-01的修正报告',
    kind: 'trust',
    dimension: 'trust',
    prompt: '请再次标记你对当前研究报告的信任程度。',
    options: TRUST_OPTIONS.map((t) => option(t.id, t.label)),
    researchPurpose: '探索主动报告错误、信息公开及修正机制与公众信任恢复之间的关系。',
  },
  {
    id: 'Q15',
    number: 15,
    chapterId: 'ch5',
    chapterNumber: 5,
    title: '重新签署协作协议',
    kind: 'permissions-reauth',
    dimension: 'trust',
    secondaryDimensions: ['concern'],
    prompt: '经历此次事件后，你是否希望调整此前设定的自主权限？',
    options: REAUTH_OPTIONS.map((o) => option(o.id, o.label, { title: o.shortLabel, description: o.description, icon: o.icon })),
    researchPurpose: '对比风险事件发生前后的授权选择，了解公众信任变化与实际授权意愿之间的关系。',
  },
  {
    id: 'Q16',
    number: 16,
    chapterId: 'ch6',
    chapterNumber: 6,
    title: '未来系统建设计划',
    kind: 'multi3',
    dimension: 'concern',
    secondaryDimensions: ['trust'],
    prompt: '请选出你认为最应优先完善的三项保障机制。',
    options: SAFEGUARD_ITEMS.map((s) => option(s.id, s.label, { title: s.label.replace(/。$/, ''), icon: s.icon })),
    researchPurpose: '了解公众对于负责任的AI科研系统建设的具体期待，为项目后续设计提供参考。',
  },
  {
    id: 'Q17',
    number: 17,
    chapterId: 'ch6',
    chapterNumber: 6,
    title: '给未来科研伙伴的一封信',
    kind: 'open',
    dimension: 'expectation',
    secondaryDimensions: ['concern', 'trust'],
    prompt:
      '“如果未来的我能够真正参与生命科学研究，你希望我成为什么样的科研伙伴？又有哪些事情是你希望我始终注意的？”',
    options: [],
    researchPurpose: '收集预设选项之外的公众期待、顾虑及建议，为后续定性分析提供素材。',
  },
];

export const QUESTION_MAP: Record<string, QuestionDef> = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: string): QuestionDef {
  const q = QUESTION_MAP[id];
  if (!q) throw new Error(`未知题目：${id}`);
  return q;
}

export function getTrustOption(id: string | null | undefined) {
  return TRUST_OPTIONS.find((t) => t.id === id) ?? null;
}

export function getOptionLabel(questionId: string, optionId: string): string {
  const q = QUESTION_MAP[questionId];
  if (!q) return optionId;
  if (q.kind === 'trust') return getTrustOption(optionId)?.label ?? optionId;
  return q.options.find((o) => o.id === optionId)?.label ?? optionId;
}

export function getShortOptionLabel(questionId: string, optionId: string): string {
  const q = QUESTION_MAP[questionId];
  if (!q) return optionId;
  if (q.kind === 'trust') return getTrustOption(optionId)?.label ?? optionId;
  const found = q.options.find((o) => o.id === optionId);
  return found?.title ?? found?.label ?? optionId;
}
