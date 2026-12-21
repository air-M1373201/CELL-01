import {
  MAIN_QUESTIONS,
  PROTOCOL_OPTIONS,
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
  permissionCount,
  permissionSummary,
  permissionsEqual,
  resolveCollaborationMode,
  resolveDirection,
} from './branching';
import { TOTAL_QUESTIONS } from '../data/chapters';
import type {
  ArchivePoint,
  ArchiveProfile,
  BranchState,
  CollaborationTag,
  CollaborationTagId,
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

type TrustPoints = ArchiveProfile['trustPoints'];

function buildTrustPoints(session: GameSession): TrustPoints {
  return TRUST_STAGES.map((stage) => {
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
}

/* ───────────────────────── 科研协作人格标签（趣味性总结，非科学人格测评） ───────────────────────── */

export const COLLABORATION_TAG_META: Record<
  CollaborationTagId,
  { label: string; tagline: string; closing: string }
> = {
  'cautious-verifier': {
    label: '谨慎求证者',
    tagline: '先看见证据，再交出权限',
    closing: '你更愿意先看见证据、再交出权限，是团队里让人放心的“先验证、再相信”型伙伴。',
  },
  'open-explorer': {
    label: '开放探索者',
    tagline: '对未知保持好奇，也愿意给新工具空间',
    closing: '你对未知保持好奇，愿意给新工具施展的空间，也期待技术能惠及更多人。',
  },
  'human-ai-collaborator': {
    label: '人机协同派',
    tagline: '分工清楚，边走边校准',
    closing: '你习惯在授权与监督之间找平衡，让人类判断与 AI 能力各司其职。',
  },
  'rational-supervisor': {
    label: '理性监督者',
    tagline: '握好缰绳，把责任说清楚',
    closing: '你看重人的监督与责任边界，相信清晰的分工比单纯的信任更可靠。',
  },
  'innovation-pioneer': {
    label: '创新先行者',
    tagline: '敢把方向盘多交给 AI 一点',
    closing: '你愿意让 AI 多走一步，用更充分的授权换取更快的探索速度。',
  },
  'steady-practitioner': {
    label: '稳健实践者',
    tagline: '稳扎稳打，把可靠性放在前面',
    closing: '你更看重可靠、实用与循序渐进，让每一步都踏实可检验。',
  },
};

/** 分数相同时的确定性优先级（固定顺序，无随机成分） */
export const COLLABORATION_TAG_PRIORITY: CollaborationTagId[] = [
  'cautious-verifier',
  'innovation-pioneer',
  'rational-supervisor',
  'open-explorer',
  'steady-practitioner',
  'human-ai-collaborator',
];

export type CollaborationTagScores = Record<CollaborationTagId, number>;

/** 根据实际作答计算六个标签的得分与最终标签（规则公开、可解释、无随机） */
export function scoreCollaborationTag(session: GameSession): {
  id: CollaborationTagId;
  scores: CollaborationTagScores;
} {
  const ans = session.answers;
  const allocation = (ans.Q02?.answerData.allocation as Record<string, number> | undefined) ?? {};
  const a = (key: string) => Number(allocation[key] ?? 0);
  const maxAlloc = Math.max(0, a('efficiency'), a('reliability'), a('discovery'), a('transparency'), a('usability'));
  const isTop = (key: string) => maxAlloc > 0 && a(key) === maxAlloc;

  const initialProtocol = session.branch.initialProtocol ?? null;
  const finalPermissions = buildFinalPermissions(session.branch);
  const pf = finalPermissions ? permissionCount(finalPermissions) : 0;
  const reauth = ans.Q15?.optionIds[0] ?? '';
  const q05 = ans.Q05?.optionIds[0] ?? '';
  const q07 = ans.Q07?.optionIds[0] ?? '';
  const q06 = q06SelectedIds(session);
  const q16 = ans.Q16?.optionIds ?? [];

  const trustPoints = buildTrustPoints(session);
  const scoredTrust = trustPoints.map((p) => p.score).filter((v): v is number => v !== null);
  const avgTrust = scoredTrust.length > 0 ? scoredTrust.reduce((s, v) => s + v, 0) / scoredTrust.length : null;
  const trustRange = scoredTrust.length >= 2 ? Math.max(...scoredTrust) - Math.min(...scoredTrust) : null;

  const scores: CollaborationTagScores = {
    'cautious-verifier': 0,
    'open-explorer': 0,
    'human-ai-collaborator': 0,
    'rational-supervisor': 0,
    'innovation-pioneer': 0,
    'steady-practitioner': 0,
  };

  // 谨慎求证者：低授权、重视验证与可靠性
  scores['cautious-verifier'] += initialProtocol === 'A' ? 2 : initialProtocol === 'B' ? 1 : 0;
  scores['cautious-verifier'] += pf === 0 ? 2 : pf === 1 ? 1 : 0;
  if (reauth === 'B' || reauth === 'D') scores['cautious-verifier'] += 2;
  if (q16.includes('A')) scores['cautious-verifier'] += 2;
  if (q16.includes('C')) scores['cautious-verifier'] += 1;
  if (isTop('reliability')) scores['cautious-verifier'] += 2;
  else if (isTop('transparency')) scores['cautious-verifier'] += 1;
  if (q06.includes('limitations') || q06.includes('validation')) scores['cautious-verifier'] += 1;
  if (q07 === 'A') scores['cautious-verifier'] += 1;
  if (q05 === 'A' || q05 === 'D') scores['cautious-verifier'] += 1;
  if (avgTrust !== null && avgTrust <= 2) scores['cautious-verifier'] += 1;

  // 开放探索者：重视科学发现、开放透明与公众可及
  scores['open-explorer'] += isTop('discovery') ? 3 : a('discovery') >= 2 ? 1 : 0;
  if (initialProtocol === 'C' || pf === 3) scores['open-explorer'] += 2;
  if (reauth === 'C' || reauth === 'A') scores['open-explorer'] += 1;
  if (q05 === 'B' || q05 === 'C') scores['open-explorer'] += 1;
  if (q07 === 'C') scores['open-explorer'] += 2;
  if (q16.includes('G')) scores['open-explorer'] += 1;
  if (q16.includes('B')) scores['open-explorer'] += 1;
  if (q06.includes('basis') || q06.includes('process')) scores['open-explorer'] += 1;
  if (avgTrust !== null && avgTrust >= 3) scores['open-explorer'] += 1;

  // 人机协同派：分级授权、保持原协议、重视易用与透明
  if (initialProtocol === 'B') scores['human-ai-collaborator'] += 3;
  if (reauth === 'A') scores['human-ai-collaborator'] += 2;
  if (isTop('usability')) scores['human-ai-collaborator'] += 2;
  else if (isTop('efficiency')) scores['human-ai-collaborator'] += 1;
  if (isTop('transparency')) scores['human-ai-collaborator'] += 1;
  if (q16.includes('B')) scores['human-ai-collaborator'] += 1;
  if (q16.includes('C')) scores['human-ai-collaborator'] += 1;
  if (q05 === 'B' || q05 === 'D') scores['human-ai-collaborator'] += 1;
  if (q07 === 'B' || q07 === 'C') scores['human-ai-collaborator'] += 1;
  if (pf >= 1 && pf <= 2) scores['human-ai-collaborator'] += 1;
  if (avgTrust !== null && avgTrust >= 2.5) scores['human-ai-collaborator'] += 1;

  // 理性监督者：强调人工监督、责任划分与错误修正
  if (q16.includes('C')) scores['rational-supervisor'] += 2;
  if (q16.includes('F')) scores['rational-supervisor'] += 2;
  if (q16.includes('D')) scores['rational-supervisor'] += 1;
  if (q16.includes('A')) scores['rational-supervisor'] += 1;
  if (q07 === 'B' || q07 === 'D') scores['rational-supervisor'] += 2;
  if (q05 === 'D') scores['rational-supervisor'] += 2;
  if (reauth === 'B' || reauth === 'D') scores['rational-supervisor'] += 2;
  if (q06.includes('process')) scores['rational-supervisor'] += 1;
  if (q06.includes('human_review')) scores['rational-supervisor'] += 1;
  if (q06.includes('limitations')) scores['rational-supervisor'] += 1;
  if (initialProtocol === 'A') scores['rational-supervisor'] += 1;

  // 创新先行者：高授权、继续探索、追求效率与发现
  if (initialProtocol === 'C') scores['innovation-pioneer'] += 3;
  if (reauth === 'C') scores['innovation-pioneer'] += 3;
  if (pf === 3) scores['innovation-pioneer'] += 2;
  if (q05 === 'C') scores['innovation-pioneer'] += 2;
  if (isTop('discovery')) scores['innovation-pioneer'] += 2;
  if (isTop('efficiency')) scores['innovation-pioneer'] += 2;
  if (q07 === 'C') scores['innovation-pioneer'] += 1;
  if (q16.includes('G')) scores['innovation-pioneer'] += 1;

  // 稳健实践者：可靠/效率/易用优先，选择稳妥的处理与展示方式
  const pragmaticTop = (isTop('reliability') || isTop('efficiency') || isTop('usability')) && !isTop('discovery') && !isTop('transparency');
  if (pragmaticTop) scores['steady-practitioner'] += 2;
  if (isTop('reliability')) scores['steady-practitioner'] += 1;
  if (initialProtocol === 'A' || initialProtocol === 'B') scores['steady-practitioner'] += 1;
  if (reauth === 'A' || reauth === 'B') scores['steady-practitioner'] += 1;
  if (q16.includes('A') || q16.includes('E') || q16.includes('D')) scores['steady-practitioner'] += 1;
  if (q05 === 'B' || q05 === 'D') scores['steady-practitioner'] += 1;
  if (q07 === 'B') scores['steady-practitioner'] += 1;
  if (trustRange !== null && trustRange <= 1) scores['steady-practitioner'] += 1;
  if (q06.includes('limitations') || q06.includes('validation')) scores['steady-practitioner'] += 1;

  let best: CollaborationTagId = COLLABORATION_TAG_PRIORITY[0];
  let bestScore = -1;
  for (const id of COLLABORATION_TAG_PRIORITY) {
    if (scores[id] > bestScore) {
      best = id;
      bestScore = scores[id];
    }
  }
  return { id: best, scores };
}

function describeTrustTrend(trustPoints: TrustPoints): string {
  if (trustPoints.every((p) => p.optionId === null)) return '你还没有留下信任判断。';
  const hasUnknown = trustPoints.some((p) => p.optionId === 'T6');
  const scored = trustPoints.filter((p) => p.score !== null);
  if (scored.length === 0) return '你在四个阶段都选择了「信息不足，无法判断」。';
  const first = scored[0];
  const last = scored[scored.length - 1];
  const sameAll = scored.every((p) => p.score === first.score);
  let trend: string;
  if (sameAll) {
    trend = `在四个阶段保持一致（${first.trustLabel}）`;
  } else if ((last.score as number) > (first.score as number)) {
    trend = `从「${first.trustLabel}」到「${last.trustLabel}」，整体趋于上升`;
  } else if ((last.score as number) < (first.score as number)) {
    trend = `从「${first.trustLabel}」到「${last.trustLabel}」，整体趋于谨慎`;
  } else {
    trend = `从「${first.trustLabel}」到「${last.trustLabel}」，有升有降`;
  }
  return `四轮信任判断${trend}${hasUnknown ? '（其中包含「信息不足，无法判断」的选择）' : ''}。`;
}

export function buildCollaborationTag(session: GameSession): CollaborationTag {
  const { id } = scoreCollaborationTag(session);
  const meta = COLLABORATION_TAG_META[id];
  const branch = session.branch;
  const allocation = (session.answers.Q02?.answerData.allocation as Record<string, number> | undefined) ?? {};
  const upgrade = getUpgradeSummary(allocation);
  const hasProtocol = Boolean(branch.initialProtocol || branch.initialPermissions);
  const initialProtocol = branch.initialProtocol ?? 'A';
  const initial: PermissionSet = branch.initialPermissions ?? getInitialPermissions(initialProtocol);
  const finalPermissions = buildFinalPermissions(branch);
  const protocolMeta = (PROTOCOL_OPTIONS as Record<string, { label: string } | undefined>)[initialProtocol];
  const initialProtocolLabel = hasProtocol ? protocolMeta?.label ?? '未签署' : '未签署';
  const finalPermissionSummary = permissionSummary(finalPermissions);
  const permissionChanged = Boolean(initial && finalPermissions && !permissionsEqual(initial, finalPermissions));
  const reauthShort = getReauthOption(session.answers.Q15?.optionIds[0])?.shortLabel;

  const parts: string[] = [];
  parts.push(
    upgrade.topLabels.length > 0
      ? `你最希望优先升级「${upgrade.topLabels.join('」「')}」`
      : '你尚未记录明确的功能升级偏好',
  );
  if (hasProtocol) {
    parts.push(`在权限上签署了「${initialProtocolLabel}」`);
  } else {
    parts.push('尚未签署协作协议');
  }
  let permissionTail = '';
  if (hasProtocol) {
    permissionTail = `，最终权限为「${finalPermissionSummary}」`;
    if (permissionChanged) permissionTail += '（与初始设置不同）';
  }
  const reauthPart = reauthShort ? `；经历预测偏差后，你选择「${reauthShort}」` : '';
  const trustPart = describeTrustTrend(buildTrustPoints(session));
  const description = `${parts.join('，')}${permissionTail}${reauthPart}。${trustPart}${meta.closing}`;

  return {
    id,
    label: meta.label,
    tagline: meta.tagline,
    description,
  };
}

/* ───────────────────────── 协作档案 ───────────────────────── */

export function buildArchiveProfile(session: GameSession): ArchiveProfile {
  const direction = resolveDirection(session);
  const hasProtocol = Boolean(session.branch.initialProtocol || session.branch.initialPermissions);
  const initialProtocol = session.branch.initialProtocol ?? 'A';
  const initial: PermissionSet = session.branch.initialPermissions ?? getInitialPermissions(initialProtocol);
  const finalPermissions = buildFinalPermissions(session.branch);
  const protocolMeta = (PROTOCOL_OPTIONS as Record<string, { label: string } | undefined>)[initialProtocol];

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

  const trustPoints = buildTrustPoints(session);
  const scoredTrust = trustPoints.map((p) => p.score).filter((v): v is number => v !== null);
  const trustChanged = scoredTrust.length >= 2 && scoredTrust.some((v) => v !== scoredTrust[0]);

  const q05 = session.answers.Q05?.optionIds[0];
  const q07 = session.answers.Q07?.optionIds[0];
  const q15 = session.answers.Q15?.optionIds[0];
  const q17 = session.answers.Q17;

  const directionChoiceLabel = session.branch.directionAssignedBySystem
    ? `由系统随机分配 → ${direction?.title ?? ''}`
    : `直接选择 → ${direction?.title ?? ''}`;

  const initialProtocolLabel = hasProtocol ? protocolMeta?.label ?? '未签署' : '未签署';
  const finalPermissionSummary = permissionSummary(finalPermissions);
  const permissionChanged = Boolean(initial && finalPermissions && !permissionsEqual(initial, finalPermissions));
  const reauthChoiceLabel = getReauthOption(q15)?.shortLabel ?? '未记录';
  const collaborationModeLabel = COLLAB_META[resolveCollaborationMode(session.branch.collaborationMode)].label;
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
    { key: 'collaboration', label: '默认协作方式', value: collaborationModeLabel },
  ];

  const permissionPoints: ArchivePoint[] = [
    { key: 'initial', label: '初始协作协议', value: initialProtocolLabel },
    { key: 'final', label: '最终权限设置', value: finalPermissionSummary },
    { key: 'reauth', label: '经历预测偏差后的授权调整', value: reauthChoiceLabel },
  ];

  const concernPoints: ArchivePoint[] = [
    { key: 'incident', label: '面对意外结果时', value: incidentChoiceLabel },
    { key: 'publish', label: '对未验证报告公开方式的态度', value: publishChoiceLabel },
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

  const answeredCount = MAIN_QUESTIONS.filter((q) => Boolean(session.answers[q.id])).length;

  return {
    participantId: session.participantId,
    sessionId: session.id,
    completedAt: session.completedAt ?? session.updatedAt,
    collaborationTag: buildCollaborationTag(session),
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
    // 信息核查环节（原 Q13）已移除，保留字段以兼容既有档案结构
    firstInvestigationFocus: '未记录',
    investigationOrder: [],
    incidentChoiceLabel,
    publishChoiceLabel,
    expectationPoints,
    permissionPoints,
    concernPoints,
    letterText: q17 && !q17.skipped ? q17.answerText : '',
    letterSkipped: Boolean(q17?.skipped),
    closingMessage: closingParts.join(''),
    completionStatus: 'completed',
    answeredCount,
    totalQuestions: TOTAL_QUESTIONS,
  };
}
