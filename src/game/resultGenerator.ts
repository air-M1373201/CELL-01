import { completedQuestions } from '../data/story';
import { TOTAL_QUESTIONS } from '../data/chapters';
import { DIRECTIONS, RESEARCH_TOPIC } from '../data/directions';
import {
  AUTHORIZATION_OPTIONS, TRUST_STAGES, getQuestion, getTrustOption,
} from '../data/questions';
import { buildScientistMatch } from './scientistMatch';
import type { ArchiveProfile, GameSession, QuestionId } from './types';

const UNRECORDED = '未记录';
const LEVELS = AUTHORIZATION_OPTIONS.map(({ id }) => id);
const ROUND_NAMES = ['第一次', '第二次', '第三次'];
const STEP_NAMES = ['零', '一', '二', '三', '四'];

type TrustPoints = ArchiveProfile['trustPoints'];

function optionTitles(session: GameSession, questionId: QuestionId): string[] {
  const answer = session.answers[questionId];
  const question = getQuestion(questionId);
  return answer?.optionIds.map((id, i) => {
    const option = question.options.find((item) => item.id === id);
    return option?.label || answer.optionLabels[i] || UNRECORDED;
  }) ?? [];
}

function confidencePoints(session: GameSession): TrustPoints {
  return TRUST_STAGES.map((stage) => {
    const choice = getTrustOption(session.answers[stage.questionId]?.optionIds[0]);
    return {
      stageKey: stage.key,
      label: stage.label,
      optionId: choice?.id ?? null,
      score: choice?.score ?? null,
      trustLabel: choice?.label ?? UNRECORDED,
    };
  });
}

function describeConfidence(points: TrustPoints): string {
  const valid = points.flatMap(({ score }, index) => score === null ? [] : [{ score, index }]);
  if (points.every((point) => point.optionId === 'T6')) return '三次都选择了信息不足。';
  if (valid.length === 0) return '没有明确评分，无法判断变化趋势。';
  if (valid.length === 1) return '仅有一次明确评分，无法判断变化趋势。';

  const first = valid[0];
  const previous = valid[valid.length - 2];
  const last = valid[valid.length - 1];
  const difference = last.score - previous.score;
  const pair = difference === 0
    ? `${ROUND_NAMES[last.index]}与${ROUND_NAMES[previous.index]}相同`
    : `${ROUND_NAMES[last.index]}比${ROUND_NAMES[previous.index]}${difference > 0 ? '高' : '低'}${STEP_NAMES[Math.abs(difference)]}档`;
  if (valid.length === 2) return `${pair}。仅对照这两次明确评分。`;
  if (last.score === first.score && difference === 0) return '三次评分保持一致。';
  const compared = last.score === first.score ? '与第一次相同' : last.score > first.score ? '高于第一次' : '低于第一次';
  return `${pair}，${compared}。`;
}

function comparePermissions(session: GameSession) {
  const initial = LEVELS.indexOf(session.answers['Q03-2']?.optionIds[0] ?? '');
  const final = LEVELS.indexOf(session.answers.Q07?.optionIds[0] ?? '');
  const initialProtocolLabel = optionTitles(session, 'Q03-2')[0] ?? UNRECORDED;
  const finalProtocolLabel = optionTitles(session, 'Q07')[0] ?? UNRECORDED;
  const complete = initial >= 0 && final >= 0;
  const permissionChange = !complete ? '记录不全' : final === initial ? '保持一致' : final > initial ? '范围扩大' : '范围收窄';
  return { initialProtocolLabel, finalProtocolLabel, permissionChange };
}

/** Only current, completed surveys have a v2 archive. Legacy sessions use original labels. */
export function buildArchiveProfile(session: GameSession): ArchiveProfile {
  if (session.schemaVersion !== 2 || session.status !== 'completed') {
    throw new Error('只有新版已完成任务可生成科研风格结果。');
  }
  const direction = Object.values(DIRECTIONS).find((item) => item.optionId === session.answers.Q01?.optionIds[0]) ??
    (session.branch.directionId ? DIRECTIONS[session.branch.directionId] : null);
  const trustPoints = confidencePoints(session);
  return {
    sessionId: session.id,
    participantId: session.participantId,
    completedAt: session.completedAt ?? '',
    answeredCount: completedQuestions(session.answers),
    totalQuestions: TOTAL_QUESTIONS,
    direction,
    researchTopic: RESEARCH_TOPIC,
    scientistMatch: buildScientistMatch(session.answers),
    ...comparePermissions(session),
    trustPoints,
    trustTrend: describeConfidence(trustPoints),
  };
}

/** Deliberate allow-list shared by clipboard and native share; optional text and contact stay out. */
export function buildArchiveSummaryText(profile: ArchiveProfile): string {
  const match = profile.scientistMatch;
  return [
    '《CELL-01 科研风格结果》',
    `科研风格　${match.name}｜${match.title}｜${match.styleTag}`,
    `研究方向　${profile.direction?.title ?? UNRECORDED}`,
    `共同课题　${profile.researchTopic}`,
    `再次授权　${profile.initialProtocolLabel} → ${profile.finalProtocolLabel}（${profile.permissionChange}）`,
    `三次信心判断　${profile.trustPoints.map((p) => p.trustLabel).join(' → ')}`,
    profile.trustTrend,
    '说明　结果仅为趣味性反馈，不属于科学人格测评。',
  ].join('\n');
}
