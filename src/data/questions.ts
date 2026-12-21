import type { ChapterId, DimensionId, QuestionDef, QuestionId, TrustOptionId } from '../game/types';
import { DIRECTIONS, DIRECTION_ORDER } from './directions';
import { CHAPTER_MAP } from './chapters';

export const DIMENSION_META: Record<DimensionId, { label: string; short: string; description: string }> = {
  expectation: { label: '公众期待', short: '期待', description: '应用方向、功能优先级与理想自主能力' },
  concern: { label: '公众顾虑', short: '顾虑', description: '风险、信息需求与保障措施' },
  trust: { label: '公众信任', short: '信任', description: '未来预测信心与两次自主授权' },
};

export const TRUST_OPTIONS: { id: TrustOptionId; label: string; score: number | null }[] = [
  { id: 'T1', label: '完全没有信心', score: 1 },
  { id: 'T2', label: '不太有信心', score: 2 },
  { id: 'T3', label: '一般', score: 3 },
  { id: 'T4', label: '比较有信心', score: 4 },
  { id: 'T5', label: '非常有信心', score: 5 },
  { id: 'T6', label: '信息不足，无法判断', score: null },
];

export const TRUST_STAGES = [
  { key: 'validated', questionId: 'Q06-1', label: '第一组结果', shortLabel: '首次验证', context: '第一组实验结果与预测基本一致' },
  { key: 'deviation', questionId: 'Q06-2', label: '第二组结果', shortLabel: '预测出错', context: '第二组实验中，通路被激活，但细胞没有恢复得更快' },
  { key: 'adjusted', questionId: 'Q06-3', label: '模型调整后', shortLabel: '调整模型', context: '调整后的模型尚未经过新的独立验证' },
] as const;

export const REPORT_INFO_ITEMS = [
  {
    id: 'A', code: 'A', shortTitle: '数据来源', icon: 'database',
    question: '你使用了哪些数据进行预测？',
    answer: '我参考了已有的细胞状态记录，以及这次模拟里通路的活动变化和细胞恢复所用的时间。',
  },
  {
    id: 'B', code: 'B', shortTitle: '分析过程', icon: 'workflow',
    question: '你是如何分析这些数据并得出结论的？',
    answer: '我把不同记录放在一起比较。有些记录里，通路越活跃，细胞恢复得越快。我据此提出了这个预测。',
  },
  {
    id: 'C', code: 'C', shortTitle: '出错因素', icon: 'triangle-alert',
    question: '哪些因素可能导致你的预测出错？',
    answer: '已有记录可能只覆盖部分环境。换个环境，我看到的规律就可能不成立。',
  },
  {
    id: 'D', code: 'D', shortTitle: '实验验证', icon: 'flask-conical',
    question: '你的预测经过真实实验验证了吗？',
    answer: '目前只有模拟分析。还没有独立实验能告诉我们，这次预测是否成立。',
  },
];

export const UPGRADE_TOTAL_POINTS = 4;
export const UPGRADE_AREAS = [
  { id: 'efficiency', title: '研究效率', label: '研究效率', icon: 'zap',
    description: '在更短的时间内完成更多研究分析。', reply: '接下来的研究，我会更注重效率。' },
  { id: 'reliability', title: '预测可靠性', label: '预测可靠性', icon: 'shield-check',
    description: '提供更加准确、稳定的预测结果。', reply: '接下来的预测，我会尽量让结果更稳定、准确。' },
  { id: 'discovery', title: '科学发现能力', label: '科学发现能力', icon: 'sparkles',
    description: '发现人类可能忽略的规律和研究线索。', reply: '希望接下来能和你一起发现一些有意思的现象。' },
  { id: 'transparency', title: '信息透明度', label: '信息透明度', icon: 'scan-eye',
    description: '让人们更容易理解 AI 得出结论的依据和过程。', reply: '接下来，我会尽量把判断的依据和过程讲清楚。' },
  { id: 'improvement', title: '自我改进能力', label: '自我改进能力', icon: 'refresh-cw',
    description: '从新的研究数据和过去的错误中持续学习。', reply: '我会对照新的数据和结果，不断修正自己的判断。' },
];

const IDEAL_OPTIONS = [
  { id: 'A', label: '按照指令执行', description: '根据研究人员给出的每一步指令完成任务。', icon: 'terminal' },
  { id: 'B', label: '自主执行计划', description: '根据研究人员制定的完整计划，自行完成各项研究步骤。', icon: 'list-checks' },
  { id: 'C', label: '自主制定计划', description: '根据研究目标，自行制定研究方案并完成相应任务。', icon: 'workflow' },
  { id: 'D', label: '自主调整计划', description: '根据研究目标制定方案，并根据中间结果自主调整后续研究计划。', icon: 'sliders-horizontal' },
];

// Keep the wording and ordinal scale identical at both decisions.
export const AUTHORIZATION_OPTIONS = [
  { id: 'A', label: '逐步授权', description: '每个研究步骤均需经过人工确认后才能执行。', icon: 'user-check' },
  { id: 'B', label: '执行授权', description: '可以自主执行人类制定的研究计划，但不能自行制定或修改计划。', icon: 'clipboard-list' },
  { id: 'C', label: '规划授权', description: '可以自主制定并执行研究计划，但中途调整计划需要人工确认。', icon: 'workflow' },
  { id: 'D', label: '范围授权', description: '可以在预先批准的范围内自主制定、执行和调整研究计划。', icon: 'sliders-horizontal' },
];
export const PROTOCOL_OPTIONS = Object.fromEntries(AUTHORIZATION_OPTIONS.map((o) => [o.id, o]));

