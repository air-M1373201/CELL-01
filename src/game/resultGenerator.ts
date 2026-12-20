import {
  PROTOCOL_OPTIONS,
  QUESTIONS,
  TRUST_STAGES,
  getOptionLabel,
  getShortOptionLabel,
  getTrustOption,
} from '../data/questions';
import {
  COLLAB_META,
  getInitialPermissions,
  permissionCount,
  permissionSummary,
  permissionsEqual,
  resolveDirection,
  getUpgradeSummary,
} from './branching';
import { TOTAL_QUESTIONS } from '../data/chapters';
import type {
  ArchiveProfile,
  BranchState,
  GameSession,
  PermissionSet,
  QuestionId,
  ReauthOptionId,
  TrustOptionId,
} from './types';

export interface StyleTagDef {
  id: 'collaborator' | 'cautious' | 'supervisor' | 'explorer';
  label: string;
  description: string;
  icon: string;
}

export const STYLE_TAGS: Record<StyleTagDef['id'], StyleTagDef> = {
  collaborator: {
    id: 'collaborator',
    label: '积极的AI协作者',
    description: '你愿意让 CELL-01 参与研究过程，并通过查阅信息与持续互动推进协作。',
    icon: 'handshake',
  },
  cautious: {
    id: 'cautious',
    label: '谨慎的科研探索者',
    description: '你在推进研究的同时，会留意模型局限与验证状态，倾向于在确认后前行。',
    icon: 'compass',
  },
  supervisor: {
    id: 'supervisor',
    label: '理性的风险监督者',
    description: '面对预测偏差，你更关注责任、监督与权限边界，并通过调整授权表达你的判断。',
    icon: 'shield-check',
  },
  explorer: {
    id: 'explorer',
    label: '开放的未来探索者',
    description: '你对人机协作与自主探索保持开放，同时期待更清晰的解释与保障。',
    icon: 'rocket',
  },
};

