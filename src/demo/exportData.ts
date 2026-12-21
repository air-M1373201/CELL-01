import { MAIN_QUESTIONS, UPGRADE_AREAS } from '../data/questions';
import type { GameSession } from '../game/types';
import { computeAdminStats } from '../services/adminStats';
import { csvEscape } from '../services/exportCsv';
import { folderOf, reviewOf, type Workspace } from './data';
import { trustSummary } from './metrics';
import { allFolders, valid } from './model';

export const exportModes = {
  eligible: '纳入分析',
  consented: '全部同意',
  completed: '已完成',
} as const;
export type ExportMode = keyof typeof exportModes;
export type FileKind = 'answers' | 'letters' | 'statistics' | 'json';
export interface ExportInput {
  workspace: Workspace;
  sessions: GameSession[];
  scope: string;
  mode: ExportMode;
}

const dataLabel = 'CELL-01 模拟数据';
const reviewLabels = { normal: '正常', flagged: '待复核', excluded: '已排除' } as const;
const willLabels = { yes: '愿意', no: '暂不愿意', unsure: '暂不确定', '': '未填写' };

export function rowsForExport(sessions: GameSession[], w: Workspace, mode: ExportMode) {
  return sessions.filter(s => s.isDemo && s.consent === true && s.status !== 'declined' &&
    (mode === 'consented' || (mode === 'completed' ? s.status === 'completed' : valid(s, w))));
}

export function hasLetter(s: GameSession) {
  return !s.answers.Q09?.skipped && !!s.answers.Q09?.answerText.trim();
}

const metadata = ['会话编号', '匿名任务编号', '活动编号', '活动名称', '题本版本', '答卷状态', '复核状态',
  '复核原因', '已收藏', '标签', '研究备注'];

function perSession(s: GameSession, w: Workspace) {
  const annotation = w.records[s.id];
  const folder = folderOf(w, s.id);
  const name = w.folders.find(f => f.id === folder)?.name ?? '未分类';
  return [
    s.id, s.participantId, folder, name, s.schemaVersion, s.status === 'completed' ? '已完成' : '进行中',
    reviewLabels[reviewOf(w, s.id)], annotation?.reason, annotation?.favorite ? '是' : '否',
    annotation?.tags?.join('、'), annotation?.note,
  ];
}

function answerTable(sessions: GameSession[], w: Workspace) {
  const headers = [
    ...metadata, '开始时间', '完成时间', '用时（秒）',
    ...MAIN_QUESTIONS.flatMap(q => [q.id + ' 选项编号', q.id + ' ' + q.title]),
    ...UPGRADE_AREAS.map(a => 'Q02 ' + a.title + '（点）'),
    'Q02 最高投入能力', 'Q02 选项呈现顺序', 'Q04 选项呈现顺序', 'Q05 报告回答顺序', 'Q08 选项呈现顺序',
    'Q06-1 信心评分', 'Q06-2 信心评分', 'Q06-3 信心评分',
    'Q09 信件状态', 'Q09 公众信件', '访谈意愿', '体验反馈',
  ];
  const rows = sessions.map(s => {
    const { answers } = s;
    const points = answers.Q02?.answerData.allocation as Record<string, number> | undefined;
    const elapsed = s.completedAt && s.startedAt ? Date.parse(s.completedAt) - Date.parse(s.startedAt) : NaN;
    const order = (id: 'Q02' | 'Q04' | 'Q05' | 'Q08') => {
      const ids = answers[id]?.answerData.presentationOrder ?? s.optionOrders?.[id];
      return Array.isArray(ids) ? ids.join('|') : '';
    };
    return [
      ...perSession(s, w), s.startedAt, s.completedAt,
      Number.isFinite(elapsed) ? Math.round(elapsed / 1000) : '',
      ...MAIN_QUESTIONS.flatMap(q => [answers[q.id]?.optionIds.join('|'), answers[q.id]?.optionLabels.join('、')]),
      ...UPGRADE_AREAS.map(a => points?.[a.id]),
      UPGRADE_AREAS.filter(a => (answers.Q02?.answerData.topAreas as string[] | undefined)?.includes(a.id))
        .map(a => a.title).join('、'),
      order('Q02'), order('Q04'), order('Q05'), order('Q08'),
      ...(['Q06-1', 'Q06-2', 'Q06-3'] as const).map(id =>
        answers[id]?.optionIds.includes('T6') ? '无法判断' : answers[id]?.answerData.trustScore),
      hasLetter(s) ? '已留言' : answers.Q09?.skipped ? '已跳过' : '未提交',
      answers.Q09?.answerText, willLabels[s.followUp?.willing ?? ''], s.followUp?.feedback,
    ];
  });
  return { headers, rows };
}

