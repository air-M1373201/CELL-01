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

export function getUpgradeFeedbackLine(allocation: unknown): string {
  if (!allocation || typeof allocation !== 'object') return '升级计划已记录。';
  const points = allocation as Record<string, number>;
  const max = Math.max(...UPGRADE_AREAS.map((a) => points[a.id] ?? 0));
  if (!Number.isFinite(max) || max <= 0) return '升级计划已记录。';
  const top = UPGRADE_AREAS.filter((a) => points[a.id] === max);
  if (top.length === 1) return top[0].reply;
  return '你把' + top.map((a) => a.title).join('、') + '放在了同样重要的位置。';
}
