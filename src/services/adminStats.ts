import {
  DIMENSION_META,
  MAIN_QUESTIONS,
  QUESTIONS,
  TRUST_OPTIONS,
  TRUST_STAGES,
  UPGRADE_AREAS,
  UPGRADE_TOTAL_POINTS,
  getQuestion,
  getTrustOption,
} from '../data/questions';
import type { DimensionId, GameSession, QuestionDef, QuestionId } from '../game/types';

export type AdminFilter = 'all' | 'formal' | 'demo';
export type SurveyVersion = GameSession['schemaVersion'];

export interface OptionStat {
  id: string;
  label: string;
  count: number;
  ratio: number;
}

export interface QuestionStat {
  questionId: QuestionId;
  title: string;
  kind: QuestionDef['kind'];
  dimension: DimensionId;
  secondaryDimensions: DimensionId[];
  researchPurpose: string;
  base: number;
  answered: number;
  options: OptionStat[];
  extras: OptionStat[];
  average: number | null;
  validN: number;
  averagePerOption?: { id: string; label: string; average: number; share: number; count: number; top: number }[];
  openAnswers?: { participantId: string; text: string; skipped: boolean }[];
  note?: string;
}

export function filterSessions(sessions: GameSession[], filter: AdminFilter, version?: SurveyVersion): GameSession[] {
  return sessions.filter((s) =>
    (version === undefined || (s.schemaVersion ?? 1) === version) &&
    (filter === 'all' || s.isDemo === (filter === 'demo')),
  );
}

