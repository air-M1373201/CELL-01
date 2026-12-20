import {
  PROTOCOL_OPTIONS,
  QUESTIONS,
  REPORT_INFO_ITEMS,
  TRUST_STAGES,
  getOptionLabel,
  getShortOptionLabel,
  getTrustOption,
} from '../data/questions';
import {
  COLLAB_META,
  getInitialPermissions,
  getReauthOption,
  getUpgradeSummary,
  permissionSummary,
  permissionsEqual,
  resolveDirection,
} from './branching';
import { TOTAL_QUESTIONS } from '../data/chapters';
import type {
  ArchivePoint,
  ArchiveProfile,
  BranchState,
  GameSession,
  PermissionSet,
  TrustOptionId,
} from './types';

export function buildFinalPermissions(branch: BranchState): PermissionSet | null {
  if (branch.finalPermissions) return branch.finalPermissions;
  if (branch.initialPermissions) return branch.initialPermissions;
  if (branch.initialProtocol) return getInitialPermissions(branch.initialProtocol);
  return null;
}

function q06SelectedIds(session: GameSession): string[] {
  const ans = session.answers.Q06;
  const fromData = ans?.answerData.selected;
  if (Array.isArray(fromData)) {
    return fromData.filter((v): v is string => typeof v === 'string');
  }
  return ans?.optionIds ?? [];
}

function q06PresentationIds(session: GameSession): string[] {
  const ans = session.answers.Q06;
  const order = ans?.answerData.presentationOrder;
  if (Array.isArray(order) && order.length > 0) {
    return order.filter((v): v is string => typeof v === 'string');
  }
  return REPORT_INFO_ITEMS.map((item) => item.id);
}

