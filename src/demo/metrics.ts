import {
  getQuestion, getTrustOption, REPORT_INFO_ITEMS, TRUST_STAGES, UPGRADE_AREAS, UPGRADE_TOTAL_POINTS,
} from '../data/questions';
import type { GameSession, QuestionId } from '../game/types';

type Group = { id: string; label: string };
export interface Variable {
  id: string;
  title: string;
  groups: Group[];
  values: (session: GameSession) => string[];
  multi?: boolean;
}

const selection = (s: GameSession, id: QuestionId) => s.answers[id]?.optionIds ?? [];
const groups = (items: Record<string, string>) => Object.entries(items).map(([id, label]) => ({ id, label }));

function allocation(s: GameSession) {
  const saved = s.answers.Q02?.answerData.allocation as Record<string, number> | undefined;
  if (!saved) return null;
  const values = UPGRADE_AREAS.map(a => saved[a.id] ?? 0);
  if (values.some(p => !Number.isInteger(p) || p < 0) ||
      values.reduce((sum, p) => sum + p, 0) !== UPGRADE_TOTAL_POINTS) return null;
  return values;
}

export function pointSummary(sessions: GameSession[]) {
  const points = sessions.flatMap(s => {
    const values = allocation(s);
    return values ? [values] : [];
  });
  const items = UPGRADE_AREAS.map((a, i) => {
    const sum = points.reduce((n, row) => n + row[i], 0);
    const top = points.filter(row => row[i] === Math.max(...row)).length;
    const counts = Array.from({ length: UPGRADE_TOTAL_POINTS + 1 }, (_, p) => points.filter(row => row[i] === p).length);
    return {
      id: a.id, label: a.title, sum, top, counts,
      mean: points.length ? sum / points.length : null,
      share: points.length ? sum / (points.length * UPGRADE_TOTAL_POINTS) : null,
    };
  });
  return { items, n: points.length };
}

function score(s: GameSession, id: QuestionId) {
  return getTrustOption(selection(s, id)[0])?.score ?? null;
}

export const recoveryTypes = groups({
  full: '完全恢复', above: '超越初始', partial: '部分恢复', flat: '未恢复', lower: '持续下降',
  other: '其他变化', unknown: '无法判断',
});

export function recoveryType(s: GameSession): string | null {
  const ids = TRUST_STAGES.map(t => selection(s, t.questionId)[0]);
  if (!ids.every(id => getTrustOption(id))) return null;
  if (ids.includes('T6')) return 'unknown';
  const [a, b, c] = ids.map(id => getTrustOption(id)!.score!);
  if (b >= a) return 'other';
  if (c === a) return 'full';
  if (c > a) return 'above';
  if (c > b) return 'partial';
  return c === b ? 'flat' : 'lower';
}

export function trustSummary(sessions: GameSession[]) {
  const stages = TRUST_STAGES.map(stage => {
    const values = sessions.flatMap(s => {
      const option = getTrustOption(selection(s, stage.questionId)[0]);
      return option ? [option.score] : [];
    });
    const numbers = values.filter((v): v is number => v !== null);
    return {
      ...stage, n: values.length, valid: numbers.length, unknown: values.length - numbers.length,
      mean: numbers.length ? numbers.reduce((n, x) => n + x, 0) / numbers.length : null,
      counts: [1, 2, 3, 4, 5, null].map(n => values.filter(v => v === n).length),
    };
  });
  const pairs = [[0, 1], [1, 2], [0, 2]].map(([from, to]) => {
    const diff = sessions.flatMap(s => {
      const start = score(s, stages[from].questionId);
      const end = score(s, stages[to].questionId);
      return start === null || end === null ? [] : [end - start];
    });
    return {
      from, to, n: diff.length, up: diff.filter(v => v > 0).length,
      same: diff.filter(v => v === 0).length, down: diff.filter(v => v < 0).length,
      mean: diff.length ? diff.reduce((n, d) => n + d, 0) / diff.length : null,
    };
  });
  const types = sessions.map(recoveryType);
  const recovery = recoveryTypes.map(t => ({ ...t, count: types.filter(v => v === t.id).length }));
  const dropped = recovery.slice(0, 5).reduce((n, t) => n + t.count, 0);
  const recovered = recovery[0].count + recovery[1].count;
  return { stages, pairs, recovery, dropped, recovered, valid: dropped + recovery[5].count };
}

const category = (id: QuestionId, title: string): Variable => {
  const q = getQuestion(id);
  return {
    id, title, multi: q.kind === 'multi',
    groups: id === 'Q05'
      ? REPORT_INFO_ITEMS.map(o => ({ id: o.id, label: o.shortTitle }))
      : q.options.map(o => ({ id: o.id, label: o.label.replace('信息不足，', '') })),
    values: s => selection(s, id),
  };
};

