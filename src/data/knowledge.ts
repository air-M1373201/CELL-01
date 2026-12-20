import type { KnowledgeId } from '../game/types';

export interface KnowledgeCardDef {
  id: KnowledgeId;
  title: string;
  tagline: string;
  summary: string;
  points: string[];
  illustration: KnowledgeId;
}

export const KNOWLEDGE_CARDS: KnowledgeCardDef[] = [
  {
    id: 'virtual_cell',
    title: '什么是虚拟细胞？',
    tagline: '用计算模型模拟细胞的生命活动',
    summary:
      '虚拟细胞是把细胞的结构、代谢与调控规律转化为计算模型，在计算机中模拟部分生命活动。它不是真实细胞，结果需要真实实验来验证。',
    points: ['可以模拟部分细胞行为，帮助提出假设', '模型是对真实生命的简化，存在局限', '不能替代真实实验与专业判断'],
    illustration: 'virtual_cell',
  },
  {
    id: 'ai_agent',
    title: '什么是 AI Agent？',
    tagline: '能感知信息、分析并采取行动的系统',
    summary:
      'AI Agent 可以读取信息、分析数据、提出建议，并在设定范围内执行操作。在本项目中，CELL-01 就是由虚拟细胞模型与 AI Agent 组成的科研辅助系统。',
    points: ['接收信息 → 分析判断 → 给出建议或执行操作', '能力来自模型与规则，不是真实的意识', '自主范围取决于人类授予的权限'],
    illustration: 'ai_agent',
  },
  {
    id: 'black_box',
    title: '什么是 AI 黑盒？',
    tagline: '看得见输入和输出，却不容易理解中间过程',
    summary:
      '当我们知道 AI 输入了什么、输出了什么，却难以理解它为什么得出这个结论时，就称它为“黑盒”。可解释性研究希望让分析依据和过程更清楚。',
    points: ['输入与输出容易看到，中间推理不透明', '缺少解释会增加核查和追责的难度', '记录依据、展示过程有助于打开“黑盒”'],
    illustration: 'black_box',
  },
  {
    id: 'prediction_error',
    title: '为什么 AI 预测可能出错？',
    tagline: '数据、假设与现实之间总有差距',
    summary:
      'AI 的预测依赖训练数据、模型假设与模拟条件。如果数据覆盖不足、条件发生变化，或者模型把局部规律过度推广，预测就可能出现偏差。',
    points: ['样本不足或分布不均衡', '模型把简化假设当成了全部规律', '现实条件变化，超出模型适用范围'],
    illustration: 'prediction_error',
  },
  {
    id: 'human_verification',
    title: '为什么科研需要人工验证？',
    tagline: 'AI 给线索，验证确认真实性',
    summary:
      'AI 可以快速分析数据、提出假设，但它的结论只是研究线索之一。人工审核、独立验证与真实实验，是判断结论是否可靠的重要环节。',
    points: ['人工审核：检查逻辑、依据与风险', '独立验证：用不同方法或数据再次检验', '真实实验：在现实世界确认结论'],
    illustration: 'human_verification',
  },
  {
    id: 'autonomous_iteration',
    title: '什么是 AI 自主迭代？',
    tagline: '系统根据反馈调整自身策略',
    summary:
      '自主迭代指 AI 根据新数据或结果反馈，调整模型参数或工作方式，再进入下一轮运行。自主程度越高，越需要清晰的权限边界与监督记录。',
    points: ['根据反馈更新策略，再进入新一轮运行', '可以是参数更新，也可以是流程调整', '需要人类监督、透明记录与责任边界'],
    illustration: 'autonomous_iteration',
  },
];

export const KNOWLEDGE_MAP: Record<KnowledgeId, KnowledgeCardDef> = Object.fromEntries(
  KNOWLEDGE_CARDS.map((c) => [c.id, c]),
) as Record<KnowledgeId, KnowledgeCardDef>;