function letterTable(sessions: GameSession[], w: Workspace) {
  return {
    headers: [...metadata, '提交时间', '公众信件', '访谈意愿', '体验反馈'],
    rows: sessions.filter(hasLetter).map(s => [
      ...perSession(s, w), s.answers.Q09?.answeredAt, s.answers.Q09?.answerText,
      willLabels[s.followUp?.willing ?? ''], s.followUp?.feedback,
    ]),
  };
}

function statsTable(sessions: GameSession[]) {
  const headers = ['题号', '题目', '选项编号', '统计项', '份数', '分母（份）', '占比（%）', '均值', '统计说明'];
  const rows: unknown[][] = [];
  const stats = computeAdminStats(sessions, 'demo');
  const ratio = (n: number, base: number) => base ? (100 * n / base).toFixed(2) : '';
  for (const q of stats.questions) {
    const label = [q.questionId, q.title];
    for (const opt of [...q.options, ...q.extras]) {
      rows.push([...label, opt.id, opt.label, opt.count, q.answered, ratio(opt.count, q.answered), '', q.note]);
    }
    for (const item of q.averagePerOption ?? []) {
      rows.push([...label, item.id, item.label + ' · 有投入', item.count, q.answered,
        ratio(item.count, q.answered), q.answered ? item.average.toFixed(3) : '', '均值为该能力平均投入点数，含零点']);
      rows.push([...label, item.id, item.label + ' · 最高投入', item.top, q.answered,
        ratio(item.top, q.answered), '', '含并列最高项']);
    }
    if (q.kind === 'trust') {
      rows.push([...label, '', '有效评分', q.validN, q.answered, ratio(q.validN, q.answered),
        q.average?.toFixed(3), '均值仅计入 1 至 5 分']);
    }
  }
  const trust = trustSummary(sessions);
  for (const pair of trust.pairs) {
    const label = [`Q06-${pair.from + 1} × Q06-${pair.to + 1}`, '信心变化'];
    for (const [name, n] of [['上升', pair.up], ['相同', pair.same], ['下降', pair.down]] as const) {
      rows.push([...label, '', name, n, pair.n, ratio(n, pair.n), '', '仅比较两轮评分均有效的会话']);
    }
  }
  rows.push(['Q06', '信心恢复', '', '回到或超过初始水平', trust.recovered, trust.dropped,
    ratio(trust.recovered, trust.dropped), '', '以三轮有效且第二轮下降的会话为分母']);
  const change = stats.permissionChanges;
  for (const [name, n] of [['扩大', change.up], ['不变', change.same], ['收紧', change.down]] as const) {
    rows.push(['Q03-2 × Q07', '前后授权变化', '', name, n, change.comparable,
      ratio(n, change.comparable), '', '仅比较两次都作答的会话']);
  }
  return { headers, rows };
}

export function makeCsv(kind: Exclude<FileKind, 'json'>, input: ExportInput) {
  const { sessions, workspace, scope, mode } = input;
  const sample = rowsForExport(sessions, workspace, mode);
  const table = kind === 'answers' ? answerTable(sample, workspace)
    : kind === 'letters' ? letterTable(sample, workspace) : statsTable(sample);
  const line = (values: unknown[]) => values.map(csvEscape).join(',');
  const prefix = [dataLabel, scope, exportModes[mode]];
  return [
    line(['数据来源', '筛选范围', '样本口径', ...table.headers]),
    ...table.rows.map(row => line([...prefix, ...row])),
  ].join('\r\n');
}

export function makeBackup(input: ExportInput) {
  const { sessions, workspace, scope, mode } = input;
  const sample = rowsForExport(sessions, workspace, mode);
  const folders = new Set(sample.map(s => folderOf(workspace, s.id)));
  return {
    isDemo: true, source: dataLabel, exportedAt: new Date().toISOString(), scope,
    filter: exportModes[mode], count: sample.length,
    folders: allFolders(workspace).filter(f => folders.has(f.id)),
    records: Object.fromEntries(sample.map(s => [s.id, {
      ...workspace.records[s.id], folderId: folderOf(workspace, s.id), review: reviewOf(workspace, s.id),
    }])),
    sessions: sample,
  };
}
