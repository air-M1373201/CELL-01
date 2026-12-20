import {
  DIMENSION_META,
  QUESTIONS,
  TRUST_OPTIONS,
  TRUST_STAGES,
  getShortOptionLabel,
  getTrustOption,
} from '../data/questions';
import { DIRECTIONS, DIRECTION_ORDER } from '../data/directions';
import { getInitialPermissions, permissionCount } from '../game/branching';
import type {
  AnswerRecord,
  DimensionId,
  GameSession,
  PermissionSet,
  QuestionId,
  QuestionKind,
} from '../game/types';

export type AdminFilter = 'all' | 'formal' | 'demo';

export interface OptionStat {
  id: string;
  label: string;
  count: number;
  ratio: number;
}

export interface QuestionStat {
  questionId: QuestionId;
  number: number;
  title: string;
  kind: QuestionKind;
  dimension: DimensionId;
  secondaryDimensions: DimensionId[];
  researchPurpose: string;
  /** 统计基数：当前筛选范围内的已完成人数 */
  base: number;
  answered: number;
  options: OptionStat[];
  extras: OptionStat[];
  average: number | null;
  validN: number;
  averagePerOption?: { id: string; label: string; average: number; share: number; count: number }[];
  averageSelected?: number | null;
  openAnswers?: { participantId: string; text: string; skipped: boolean }[];
  note?: string;
}

export interface TrustStageSummary {
  questionId: QuestionId;
  key: string;
  label: string;
  shortLabel: string;
  answered: number;
  valid: number;
  unknown: number;
  average: number | null;
  counts: number[];
}

export interface TrustTransition {
  fromLabel: string;
  toLabel: string;
  comparable: number;
  up: number;
  same: number;
  down: number;
  meanDelta: number | null;
}

export interface DimensionStat {
  id: DimensionId;
  label: string;
  description: string;
  primaryQuestionIds: QuestionId[];
  relatedQuestionIds: QuestionId[];
  answeredResponses: number;
  totalResponses: number;
  trustAverage: number | null;
  highlights: { questionId: QuestionId; title: string; value: string }[];
}

export interface FollowUpStats {
  submitted: number;
  willingYes: number;
  willingUnsure: number;
  willingNo: number;
  feedbacks: { participantId: string; willing: string; feedback: string; submittedAt: string }[];
}

export interface AdminOverview {
  totalSessions: number;
  formalSessions: number;
  demoSessions: number;
  /** 同意知情同意的参与人数（status 为 in_progress 或 completed） */
  participants: number;
  completed: number;
  inProgress: number;
  declined: number;
  completionRate: number;
  averageDurationMs: number | null;
  lastCompletedAt: string | null;
  totalAnswered: number;
}

export interface AdminStats {
  generatedAt: string;
  filter: AdminFilter;
  overview: AdminOverview;
  questions: QuestionStat[];
  trustStages: TrustStageSummary[];
  trustTransitions: TrustTransition[];
  dimensions: DimensionStat[];
  followUp: FollowUpStats;
  sessions: GameSession[];
}

export function filterSessions(sessions: GameSession[], filter: AdminFilter): GameSession[] {
  if (filter === 'formal') return sessions.filter((s) => !s.isDemo);
  if (filter === 'demo') return sessions.filter((s) => s.isDemo);
  return sessions;
}