function one(id: string, title: string, categories: Group[], value: (s: GameSession) => string | null): Variable {
  return {
    id, title, groups: categories,
    values(s) {
      const result = value(s);
      return result === null ? [] : [result];
    },
  };
}

const ranks = (s: GameSession, q: QuestionId) => getQuestion(q).options.findIndex(o => o.id === selection(s, q)[0]);

export const variables: Variable[] = [
  category('Q01', 'Q1 应用方向'),
  {
    id: 'Q02', title: 'Q2 最高投入能力', groups: UPGRADE_AREAS.map(a => ({ id: a.id, label: a.title })), multi: true,
    values(s) {
      const points = allocation(s);
      return points ? UPGRADE_AREAS.filter((_, i) => points[i] === Math.max(...points)).map(a => a.id) : [];
    },
  },
  one('improvement', 'Q2 自我改进投入',
    Array.from({ length: UPGRADE_TOTAL_POINTS + 1 }, (_, i) => ({ id: String(i), label: i + ' 点' })),
    s => {
      const values = allocation(s);
      return values ? String(values[UPGRADE_AREAS.findIndex(a => a.id === 'improvement')]) : null;
    }),
  category('Q03-1', 'Q3-1 理想能力'),
  category('Q03-2', 'Q3-2 初始授权'),
  category('Q04', 'Q4 优先顾虑'),
  category('Q05', 'Q5 首问信息'),
  ...TRUST_STAGES.map((t, i) => category(t.questionId, 'Q6-' + (i + 1) + ' ' + t.label)),
  one('rebound', 'Q6 信心回升', groups({ up: '回升', same: '持平', down: '下降', unknown: '无法判断' }), s => {
    const b = getTrustOption(selection(s, 'Q06-2')[0]);
    const c = getTrustOption(selection(s, 'Q06-3')[0]);
    if (!b || !c) return null;
    if (b.score === null || c.score === null) return 'unknown';
    return c.score === b.score ? 'same' : c.score > b.score ? 'up' : 'down';
  }),
  one('recovery', 'Q6 信心恢复类型', recoveryTypes, recoveryType),
  category('Q07', 'Q7 再次授权'),
  one('permission', 'Q3-2 → Q7 授权变化', groups({ up: '扩大', same: '不变', down: '收紧' }), s => {
    const first = ranks(s, 'Q03-2');
    const last = ranks(s, 'Q07');
    if (first < 0 || last < 0) return null;
    return first === last ? 'same' : last > first ? 'up' : 'down';
  }),
  category('Q08', 'Q8 保障措施'),
];

export const presets = [
  ['应用方向与能力', 'Q01', 'Q02'],
  ['能力与理想自主性', 'Q02', 'Q03-1'],
  ['理想能力与授权', 'Q03-1', 'Q03-2'],
  ['初始授权与顾虑', 'Q03-2', 'Q04'],
  ['顾虑与首问', 'Q04', 'Q05'],
  ['顾虑与保障', 'Q04', 'Q08'],
  ['自我改进与回升', 'improvement', 'rebound'],
  ['顾虑与信心', 'Q04', 'recovery'],
  ['首问与信心', 'Q05', 'recovery'],
  ['信心恢复与授权变化', 'recovery', 'permission'],
  ['信心与保障', 'recovery', 'Q08'],
  ['能力与保障', 'Q02', 'Q08'],
] as const;

export function distribution(sessions: GameSession[], id: string) {
  const variable = variables.find(v => v.id === id)!;
  const keys = new Set(variable.groups.map(g => g.id));
  const sets = sessions.map(s => variable.values(s)).filter(ids => ids.some(k => keys.has(k)));
  const items = variable.groups.map(group => ({ ...group, count: sets.filter(ids => ids.includes(group.id)).length }));
  return { n: sets.length, items };
}

// Each base counts unique sessions. A multiple-choice pair can legitimately appear in several cells.
export function matrix(sessions: GameSession[], row: Variable, column: Variable) {
  const rows = row.groups.map(g => ({ ...g, count: 0 }));
  const columns = column.groups.map(g => ({ ...g, count: 0 }));
  const counts = rows.map(() => columns.map(() => 0));
  let n = 0;
  for (const s of sessions) {
    const rowIds = row.values(s);
    const colIds = column.values(s);
    const positions = rows.flatMap((item, i) => rowIds.includes(item.id) ? [i] : []);
    const indices = columns.flatMap((item, i) => colIds.includes(item.id) ? [i] : []);
    if (!positions.length || !indices.length) continue;
    n++;
    for (const j of indices) columns[j].count++;
    for (const i of positions) {
      rows[i].count++;
      for (const j of indices) counts[i][j]++;
    }
  }
  return { rows, columns, counts, n };
}