export function buildArchiveProfile(session: GameSession): ArchiveProfile {
  const direction = resolveDirection(session);
  const hasProtocol = Boolean(session.branch.initialProtocol || session.branch.initialPermissions);
  const initialProtocol = session.branch.initialProtocol ?? 'A';
  const initial: PermissionSet = session.branch.initialPermissions ?? getInitialPermissions(initialProtocol);
  const finalPermissions = buildFinalPermissions(session.branch);
  const protocolMeta = PROTOCOL_OPTIONS[initialProtocol];

  const upgrade = getUpgradeSummary(session.answers.Q02?.answerData.allocation as Record<string, number> | undefined);
  const upgradeAllocation = upgrade.allocationList.map(({ id, label, points }) => ({ id, label, points }));

  const selectedIds = q06SelectedIds(session);
  const inspectedOrder = selectedIds.map((id) => ({
    id,
    label: getShortOptionLabel('Q06', id),
  }));
  const reportFocus = selectedIds
    .map((id) => REPORT_INFO_ITEMS.find((item) => item.id === id))
    .filter((item): item is (typeof REPORT_INFO_ITEMS)[number] => Boolean(item))
    .map((item) => ({ id: item.id, code: item.code, shortTitle: item.shortTitle, question: item.question }));
  const reportPresentationOrder = session.answers.Q06
    ? q06PresentationIds(session).map((id) => REPORT_INFO_ITEMS.find((item) => item.id === id)?.shortTitle ?? id)
    : [];

  const safeguardLabels = (session.answers.Q16?.optionIds ?? []).map((id) => getOptionLabel('Q16', id));

  const trustPoints = TRUST_STAGES.map((stage) => {
    const ans = session.answers[stage.questionId];
    const optionId = (ans?.optionIds[0] as TrustOptionId | undefined) ?? null;
    const opt = getTrustOption(optionId);
    return {
      stageKey: stage.key,
      label: stage.label,
      shortLabel: stage.shortLabel,
      optionId,
      score: opt?.score ?? null,
      trustLabel: opt?.label ?? '未记录',
    };
  });
  const scoredTrust = trustPoints.map((p) => p.score).filter((v): v is number => v !== null);
  const trustChanged = scoredTrust.length >= 2 && scoredTrust.some((v) => v !== scoredTrust[0]);

  const q13Order = session.answers.Q13?.optionIds ?? [];
  const q13First = ((session.answers.Q13?.answerData.firstFocus as string | undefined) ?? q13Order[0]) || '';
  const q05 = session.answers.Q05?.optionIds[0];
  const q07 = session.answers.Q07?.optionIds[0];
  const q15 = session.answers.Q15?.optionIds[0];
  const q17 = session.answers.Q17;

  const directionChoiceLabel = session.branch.directionAssignedBySystem
    ? `暂无明确偏好，由系统随机分配 → ${direction?.title ?? ''}`
    : `直接选择 → ${direction?.title ?? ''}`;

  const initialProtocolLabel = hasProtocol ? protocolMeta.label : '未签署';
  const finalPermissionSummary = permissionSummary(finalPermissions);
  const permissionChanged = Boolean(initial && finalPermissions && !permissionsEqual(initial, finalPermissions));
  const reauthChoiceLabel = getReauthOption(q15)?.shortLabel ?? '未记录';
  const collaborationModeLabel = session.branch.collaborationMode
    ? COLLAB_META[session.branch.collaborationMode].label
    : '未记录';
  const firstInvestigationFocus = q13First ? getShortOptionLabel('Q13', q13First) : '未记录';
  const incidentChoiceLabel = q05 ? getShortOptionLabel('Q05', q05) : '未记录';
  const publishChoiceLabel = q07 ? getShortOptionLabel('Q07', q07) : '未记录';

  const expectationPoints: ArchivePoint[] = [
    {
      key: 'direction',
      label: '期待的研究方向',
      value: direction ? `${direction.title} · ${direction.programName}` : '未记录',
    },
    {
      key: 'upgrade',
      label: '最希望优先升级的功能',
      value: upgrade.topLabels.length > 0 ? upgrade.topLabels.join('、') : '未记录',
    },
    { key: 'collaboration', label: '期待的协作方式', value: collaborationModeLabel },
  ];

  const permissionPoints: ArchivePoint[] = [
    { key: 'initial', label: '初始协作协议', value: initialProtocolLabel },
    { key: 'final', label: '最终权限设置', value: finalPermissionSummary },
    { key: 'reauth', label: '经历预测偏差后的授权调整', value: reauthChoiceLabel },
  ];

  const concernPoints: ArchivePoint[] = [
    { key: 'incident', label: '面对意外结果时', value: incidentChoiceLabel },
    { key: 'publish', label: '对未验证报告公开方式的态度', value: publishChoiceLabel },
    { key: 'investigation', label: '最想先了解的问题', value: firstInvestigationFocus },
  ];

  const closingParts: string[] = [];
  closingParts.push(`探索员 ${session.participantId}，我们共同完成了《${direction?.programName ?? '虚拟细胞研究'}》。`);
  if (hasProtocol) {
    closingParts.push(`你最初选择了「${initialProtocolLabel}」，最终权限设定为「${finalPermissionSummary}」。`);
  }
  if (safeguardLabels.length > 0) {
    closingParts.push(`你把「${safeguardLabels[0]}」列为未来系统建设中最优先完善的保障机制。`);
  }
  if (q17 && !q17.skipped && q17.answerText.trim()) {
    closingParts.push('你留给未来 CELL-01 的信，已经封存。');
  }
  closingParts.push('谢谢你的参与。你的每一次选择都会作为本次虚构科研模拟的匿名记录，成为未来系统设计的参考。');

  const answeredCount = QUESTIONS.filter((q) => Boolean(session.answers[q.id])).length;

  return {
    participantId: session.participantId,
    sessionId: session.id,
    completedAt: session.completedAt ?? session.updatedAt,
    direction,
    directionAssignedBySystem: Boolean(session.branch.directionAssignedBySystem),
    directionChoiceLabel,
    collaborationModeLabel,
    initialProtocolLabel,
    finalPermissions,
    finalPermissionSummary,
    permissionChanged,
    reauthChoiceLabel,
    upgradeAllocation,
    topUpgradeLabels: upgrade.topLabels,
    inspectedOrder,
    reportFocus,
    reportPresentationOrder,
    safeguardLabels,
    trustPoints,
    trustChanged,
    firstInvestigationFocus,
    investigationOrder: q13Order.map((id) => getOptionLabel('Q13', id)),
    incidentChoiceLabel,
    publishChoiceLabel,
    expectationPoints,
    permissionPoints,
    concernPoints,
    letterText: q17 && !q17.skipped ? q17.answerText : '',
    letterSkipped: !q17 || q17.skipped,
    closingMessage: closingParts.join(''),
    completionStatus: 'completed',
    answeredCount,
    totalQuestions: TOTAL_QUESTIONS,
  };
}
