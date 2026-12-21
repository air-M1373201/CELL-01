import type { GameSession } from '../game/types';
import { folderOf, reviewOf, type Workspace } from './data';

export const pages = {
  overview: '数据总览', activities: '活动管理', records: '答卷管理',
  expectation: '公众期待', concern: '公众顾虑', trust: '公众信任', cross: '交叉分析',
  messages: '公众留言', exports: '数据导出', settings: '系统设置',
};
export type Page = keyof typeof pages;
export type Status = 'flagged' | 'consented' | 'completed' | 'in_progress';
export type Navigate = (page: Page, status?: Status) => void;
export type Range = 7 | 14 | 30 | 60;
export const fmt = new Intl.NumberFormat('zh-CN').format;
export const pct = (n: number, total: number) => total ? (100 * n / total).toFixed(1) + '%' : '—';

export function ymd(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
}

export function shift(day: string, offset: number) {
  const d = new Date(day + 'T12:00:00');
  d.setDate(d.getDate() + offset);
  return ymd(d);
}

export function scopeByTime(sessions: GameSession[], anchor: string, days: Range, previous = false) {
  const end = shift(anchor, previous ? -days : 0);
  const start = shift(end, 1 - days);
  return sessions.filter((s) => {
    const day = ymd(new Date(s.createdAt));
    return s.isDemo && day >= start && day <= end;
  });
}

export function valid(s: GameSession, w: Workspace) {
  return s.isDemo && s.consent === true && s.status === 'completed' && reviewOf(w, s.id) !== 'excluded';
}

export function summarize(sessions: GameSession[], w: Workspace) {
  const accepted = sessions.filter(s => s.consent);
  const completed = accepted.filter(s => s.status === 'completed');
  const eligible = completed.filter(s => valid(s, w));
  const letters = eligible.filter(s => !!s.answers.Q09?.answerText);
  const interview = eligible.filter(s => s.followUp?.willing === 'yes').length;
  const flagged = sessions.filter(s => reviewOf(w, s.id) === 'flagged').length;
  const duration = completed.reduce((sum, s) => sum +
    Math.max(0, Date.parse(s.completedAt!) - Date.parse(s.startedAt ?? s.createdAt)), 0);
  return {
    count: accepted.length, done: completed.length, rate: accepted.length ? completed.length * 100 / accepted.length : 0,
    eligible: eligible.length, letters: letters.length, interview, flagged,
    duration: completed.length ? Math.round(duration / completed.length / 1000) : 0,
  };
}

export function allFolders(w: Workspace) {
  return [...w.folders, { id: 'unfiled', name: '未分类', paused: false, createdAt: '' }];
}

export function removeFolder(w: Workspace, id: string): Workspace {
  if (id === 'unfiled') return w;
  const records = { ...w.records };
  for (const key of Object.keys(records)) {
    if (folderOf(w, key) === id) records[key] = { ...records[key], folderId: 'unfiled' };
  }
  return { ...w, records, folders: w.folders.filter(f => f.id !== id) };
}

export function periodSeries(sessions: GameSession[], w: Workspace, end: string, n: Range, weekly: boolean) {
  const start = shift(end, 1 - n);
  const dates = Array.from({ length: n }, (_, i) => shift(start, i));
  const byDay = new Map<string, GameSession[]>();
  for (const row of sessions) {
    const day = ymd(new Date(row.createdAt));
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(row);
  }
  const results = [];
  const stride = weekly ? 7 : 1;
  for (let i = 0; i < n; i += stride) {
    const slice = dates.slice(i, i + stride);
    const date = slice[0].slice(5).replace('-', '/');
    const last = slice.at(-1)!.slice(5).replace('-', '/');
    results.push({ date, label: weekly ? date + ' – ' + last : date,
      ...summarize(slice.flatMap(d => byDay.get(d) ?? []), w) });
  }
  return results;
}