export const CONCERN_ITEMS = [
  { id: 'A', label: '预测错误', description: '研究结论与实际情况不符。', icon: 'triangle-alert' },
  { id: 'B', label: '数据偏差', description: '研究数据不够全面或存在偏差。', icon: 'database' },
  { id: 'C', label: '过程不透明', description: '难以理解 AI 得出结论的过程。', icon: 'scan-eye' },
  { id: 'D', label: '自主行为越界', description: 'AI 执行未经授权的操作。', icon: 'lock' },
  { id: 'E', label: '过度依赖', description: '科研人员忽视自身的独立判断。', icon: 'users' },
  { id: 'F', label: '责任不明确', description: '出现问题后难以确定责任归属。', icon: 'scale' },
  { id: 'G', label: '暂无特别顾虑', description: '选这一项即可单独提交。', icon: 'circle' },
];
export const SAFEGUARD_TARGET_COUNT = 2;
export const SAFEGUARD_ITEMS = [
  { id: 'A', label: '独立验证', description: '通过独立实验检验 AI 的预测结果。', icon: 'flask-conical' },
  { id: 'B', label: '数据质量检查', description: '检查 AI 使用的数据是否全面、可靠。', icon: 'database' },
  { id: 'C', label: '提高透明度', description: '让 AI 清楚说明研究结论的依据和分析过程。', icon: 'scan-eye' },
  { id: 'D', label: '限制自主权限', description: '超出授权范围的操作必须经过人工确认。', icon: 'lock' },
  { id: 'E', label: '保持独立判断', description: '研究人员先独立分析，再参考 AI 的建议。', icon: 'user-check' },
  { id: 'F', label: '明确责任归属', description: '提前明确研究出现问题时由谁承担责任。', icon: 'scale' },
  { id: 'G', label: '错误追踪与修正', description: '记录 AI 出现过的错误，并利用这些记录改进后续表现。', icon: 'refresh-cw' },
];

function question(
  id: QuestionId, chapterId: ChapterId, title: string, dimension: DimensionId,
  kind: QuestionDef['kind'], prompt: string, options: QuestionDef['options'], researchPurpose: string,
): QuestionDef {
  return {
    id, number: Number(id.slice(1, 3)), chapterId, chapterNumber: CHAPTER_MAP[chapterId].number ?? 0,
    title, kind, dimension, prompt, options, researchPurpose,
  };
}

export const ARCHIVE_LETTER_QUESTION_ID = 'Q09' as const;

/** Single voluntary contact channel for interview follow-up, only after opting in. */
export const INTERVIEW_CONTACT_MAX_LENGTH = 120;

export const QUESTIONS: QuestionDef[] = [
  question('Q01', 'ch1', '四封合作邀请', 'expectation', 'single',
    '如果虚拟细胞技术能够进一步发展，你最希望它优先应用于以下哪个领域？',
    DIRECTION_ORDER.map((id) => {
      const d = DIRECTIONS[id];
      return { id: d.optionId, label: d.title, description: d.invitation, icon: d.icon };
    }), '虚拟细胞的优先应用方向'),
  question('Q02', 'ch1', '系统升级计划', 'expectation', 'allocation',
    '如果由你决定 CELL-01 的升级方向，你会如何分配这 4 个虚拟升级点？', UPGRADE_AREAS, '有限点数下的功能偏好'),
  question('Q03-1', 'ch2', '理想自主研究能力', 'expectation', 'single',
    '假设研究目标由人类确定，暂时不考虑实际操作权限，以下哪种自主研究能力最接近你对 AI 科研伙伴的期待？', IDEAL_OPTIONS, '理想的自主研究能力'),
  question('Q03-2', 'ch2', '实际自主操作权限', 'trust', 'single',
    '假设 CELL-01 已具备上述全部能力，在本次虚拟科研任务中，你愿意赋予它多大的自主操作权限？', AUTHORIZATION_OPTIONS, '本次任务的实际授权'),
  question('Q04', 'ch3', '你的顾虑', 'concern', 'multi',
    '与 CELL-01 共同开展研究时，你最担心出现哪些问题？', CONCERN_ITEMS, '最关心的风险或暂无特别顾虑'),
  question('Q05', 'ch3', '打开研究报告', 'concern', 'single',
    '如果只能优先了解一项信息，你会选择什么？',
    REPORT_INFO_ITEMS.map(({ id, question: label, icon }) => ({ id, label, icon })), '优先了解的信息'),
  ...TRUST_STAGES.map((stage, index) => question(stage.questionId, index === 0 ? 'ch4' : 'ch5',
    stage.label, 'trust', 'trust', '此刻，你对 CELL-01 未来的研究预测有多大信心？', TRUST_OPTIONS, stage.context)),
  question('Q07', 'ch5', '重新签署协作协议', 'trust', 'single',
    '在下一项虚拟科研任务中，你愿意赋予 CELL-01 多大的自主操作权限？', AUTHORIZATION_OPTIONS, '下一次任务的实际授权'),
  question('Q08', 'ch6', '未来系统建设计划', 'concern', 'multi',
    '为了让 AI 更可靠地参与未来的科学研究，你认为最应该优先采取哪些措施？', SAFEGUARD_ITEMS, '优先采用的两项保障措施'),
  question('Q09', 'ending', '给未来科研伙伴的一封信', 'expectation', 'open',
    '如果未来的我能够真正参与生命科学研究，你希望我成为什么样的科研伙伴？又有哪些事情是你希望我始终注意的？', [], '可选的补充期待与顾虑'),
];

export const MAIN_QUESTIONS = QUESTIONS.filter((q) => q.id !== ARCHIVE_LETTER_QUESTION_ID);
export const OPTIONAL_QUESTIONS = QUESTIONS.filter((q) => q.id === ARCHIVE_LETTER_QUESTION_ID);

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