function ratio(count: number, base: number): number {
  return base > 0 ? count / base : 0;
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function buildQuestionStat(q: QuestionDef, sessions: GameSession[]): QuestionStat {
  const pairs = sessions.flatMap(s => {
    const answer = s.answers[q.id];
    return answer ? [{ participantId: s.participantId, answer }] : [];
  });
  const answers = pairs.map(p => p.answer);
  const answered = pairs.length;
  const stat: QuestionStat = {
    questionId: q.id, title: q.title, kind: q.kind, dimension: q.dimension,
    secondaryDimensions: q.secondaryDimensions ?? [], researchPurpose: q.researchPurpose,
    base: sessions.length, answered, options: [], extras: [], average: null, validN: 0,
  };
  const option = (id: string, label: string, count: number): OptionStat => ({
    id, label, count, ratio: ratio(count, answered),
  });
  const countChoice = (id: string) => answers.filter(a => a.optionIds.includes(id)).length;

  if (q.id === 'Q02') {
    stat.averagePerOption = UPGRADE_AREAS.map(({ id, title }) => {
      const points = answers.map(a => Number((a.answerData.allocation as Record<string, number>)[id] ?? 0));
      const sum = points.reduce((x, y) => x + y, 0);
      const top = answers.filter(a => Array.isArray(a.answerData.topAreas) && a.answerData.topAreas.includes(id)).length;
      return {
        id, label: title, average: ratio(sum, answered), share: ratio(sum, answered * UPGRADE_TOTAL_POINTS),
        count: points.filter(value => value > 0).length, top,
      };
    });
    stat.note = '每份作答分配 4 点。并列最高的能力各计一次。';
  } else if (q.id === 'Q09') {
    stat.openAnswers = pairs.map(({ participantId, answer }) => ({
      participantId, text: answer.answerText, skipped: answer.skipped,
    }));
    const skipped = answers.filter(a => a.skipped).length;
    stat.extras = [option('submitted', '已留言', answered - skipped), option('skipped', '明确跳过', skipped)];
    stat.note = '未提交也未跳过的会话不计入本题分母。';
  } else if (q.kind === 'trust') {
    const scores = answers.flatMap(a => {
      const score = getTrustOption(a.optionIds[0])?.score;
      return score == null ? [] : [score];
    });
    stat.validN = scores.length;
    stat.average = mean(scores);
    for (const item of TRUST_OPTIONS) {
      (item.score === null ? stat.extras : stat.options).push(option(item.id, item.label, countChoice(item.id)));
    }
    stat.note = 'A 至 E 按 1 至 5 计分，F 单列，不计入均值。';
  } else {
    for (const o of q.options) {
      const isNoConcern = q.id === 'Q04' && o.id === 'G';
      (isNoConcern ? stat.extras : stat.options).push(option(o.id, o.title ?? o.label, countChoice(o.id)));
    }
    if (q.id === 'Q04') stat.note = '每份作答最多选两项，G 暂无特别顾虑须单选。';
    if (q.id === 'Q05') stat.note = '首问反映最希望先了解的信息，不作为信心评分。';
    if (q.id === 'Q08') stat.note = '每份作答恰选两项，选择顺序不代表优先级。';
  }
  return stat;
}

export interface TrustStageSummary {
  questionId: QuestionId;
  key: string;
  label: string;
  answered: number;
  valid: number;
  unknown: number;
  average: number | null;
  counts: number[];
}

function pairedChanges(sessions: GameSession[], before: QuestionId, after: QuestionId) {
  const deltas: number[] = [];
  for (const s of sessions) {
    const first = getTrustOption(s.answers[before]?.optionIds[0])?.score;
    const second = getTrustOption(s.answers[after]?.optionIds[0])?.score;
    if (first != null && second != null) deltas.push(second - first);
  }
  return {
    comparable: deltas.length,
    up: deltas.filter(d => d > 0).length,
    same: deltas.filter(d => d === 0).length,
    down: deltas.filter(d => d < 0).length,
    meanDelta: mean(deltas),
  };
}

// Rows and columns are stable option IDs. Presentation order is never a rank.
function crossTab(sessions: GameSession[], before: QuestionId, after: QuestionId) {
  const rows = getQuestion(before).options;
  const columns = getQuestion(after).options;
  const counts = rows.map(() => columns.map(() => 0));
  let comparable = 0, up = 0, same = 0, down = 0;
  for (const { answers } of sessions) {
    const i = rows.findIndex(o => o.id === answers[before]?.optionIds[0]);
    const j = columns.findIndex(o => o.id === answers[after]?.optionIds[0]);
    if (i < 0 || j < 0) continue;
    counts[i][j]++;
    comparable++;
    if (i < j) up++;
    else if (i > j) down++;
    else same++;
  }
  return { rows, columns, counts, comparable, up, same, down };
}

function highlightOf(stat: QuestionStat): string {
  if (!stat.answered) return '暂无数据';
  if (stat.averagePerOption) {
    const highest = Math.max(...stat.averagePerOption.map(o => o.average));
    const labels = stat.averagePerOption.filter(o => o.average === highest).map(o => o.label);
    return `平均投入最多为${labels.join('、')}（${highest.toFixed(2)} 点）`;
  }
  if (stat.kind === 'trust') {
    return stat.average === null ? '暂无有效评分' :
      `均值 ${stat.average.toFixed(2)} / 5 · 有效 ${stat.validN} 份 · 无法判断 ${stat.extras[0].count} 份`;
  }
  const items = [...stat.options, ...stat.extras];
  const highest = Math.max(0, ...items.map(o => o.count));
  const labels = items.filter(o => o.count === highest).map(o => o.label);
  return highest ? `${labels.join('、')}（${(highest / stat.answered * 100).toFixed(1)}%）` : '暂无数据';
}

export function computeAdminStats(allSessions: GameSession[], filter: AdminFilter, version: SurveyVersion = 2) {
  const sessions = filterSessions(allSessions, filter, version).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const participating = sessions.filter(s => s.consent === true && s.status !== 'declined');
  const completed = participating.filter(s => s.status === 'completed')
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const durations = completed.map(s =>
    s.startedAt && s.completedAt ? Date.parse(s.completedAt) - Date.parse(s.startedAt) : NaN
  ).filter(ms => Number.isFinite(ms) && ms > 0);
  const overview = {
    totalSessions: sessions.length,
    formalSessions: sessions.filter(s => !s.isDemo).length,
    demoSessions: sessions.filter(s => s.isDemo).length,
    participants: participating.length,
    completed: completed.length,
    inProgress: participating.length - completed.length,
    declined: sessions.filter(s => s.status === 'declined').length,
    completionRate: ratio(completed.length, participating.length),
    averageDurationMs: mean(durations),
    lastCompletedAt: completed[0]?.completedAt ?? null,
    totalAnswered: participating.reduce((sum, s) => sum + countAnswered(s), 0),
  };

  // Never resolve a legacy answer against current content, even when IDs overlap.
  const sample = version === 2 ? participating : [];
  const questions = version === 2 ? QUESTIONS.map(q => buildQuestionStat(q, sample)) : [];
  const trustStages: TrustStageSummary[] = version === 2 ? TRUST_STAGES.map(stage => {
    const stat = questions.find(q => q.questionId === stage.questionId)!;
    return {
      questionId: stage.questionId, key: stage.key, label: stage.label,
      answered: stat.answered, valid: stat.validN, unknown: stat.extras[0].count, average: stat.average,
      counts: stat.options.map(o => o.count),
    };
  }) : [];
  const trustTransitions = trustStages.flatMap((stage, i) =>
    trustStages.slice(i + 1).map(next => ({
      fromLabel: stage.label, toLabel: next.label,
      ...pairedChanges(sample, stage.questionId, next.questionId),
    })),
  );
  const dimensions = version === 2 ? (Object.keys(DIMENSION_META) as DimensionId[]).map(id => {
    const main = questions.filter(q => q.questionId !== 'Q09' && q.dimension === id);
    return {
      id, ...DIMENSION_META[id], primaryQuestionIds: main.map(q => q.questionId),
      relatedQuestionIds: questions.filter(q => q.questionId !== 'Q09' && q.secondaryDimensions.includes(id)).map(q => q.questionId),
      answeredResponses: main.reduce((n, q) => n + q.answered, 0),
      totalResponses: main.length * sample.length,
      highlights: main.map(q => ({ questionId: q.questionId, title: q.title, value: highlightOf(q) })),
    };
  }) : [];
  const followUps = completed.flatMap(s => s.followUp ? [{
    participantId: s.participantId, willing: s.followUp.willing, feedback: s.followUp.feedback,
    submittedAt: s.followUp.submittedAt, contact: s.followUp.contact ?? '', contactAt: s.followUp.contactAt ?? '',
  }] : []).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const followUp = {
    willingSubmitted: followUps.filter(f => f.willing).length,
    feedbackSubmitted: followUps.filter(f => f.feedback?.trim()).length,
    willingYes: followUps.filter(f => f.willing === 'yes').length,
    willingUnsure: followUps.filter(f => f.willing === 'unsure').length,
    willingNo: followUps.filter(f => f.willing === 'no').length,
    contactSubmitted: followUps.filter(f => f.contact).length,
    feedbacks: followUps,
  };
  return {
    generatedAt: new Date().toISOString(), filter, overview, questions, trustStages, trustTransitions,
    dimensions, followUp, sessions, expectationByPermission: crossTab(sample, 'Q03-1', 'Q03-2'),
    permissionChanges: crossTab(sample, 'Q03-2', 'Q07'),
  };
}

export function countAnswered(session: GameSession): number {
  if (session.schemaVersion !== 2) return Object.keys(session.answers).filter(id => id !== 'Q17').length;
  return MAIN_QUESTIONS.filter(q => session.answers[q.id]).length;
}