function ratio(count: number, base: number): number {
  return base > 0 ? count / base : 0;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function labelOf(questionId: QuestionId, optionId: string): string {
  if (questionId === 'Q08' || questionId === 'Q09' || questionId === 'Q10' || questionId === 'Q11' || questionId === 'Q12' || questionId === 'Q14') {
    return getTrustOption(optionId)?.label ?? optionId;
  }
  return getShortOptionLabel(questionId, optionId);
}

function finalPermissionsOf(session: GameSession): PermissionSet {
  return (
    session.branch.finalPermissions ??
    session.branch.initialPermissions ??
    getInitialPermissions(session.branch.initialProtocol ?? 'A')
  );
}

function blankStat(questionId: QuestionId, base: number): QuestionStat {
  const q = QUESTIONS.find((item) => item.id === questionId);
  if (!q) throw new Error(`未知题目：${questionId}`);
  return {
    questionId,
    number: q.number,
    title: q.title,
    kind: q.kind,
    dimension: q.dimension,
    secondaryDimensions: q.secondaryDimensions ?? [],
    researchPurpose: q.researchPurpose,
    base,
    answered: 0,
    options: [],
    extras: [],
    average: null,
    validN: 0,
  };
}

function buildSingleStat(
  questionId: QuestionId,
  answers: AnswerRecord[],
  base: number,
  optionIds: string[],
  labels: Record<string, string>,
): QuestionStat {
  const stat = blankStat(questionId, base);
  stat.answered = answers.length;
  stat.options = optionIds.map((id) => {
    const count = answers.filter((a) => a.optionIds[0] === id).length;
    return { id, label: labels[id] ?? labelOf(questionId, id), count, ratio: ratio(count, stat.answered) };
  });
  return stat;
}

function buildQuestionStat(questionId: QuestionId, completed: GameSession[]): QuestionStat {
  const base = completed.length;
  const pairs = completed
    .map((session) => ({ session, answer: session.answers[questionId] }))
    .filter((item): item is { session: GameSession; answer: AnswerRecord } => Boolean(item.answer));
  const answers = pairs.map((p) => p.answer);
  const stat = blankStat(questionId, base);
  stat.answered = answers.length;

  switch (stat.kind) {
    case 'single': {
      const q = QUESTIONS.find((item) => item.id === questionId)!;
      const built = buildSingleStat(questionId, answers, base, q.options.map((o) => o.id), {});
      stat.options = built.options;
      if (questionId === 'Q01') {
        const assigned = pairs.filter((p) => p.answer.optionIds[0] === 'E');
        if (assigned.length > 0) {
          stat.extras = DIRECTION_ORDER.map((dirId) => {
            const count = assigned.filter((p) => p.session.branch.directionId === dirId).length;
            return {
              id: dirId,
              label: `系统随机分配 → ${DIRECTIONS[dirId].title}`,
              count,
              ratio: ratio(count, assigned.length),
            };
          });
          stat.note = `选择「暂无明确偏好」的 ${assigned.length} 人，由系统按编号随机分配到了四个研究方向之一（上列为实际分配结果）。`;
        }
      }
      return stat;
    }

    case 'allocation': {
      const areas = QUESTIONS.find((item) => item.id === 'Q02')!.options;
      const totalPoints = answers.length * 6;
      let sumAllPoints = 0;
      const averages = areas.map((area) => {
        const pointsList = answers.map((a) => {
          const value = Number((a.answerData.allocation as Record<string, number> | undefined)?.[area.id] ?? 0);
          return Number.isFinite(value) ? value : 0;
        });
        const sum = pointsList.reduce((x, y) => x + y, 0);
        sumAllPoints += sum;
        const count = pointsList.filter((v) => v > 0).length;
        return {
          id: area.id,
          label: area.title ?? area.label,
          average: answers.length > 0 ? sum / answers.length : 0,
          share: totalPoints > 0 ? sum / totalPoints : 0,
          count,
        };
      });
      stat.averagePerOption = averages;
      stat.options = averages.map((item) => ({
        id: item.id,
        label: item.label,
        count: item.count,
        ratio: ratio(item.count, stat.answered),
      }));
      stat.note = `每名参与者共分配 6 点；「获得点数占比」为该项总点数 / 全部点数（${sumAllPoints} 点）。`;
      return stat;
    }

    case 'explore-report': {
      const items = QUESTIONS.find((item) => item.id === 'Q06')!.options;
      stat.options = items.map((item) => {
        const count = answers.filter((a) => a.optionIds.includes(item.id)).length;
        return { id: item.id, label: item.label, count, ratio: ratio(count, stat.answered) };
      });
      const totalViewed = answers.reduce((sum, a) => sum + a.optionIds.length, 0);
      stat.averageSelected = stat.answered > 0 ? totalViewed / stat.answered : null;
      const none = answers.filter((a) => a.optionIds.length === 0).length;
      stat.extras = [{ id: 'none', label: '未展开任何信息，直接进入下一环节', count: none, ratio: ratio(none, stat.answered) }];
      stat.note = '「查阅比例」以已作答该题的参与者人数为分母；该题允许多选或零选。';
      return stat;
    }

    case 'trust': {
      const numeric = answers
        .map((a) => getTrustOption(a.optionIds[0])?.score ?? null)
        .filter((v): v is number => v !== null);
      const unknown = answers.length - numeric.length;
      stat.validN = numeric.length;
      stat.average = mean(numeric);
      stat.options = TRUST_OPTIONS.filter((t) => t.score !== null).map((t) => {
        const count = answers.filter((a) => a.optionIds[0] === t.id).length;
        return { id: t.id, label: t.label, count, ratio: ratio(count, stat.answered) };
      });
      const unknownOption = TRUST_OPTIONS.find((t) => t.score === null);
      stat.extras = [
        {
          id: unknownOption?.id ?? 'T6',
          label: unknownOption?.label ?? '信息不足，无法判断',
          count: unknown,
          ratio: ratio(unknown, stat.answered),
        },
      ];
      stat.note = '均值仅按 T1–T5 五级计分（0–4），「信息不足，无法判断」不计入均值，单独列出。';
      return stat;
    }

    case 'archive-priority': {
      const files = QUESTIONS.find((item) => item.id === 'Q13')!.options;
      stat.options = files.map((file) => {
        const count = answers.filter((a) => a.optionIds[0] === file.id).length;
        return { id: file.id, label: `首选：${file.title ?? file.label}`, count, ratio: ratio(count, stat.answered) };
      });
      stat.extras = files.map((file) => {
        const count = answers.filter((a) => a.optionIds.includes(file.id)).length;
        return { id: `open_${file.id}`, label: `查阅：${file.title ?? file.label}`, count, ratio: ratio(count, stat.answered) };
      });
      stat.note = '「首选」为该题最先打开的档案；「查阅」为完成首次选择后继续打开过的比例（可查阅多份）。';
      return stat;
    }

    case 'permissions-reauth': {
      const q = QUESTIONS.find((item) => item.id === 'Q15')!;
      const built = buildSingleStat(questionId, answers, base, q.options.map((o) => o.id), {});
      stat.options = built.options;
      const countsByPermCount = [0, 0, 0, 0];
      pairs.forEach(({ session }) => {
        countsByPermCount[permissionCount(finalPermissionsOf(session))] += 1;
      });
      const labels = ['0 项可自主（逐次确认）', '1 项可自主', '2 项可自主', '3 项可自主（范围授权）'];
      stat.extras = countsByPermCount.map((count, index) => ({
        id: `perm_${index}`,
        label: `最终权限：${labels[index]}`,
        count,
        ratio: ratio(count, stat.answered),
      }));
      stat.note = '「最终权限」含参与者在方案预设基础上自行微调的开关状态。';
      return stat;
    }

    case 'multi3': {
      const q = QUESTIONS.find((item) => item.id === 'Q16')!;
      stat.options = q.options.map((opt) => {
        const count = answers.filter((a) => a.optionIds.includes(opt.id)).length;
        return { id: opt.id, label: labelOf(questionId, opt.id), count, ratio: ratio(count, stat.answered) };
      });
      stat.note = '每人按优先级选择 3 项，比例合计为 300%。';
      return stat;
    }

    case 'open': {
      const skipped = answers.filter((a) => a.skipped || !a.answerText.trim());
      const submitted = answers.length - skipped.length;
      stat.extras = [
        { id: 'submitted', label: '已写信并封存', count: submitted, ratio: ratio(submitted, stat.answered) },
        { id: 'skipped', label: '跳过（选填）', count: skipped.length, ratio: ratio(skipped.length, stat.answered) },
      ];
      stat.openAnswers = pairs.map(({ session, answer }) => ({
        participantId: session.participantId,
        text: answer.answerText,
        skipped: Boolean(answer.skipped) || !answer.answerText.trim(),
      }));
      stat.note = '信件为选填开放题，未做任何关键词评判，原文列出供定性分析。';
      return stat;
    }

    default: {
      return stat;
    }
  }
}

function computeTrustSummaries(completed: GameSession[], questionStats: QuestionStat[]): {
  stages: TrustStageSummary[];
  transitions: TrustTransition[];
} {
  const statsByQ = new Map(questionStats.map((q) => [q.questionId, q]));
  const stages: TrustStageSummary[] = TRUST_STAGES.map((stage) => {
    const stat = statsByQ.get(stage.questionId);
    const unknown = stat?.extras[0]?.count ?? 0;
    return {
      questionId: stage.questionId,
      key: stage.key,
      label: stage.label,
      shortLabel: stage.shortLabel,
      answered: stat?.answered ?? 0,
      valid: stat?.validN ?? 0,
      unknown,
      average: stat?.average ?? null,
      counts: (stat?.options ?? []).map((o) => o.count),
    };
  });

  const transitions: TrustTransition[] = [];
  for (let i = 1; i < TRUST_STAGES.length; i += 1) {
    const prev = TRUST_STAGES[i - 1];
    const curr = TRUST_STAGES[i];
    let up = 0;
    let same = 0;
    let down = 0;
    const deltas: number[] = [];
    completed.forEach((session) => {
      const a = getTrustOption(session.answers[prev.questionId]?.optionIds[0])?.score ?? null;
      const b = getTrustOption(session.answers[curr.questionId]?.optionIds[0])?.score ?? null;
      if (a === null || b === null) return;
      const delta = b - a;
      deltas.push(delta);
      if (delta > 0) up += 1;
      else if (delta < 0) down += 1;
      else same += 1;
    });
    transitions.push({
      fromLabel: prev.label,
      toLabel: curr.label,
      comparable: deltas.length,
      up,
      same,
      down,
      meanDelta: mean(deltas),
    });
  }
  return { stages, transitions };
}

function topOptions(list: OptionStat[]): OptionStat[] {
  const max = Math.max(0, ...list.map((o) => o.count));
  if (max <= 0) return [];
  return list.filter((o) => o.count === max);
}

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function highlightOf(stat: QuestionStat): string {
  if (stat.answered === 0) return '暂无数据';
  switch (stat.kind) {
    case 'allocation': {
      const list = stat.averagePerOption ?? [];
      const max = Math.max(0, ...list.map((item) => item.average));
      const top = list.filter((item) => item.average === max).map((item) => item.label);
      return top.length > 0 ? `人均投入最多：${top.join('、')}（${max.toFixed(1)} / 6 点）` : '暂无数据';
    }
    case 'explore-report':
      return `人均查阅 ${(stat.averageSelected ?? 0).toFixed(1)} 项 · ${pct(ratio(stat.answered - (stat.extras[0]?.count ?? 0), stat.answered))} 的参与者查阅了至少 1 项`;
    case 'trust':
      return stat.average === null
        ? `暂无有效评分（${stat.answered} 人选择无法判断）`
        : `均值 ${stat.average.toFixed(2)} / 4（有效 n=${stat.validN}）· 无法判断 ${stat.extras[0]?.count ?? 0} 人`;
    case 'open': {
      const submitted = stat.extras[0]?.count ?? 0;
      const skipped = stat.extras[1]?.count ?? 0;
      return `提交 ${submitted} 封 · 跳过 ${skipped} 人`;
    }
    case 'multi3': {
      const top = topOptions(stat.options);
      return top.length > 0 ? `入选最多：${top.map((o) => o.label).join('、')}（${pct(top[0].ratio)}）` : '暂无数据';
    }
    case 'archive-priority': {
      const top = topOptions(stat.options);
      return top.length > 0 ? `最先查阅最多：${top.map((o) => o.label.replace(/^首选：/, '')).join('、')}（${pct(top[0].ratio)}）` : '暂无数据';
    }
    default: {
      const top = topOptions(stat.options);
      return top.length > 0 ? `${top.map((o) => o.label.replace(/^首选：/, '')).join('、')}（${pct(top[0].ratio)}）` : '暂无数据';
    }
  }
}

export function computeAdminStats(allSessions: GameSession[], filter: AdminFilter): AdminStats {
  const sessions = filterSessions(allSessions, filter)
    .slice()
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  const completed = sessions
    .filter((s) => s.status === 'completed')
    .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const participants = sessions.filter((s) => s.consent === true || s.status === 'completed').length;
  const inProgress = sessions.filter((s) => s.status === 'in_progress').length;
  const declined = sessions.filter((s) => s.status === 'declined').length;

  const durations = completed
    .map((s) => (s.startedAt && s.completedAt ? Date.parse(s.completedAt) - Date.parse(s.startedAt) : NaN))
    .filter((ms) => Number.isFinite(ms) && ms > 0);

  const overview: AdminOverview = {
    totalSessions: sessions.length,
    formalSessions: sessions.filter((s) => !s.isDemo).length,
    demoSessions: sessions.filter((s) => s.isDemo).length,
    participants,
    completed: completed.length,
    inProgress,
    declined,
    completionRate: participants > 0 ? completed.length / participants : 0,
    averageDurationMs: mean(durations),
    lastCompletedAt: completed[0]?.completedAt ?? null,
    totalAnswered: sessions.reduce((sum, s) => sum + Object.keys(s.answers).length, 0),
  };

  const questions = QUESTIONS.map((q) => buildQuestionStat(q.id, completed));
  const { stages: trustStages, transitions: trustTransitions } = computeTrustSummaries(completed, questions);

  const statByQ = new Map(questions.map((q) => [q.questionId, q]));
  const dimensions: DimensionStat[] = (Object.keys(DIMENSION_META) as DimensionId[]).map((dimId) => {
    const meta = DIMENSION_META[dimId];
    const primary = QUESTIONS.filter((q) => q.dimension === dimId);
    const related = QUESTIONS.filter((q) => q.dimension === dimId || q.secondaryDimensions?.includes(dimId));
    const primaryStats = primary.map((q) => statByQ.get(q.id)).filter((s): s is QuestionStat => Boolean(s));
    const trustAverage =
      dimId === 'trust'
        ? mean(trustStages.filter((s) => s.average !== null).map((s) => s.average as number))
        : null;
    return {
      id: dimId,
      label: meta.label,
      description: meta.description,
      primaryQuestionIds: primary.map((q) => q.id),
      relatedQuestionIds: related.map((q) => q.id),
      answeredResponses: primaryStats.reduce((sum, s) => sum + s.answered, 0),
      totalResponses: primaryStats.reduce((sum, s) => sum + s.base, 0),
      trustAverage,
      highlights: primaryStats.map((s) => ({
        questionId: s.questionId,
        title: `${s.questionId} ${s.title}`,
        value: highlightOf(s),
      })),
    };
  });

  const followUps = completed
    .filter((s) => Boolean(s.followUp?.submittedAt))
    .map((s) => ({
      participantId: s.participantId,
      willing: s.followUp?.willing ?? '',
      feedback: s.followUp?.feedback ?? '',
      submittedAt: s.followUp?.submittedAt ?? '',
    }))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const followUp: FollowUpStats = {
    submitted: followUps.length,
    willingYes: followUps.filter((f) => f.willing === 'yes').length,
    willingUnsure: followUps.filter((f) => f.willing === 'unsure').length,
    willingNo: followUps.filter((f) => f.willing === 'no').length,
    feedbacks: followUps,
  };

  return {
    generatedAt: new Date().toISOString(),
    filter,
    overview,
    questions,
    trustStages,
    trustTransitions,
    dimensions,
    followUp,
    sessions,
  };
}
