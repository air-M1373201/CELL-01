import { DIRECTIONS } from '../data/directions';
import { PROTOCOL_OPTIONS, UPGRADE_AREAS } from '../data/questions';
import type { BranchState, GameSession, ProtocolOptionId, StoryContext } from './types';

export function resolveDirection(session: GameSession) {
  const id = session.branch.directionId;
  return session.schemaVersion === 2 && id ? DIRECTIONS[id] ?? null : null;
}

export function getStoryContext(session: GameSession): StoryContext {
  return {
    session, branch: session.branch, answers: session.answers,
    direction: resolveDirection(session), initialProtocol: session.branch.initialProtocol ?? null,
  };
}

export function describeBranch(branch: BranchState): string {
  return [
    branch.directionId && DIRECTIONS[branch.directionId]?.title,
    branch.initialProtocol && '本次' + PROTOCOL_OPTIONS[branch.initialProtocol].label,
    branch.reauthChoice && '下次' + PROTOCOL_OPTIONS[branch.reauthChoice].label,
  ].filter(Boolean).join(' / ');
}

export const EXECUTION_NOTES: Record<ProtocolOptionId, string> = {
  A: '本步已由你确认。后续各步由研究人员逐项确认。',
  B: '研究人员已给出计划，CELL-01 按计划执行。',
  C: 'CELL-01 已制定计划，中途变更需要人工确认。',
  D: 'CELL-01 在获准范围内安排研究，过程全程记录。',
};

export const REAUTH_NOTES: Record<ProtocolOptionId, string> = {
  A: '下一次，每一步我都会先请你确认。',
  B: '下一次，你们定好计划，我按计划完成各个步骤。',
  C: '下一次，我来制定并执行计划。要中途调整，我会先征求确认。',
  D: '下一次，我会在你划定的范围内安排研究，超出范围再向你确认。',
};

const UPGRADE_PAIR_LINES: Record<string, string> = {
  'efficiency+reliability': '我会尽量加快研究进度，同时注意预测结果的可靠性。',
  'efficiency+discovery': '我会把研究进度加快一些，也多留意那些值得继续追查的现象。',
  'efficiency+transparency': '我会尽量把分析做得快一些，也会把每一步的判断依据讲清楚。',
  'efficiency+improvement': '我会试着让研究进度更快一些，也会根据新的结果不断调整。',
  'reliability+discovery': '我会尽量让预测更稳一些，也多留意那些容易被忽略的现象。',
  'reliability+transparency': '我会尽量让预测结果稳定、准确，也会把判断的依据和过程讲清楚。',
  'reliability+improvement': '我会尽量让预测更稳定，也会根据新出现的证据及时修正。',
  'discovery+transparency': '我会多留意新的现象，也会把发现它们的依据讲清楚。',
  'discovery+improvement': '我会尝试新的研究思路，并根据反馈不断调整。',
  'transparency+improvement': '我会尽量把判断的依据和过程讲清楚，也会对照反馈不断改进。',
};
const UPGRADE_BALANCED_LINE = '好，那我就朝着更全面的科研助手发展。';
const UPGRADE_BROAD_LINE = '好，我会把这些方向放在一起考虑，让接下来的研究更均衡一些。';
const UPGRADE_DEFAULT_LINE = '好，我会按这份升级计划准备接下来的研究。';

export function getUpgradeFeedbackLine(allocation: unknown): string {
  if (!allocation || typeof allocation !== 'object') return UPGRADE_DEFAULT_LINE;
  const raw = allocation as Record<string, unknown>;
  const points = UPGRADE_AREAS.map((area) => {
    const value = raw[area.id];
    return typeof value === 'number' && Number.isFinite(value) ? value : 0;
  });
  const max = Math.max(...points);
  if (max <= 0) return UPGRADE_DEFAULT_LINE;
  const min = Math.min(...points);
  if (max - min <= 1 && points.filter((value) => value > 0).length >= 4) return UPGRADE_BALANCED_LINE;
  const top = UPGRADE_AREAS.filter((_, index) => points[index] === max);
  if (top.length === 1) return top[0].reply;
  if (top.length === 2) {
    return UPGRADE_PAIR_LINES[top.map((area) => area.id).join('+')] ?? UPGRADE_BROAD_LINE;
  }
  return UPGRADE_BROAD_LINE;
}