function trustScoreOf(session: GameSession, qid: QuestionId): number | null {
  const opt = getTrustOption(session.answers[qid]?.optionIds[0]);
  return opt?.score ?? null;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function computeCollaborationStyle(session: GameSession): StyleTagDef {
  const answers = session.answers;
  const initial: PermissionSet =
    session.branch.initialPermissions ?? getInitialPermissions(session.branch.initialProtocol ?? 'A');
  const final: PermissionSet = session.branch.finalPermissions ?? initial;
  const initCount = permissionCount(initial);
  const finalCount = permissionCount(final);

  const q03 = answers.Q03?.optionIds[0];
  const q05 = answers.Q05?.optionIds[0];
  const q06Order = answers.Q06?.optionIds ?? [];
  const q07 = answers.Q07?.optionIds[0];
  const q13Order = answers.Q13?.optionIds ?? [];
  const q13First = (answers.Q13?.answerData.firstFocus as string | undefined) ?? q13Order[0];
  const q15 = answers.Q15?.optionIds[0] as ReauthOptionId | undefined;
  const safeguards = new Set(answers.Q16?.optionIds ?? []);

  const preTrust = (['Q08', 'Q09', 'Q10', 'Q11'] as QuestionId[])
    .map((q) => trustScoreOf(session, q))
    .filter((v): v is number => v !== null);
  const t11 = trustScoreOf(session, 'Q11');
  const t12 = trustScoreOf(session, 'Q12');
  const t14 = trustScoreOf(session, 'Q14');
  const avgPre = mean(preTrust);
  const trustDrop = t11 !== null && t12 !== null ? t11 - t12 : 0;
  const trustRecovery = t12 !== null && t14 !== null ? t14 - t12 : 0;

  const tightened = finalCount < initCount || q15 === 'B' || q15 === 'D';
  const expanded = finalCount > initCount || q15 === 'C';
  const watchFirst = ['limitations', 'validation', 'human_review'].includes(q06Order[0] ?? '') || ['A', 'C'].includes(q13First ?? '');

  const cautionScore =
    (initCount === 0 ? 2 : initCount === 1 ? 1 : 0) +
    (tightened ? 3 : 0) +
    (q05 === 'A' || q05 === 'D' ? 1 : 0) +
    (q07 === 'A' || q07 === 'B' ? 1.5 : 0) +
    (trustDrop >= 1 ? 2 : 0) +
    (watchFirst ? 1.5 : 0) +
    ['A', 'C', 'D', 'F'].filter((id) => safeguards.has(id)).length * 0.7 +
    (q15 === 'E' ? 0.5 : 0);

  const opennessScore =
    (initCount === 3 ? 3 : initCount === 2 ? 1.5 : 0) +
    (expanded ? 3 : 0) +
    (q03 === 'C' ? 2 : q03 === 'B' ? 1 : 0) +
    (q05 === 'C' ? 2 : q05 === 'B' ? 1 : 0) +
    (q07 === 'C' ? 2 : q07 === 'B' ? 0.5 : 0) +
    (finalCount === 3 ? 2 : 0) +
    (t11 !== null && t11 >= 3 ? 1 : 0) +
    (trustRecovery > 0 ? 0.5 : 0);

  const activeScore =
    (q03 === 'C' ? 2 : q03 === 'B' ? 1.5 : 0.5) +
    (q06Order.length >= 3 ? 2 : q06Order.length >= 1 ? 0.8 : 0) +
    (q13Order.length >= 3 ? 2 : q13Order.length >= 1 ? 1 : 0) +
    (answers.Q17 && !answers.Q17.skipped && answers.Q17.answerText.trim() ? 1 : 0) +
    ['B', 'E', 'G'].filter((id) => safeguards.has(id)).length * 0.7 +
    (avgPre !== null && avgPre >= 2.5 ? 1 : 0) +
    (q05 === 'B' || q05 === 'C' ? 0.8 : 0);

  if (tightened && cautionScore >= 3.2) return STYLE_TAGS.supervisor;
  if ((expanded || (initCount >= 2 && finalCount >= 2)) && opennessScore >= cautionScore && opennessScore >= activeScore * 0.9) {
    return STYLE_TAGS.explorer;
  }
  if (cautionScore >= 3.5 && cautionScore >= activeScore) return STYLE_TAGS.cautious;
  return STYLE_TAGS.collaborator;
}

function closingForTag(tagId: StyleTagDef['id']): string {
  switch (tagId) {
    case 'collaborator':
      return '谢谢你愿意与我并肩推进研究。你对协作过程的每一次投入，都会被纳入未来系统的设计参考。';
    case 'cautious':
      return '谢谢你在每一步都认真核对依据与边界。这份谨慎会成为未来系统设计的重要参考。';
    case 'supervisor':
      return '谢谢你认真守护科研的边界。你对监督、验证与权限的重视，会成为未来系统设计的重要参考。';
    case 'explorer':
      return '谢谢你愿意把目光投向更远的可能。你对未来应用的开放与期待，会成为未来系统设计的重要参考。';
    default:
      return '谢谢你的参与。你的选择会被匿名纳入调研记录，并成为未来系统设计的参考。';
  }
}

export function buildFinalPermissions(branch: BranchState): PermissionSet | null {
  if (branch.finalPermissions) return branch.finalPermissions;
  if (branch.initialPermissions) return branch.initialPermissions;
  if (branch.initialProtocol) return getInitialPermissions(branch.initialProtocol);
  return null;
}

export function buildArchiveProfile(session: GameSession): ArchiveProfile {
  const direction = resolveDirection(session);
  const initialProtocol = session.branch.initialProtocol ?? 'A';
  const initial: PermissionSet = session.branch.initialPermissions ?? getInitialPermissions(initialProtocol);
  const finalPermissions = buildFinalPermissions(session.branch);
  const protocolMeta = PROTOCOL_OPTIONS[initialProtocol];

  const upgrade = getUpgradeSummary(session.answers.Q02?.answerData.allocation as Record<string, number> | undefined);
  const upgradeAllocation = upgrade.allocationList.map(({ id, label, points }) => ({ id, label, points }));

  const inspectedOrder = (session.answers.Q06?.optionIds ?? []).map((id) => ({
    id,
    label: getOptionLabel('Q06', id),
  }));

  const safeguardLabels = (session.answers.Q16?.optionIds ?? []).map((id) => getOptionLabel('Q16', id));

  const trustPoints = TRUST_STAGES.map((stage) => {
    const ans = session.answers[stage.questionId];
    const optionId = (ans?.optionIds[0] as TrustOptionId | undefined) ?? null;
    const opt = getTrustOption(optionId);
    return {
      stageKey: stage.key,
      label: stage.label,
      optionId,
      score: opt?.score ?? null,
      trustLabel: opt?.label ?? '未记录',
    };
  });

  const q13Order = session.answers.Q13?.optionIds ?? [];
  const q13First = ((session.answers.Q13?.answerData.firstFocus as string | undefined) ?? q13Order[0]) || '';
  const q05 = session.answers.Q05?.optionIds[0];
  const q07 = session.answers.Q07?.optionIds[0];
  const q17 = session.answers.Q17;

  const styleTag = computeCollaborationStyle(session);
  const directionChoiceLabel = session.branch.directionAssignedBySystem
    ? `暂无明确偏好，由系统随机分配 → ${direction?.title ?? ''}`
    : `直接选择 → ${direction?.title ?? ''}`;

  const finalPermissionSummary = permissionSummary(finalPermissions);
  const permissionChanged = Boolean(initial && finalPermissions && !permissionsEqual(initial, finalPermissions));

  const closingParts: string[] = [];
  closingParts.push(`探索员 ${session.participantId}，我们共同完成了《${direction?.programName ?? '虚拟细胞研究'}》。`);
  closingParts.push(`你最初选择了「${protocolMeta.label}」，最终权限设定为「${finalPermissionSummary}」。`);
  if (safeguardLabels.length > 0) {
    closingParts.push(`你把「${safeguardLabels[0]}」列为未来系统建设中最优先完善的保障机制。`);
  }
  if (q17 && !q17.skipped && q17.answerText.trim()) {
    closingParts.push('你留给未来 CELL-01 的信，已经封存。');
  }
  closingParts.push(closingForTag(styleTag.id));

  const answeredCount = QUESTIONS.filter((q) => Boolean(session.answers[q.id])).length;

  return {
    participantId: session.participantId,
    sessionId: session.id,
    completedAt: session.completedAt ?? session.updatedAt,
    direction,
    directionAssignedBySystem: Boolean(session.branch.directionAssignedBySystem),
    directionChoiceLabel,
    collaborationModeLabel: session.branch.collaborationMode
      ? COLLAB_META[session.branch.collaborationMode].label
      : '未记录',
    initialProtocolLabel: protocolMeta.label,
    finalPermissions,
    finalPermissionSummary,
    permissionChanged,
    upgradeAllocation,
    topUpgradeLabels: upgrade.topLabels,
    inspectedOrder,
    safeguardLabels,
    trustPoints,
    firstInvestigationFocus: q13First ? getShortOptionLabel('Q13', q13First) : '未记录',
    investigationOrder: q13Order.map((id) => getOptionLabel('Q13', id)),
    incidentChoiceLabel: q05 ? getShortOptionLabel('Q05', q05) : '未记录',
    publishChoiceLabel: q07 ? getShortOptionLabel('Q07', q07) : '未记录',
    letterText: q17 && !q17.skipped ? q17.answerText : '',
    letterSkipped: !q17 || q17.skipped,
    styleTag,
    closingMessage: closingParts.join(''),
    completionStatus: 'completed',
    answeredCount,
    totalQuestions: TOTAL_QUESTIONS,
  };
}
