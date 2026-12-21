import type { ChapterDef } from '../game/types';

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'prologue',
    number: 0,
    code: 'PROLOGUE',
    title: '初次见面',
    subtitle: '连接 CELL-01，开启未来科研之旅',
    objective: '角色代入、背景介绍与知情同意',
  },
  {
    id: 'ch1',
    number: 1,
    code: 'CHAPTER 01',
    title: '我们的第一项任务',
    subtitle: '选择研究方向，规划系统升级重点',
    objective: '探索公众对于虚拟细胞应用方向与核心功能的期待',
  },
  {
    id: 'ch2',
    number: 2,
    code: 'CHAPTER 02',
    title: '建立我们的协作协议',
    subtitle: '了解 AI 伙伴的能力边界，签署自主权限协议',
    objective: '探索公众对 AI 自主权限边界与人机分工的期待',
  },
  {
    id: 'ch3',
    number: 3,
    code: 'CHAPTER 03',
    title: '第一次意外发现',
    subtitle: '观察虚拟细胞，评估一份尚未验证的报告',
    objective: '探索公众对 AI 预测结果的处理倾向及信息需求',
  },
  {
    id: 'ch4',
    number: 4,
    code: 'CHAPTER 04',
    title: '一份不断完善的研究报告',
    subtitle: '在信息逐步补充中，标记你的信任程度',
    objective: '观察解释与局限、专业审核、独立验证与信任变化的关系',
  },
  {
    id: 'ch5',
    number: 5,
    code: 'CHAPTER 05',
    title: '并不完美的伙伴',
    subtitle: '面对预测偏差，重新审视信任与授权',
    objective: '探索风险关注、信任变化及权限调整倾向',
  },
  {
    id: 'ch6',
    number: 6,
    code: 'CHAPTER 06',
    title: '写给未来的 CELL-01',
    subtitle: '规划未来系统，生成你的协作档案',
    objective: '把体验转化为对未来技术设计与保障机制的具体期待',
  },
  {
    id: 'ending',
    number: null,
    code: 'ARCHIVE',
    title: '人机科研协作档案',
    subtitle: '你的每一次选择，都将成为未来设计的参考',
    objective: '生成并保存个人协作档案',
  },
];

export const CHAPTER_MAP = Object.fromEntries(CHAPTERS.map((c) => [c.id, c])) as Record<string, ChapterDef>;

/** 主线调研题数量（12 道）；Q17 为档案页选填留言，不计入主线进度 */
export const TOTAL_QUESTIONS = 12;
