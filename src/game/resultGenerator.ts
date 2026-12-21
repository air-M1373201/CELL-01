import { completedQuestions } from '../data/story';
import { TOTAL_QUESTIONS } from '../data/chapters';
import { DIRECTIONS, RESEARCH_TOPIC } from '../data/directions';
import {
  AUTHORIZATION_OPTIONS, TRUST_STAGES, UPGRADE_AREAS, UPGRADE_TOTAL_POINTS,
  getQuestion, getTrustOption,
} from '../data/questions';
import type { ArchiveProfile, GameSession, QuestionId } from './types';

const UNRECORDED = '未记录';
const LEVELS = AUTHORIZATION_OPTIONS.map(({ id }) => id);
const PERMISSION_SHORT = ['每步先确认', '按计划执行', '可以制定计划', '可在范围内调整计划'];
const PERMISSION_ACTIONS = [
  '每一步都由人来确认',
  '由我按人类制定的计划执行',
  '由我制定并执行计划，调整前先征求确认',
  '由我在授权范围内制定、执行和调整计划',
];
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
  const permissionReview = !complete
    ? '两次授权记录不全，无法比较。'
    : final === initial
      ? `两次，你都选择${PERMISSION_ACTIONS[initial]}。`
      : `第一次，你选择${PERMISSION_ACTIONS[initial]}。第二次，你选择${PERMISSION_ACTIONS[final]}。`;
  const permissionComparison = !complete
    ? permissionReview
    : final === initial ? `两次均为${initialProtocolLabel}` : `${PERMISSION_SHORT[initial]} → ${PERMISSION_SHORT[final]}`;
  return { initialProtocolLabel, finalProtocolLabel, permissionChange, permissionComparison, permissionReview };
}

/** Only current, completed surveys have a v2 archive. Legacy sessions use original labels. */
export function buildArchiveProfile(session: GameSession): ArchiveProfile {
  if (session.schemaVersion !== 2 || session.status !== 'completed') {
    throw new Error('只有新版已完成任务可生成协作档案。');
  }
  const direction = Object.values(DIRECTIONS).find((item) => item.optionId === session.answers.Q01?.optionIds[0]) ??
    (session.branch.directionId ? DIRECTIONS[session.branch.directionId] : null);
  const allocation = session.answers.Q02?.answerData.allocation as Record<string, number> | undefined;
  const upgradeAllocation = UPGRADE_AREAS.map((area) => ({
    id: area.id,
    label: area.title,
    points: allocation?.[area.id] ?? 0,
  }));
  const max = Math.max(...upgradeAllocation.map((item) => item.points));
  const topUpgradeLabels = upgradeAllocation.filter((item) => max > 0 && item.points === max).map((item) => item.label);
  const upgrades = topUpgradeLabels.length === 0
    ? '未记录升级点。'
    : topUpgradeLabels.length === 1
      ? `你用${max === UPGRADE_TOTAL_POINTS / 2 ? '一半' : ` ${max} 个`}升级点提升${topUpgradeLabels[0]}。`
      : `你给${topUpgradeLabels.join('、')}各分了 ${max} 点，并列最高。`;
  const { permissionReview, ...permissions } = comparePermissions(session);
  const trustPoints = confidencePoints(session);
  return {
    sessionId: session.id,
    participantId: session.participantId,
    completedAt: session.completedAt ?? '',
    answeredCount: completedQuestions(session.answers),
    totalQuestions: TOTAL_QUESTIONS,
    direction,
    researchTopic: RESEARCH_TOPIC,
    upgradeAllocation,
    topUpgradeLabels,
    idealCapabilityLabel: optionTitles(session, 'Q03-1')[0] ?? UNRECORDED,
    ...permissions,
    concernLabels: optionTitles(session, 'Q04'),
    reportQuestion: optionTitles(session, 'Q05')[0] ?? UNRECORDED,
    safeguardLabels: optionTitles(session, 'Q08'),
    trustPoints,
    trustTrend: describeConfidence(trustPoints),
    review: upgrades + permissionReview,
    closingMessage: '最开始，我们只有一条意外的信号。现在，我们知道还要追问哪些条件。谢谢你，科研伙伴。下次见！',
  };
}

/** Deliberate allow-list shared by both clipboard and native share actions. */
export function buildArchiveSummaryText(profile: ArchiveProfile): string {
  return [
    '《CELL-01 人机科研协作档案》',
    `研究方向　${profile.direction?.title ?? UNRECORDED}`,
    `共同课题　${profile.researchTopic}`,
    `能力期待　${profile.upgradeAllocation.map((area) => `${area.label} ${area.points} 点`).join('、')}`,
    `理想能力　${profile.idealCapabilityLabel}`,
    `两份协议　${profile.initialProtocolLabel} → ${profile.finalProtocolLabel}（${profile.permissionChange}）`,
    `关注的问题　${profile.concernLabels.join('、') || UNRECORDED}`,
    `优先了解　${profile.reportQuestion}`,
    `两条建议　${profile.safeguardLabels.join('、') || UNRECORDED}`,
    `三次信心判断　${profile.trustPoints.map((p) => p.trustLabel).join(' → ')}`,
    profile.trustTrend,
    '仅回顾本次虚构科研模拟中的选择。',
  ].join('\n');
}
