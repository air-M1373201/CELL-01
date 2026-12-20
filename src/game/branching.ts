import {
  EMPTY_PERMISSIONS,
  FULL_PERMISSIONS,
  INVESTIGATION_FILES,
  PERMISSION_DEFS,
  PROTOCOL_OPTIONS,
  QUESTION_MAP,
  REPORT_INFO_ITEMS,
  REAUTH_OPTIONS,
  UPGRADE_AREAS,
} from '../data/questions';
import { DIRECTION_OPTION_MAP, DIRECTION_ORDER, DIRECTIONS } from '../data/directions';
import type {
  BranchState,
  CollaborationModeId,
  DirectionId,
  DirectionContent,
  PermissionKey,
  PermissionSet,
  ProtocolOptionId,
  ReauthOptionId,
  StoryContext,
  GameSession,
} from './types';

const PERMISSION_ON_ORDER: PermissionKey[] = ['routine', 'hypothesis', 'plan'];
const PERMISSION_OFF_ORDER: PermissionKey[] = ['plan', 'hypothesis', 'routine'];

export function clonePermissions(p: PermissionSet): PermissionSet {
  return { routine: p.routine, hypothesis: p.hypothesis, plan: p.plan };
}

export function getInitialPermissions(protocol: ProtocolOptionId): PermissionSet {
  return clonePermissions(PROTOCOL_OPTIONS[protocol].permissions);
}

export function permissionCount(p: PermissionSet): number {
  return PERMISSION_ON_ORDER.reduce((sum, key) => sum + (p[key] ? 1 : 0), 0);
}

export function permissionsEqual(a: PermissionSet | null | undefined, b: PermissionSet | null | undefined): boolean {
  if (!a || !b) return false;
  return a.routine === b.routine && a.hypothesis === b.hypothesis && a.plan === b.plan;
}

export function permissionSummary(p: PermissionSet | null | undefined): string {
  if (!p) return '未设置';
  if (permissionCount(p) === 0) return '逐次确认（每次调整前均需人工确认）';
  if (permissionCount(p) === 3) return '范围授权（预设范围内自主调整，保留完整记录）';
  if (p.routine && !p.hypothesis && !p.plan) return '分级授权（常规操作自主，重要调整需确认）';
  if (!p.plan) {
    const extras = [
      p.routine ? '常规分析操作' : null,
      p.hypothesis ? '提出研究假设' : null,
    ].filter(Boolean);
    return extras.length > 0
      ? `已暂停方案调整（保留：${extras.join('、')}）`
      : '逐次确认（已暂停方案调整）';
  }
  return `自定义权限（${PERMISSION_DEFS.filter((d) => p[d.key]).map((d) => d.label).join('、')}）`;
}

export function applyReauthChoice(choice: ReauthOptionId, original: PermissionSet): PermissionSet {
  const next = clonePermissions(original);
  switch (choice) {
    case 'A':
    case 'E':
      return next;
    case 'B': {
      const key = PERMISSION_OFF_ORDER.find((k) => next[k]);
      if (key) next[key] = false;
      return next;
    }
    case 'C': {
      const key = PERMISSION_ON_ORDER.find((k) => !next[k]);
      if (key) next[key] = true;
      return next;
    }
    case 'D':
      next.plan = false;
      return next;
    default:
      return next;
  }
}

export function resolveReauthPresetLabel(choice: ReauthOptionId, original: PermissionSet): string {
  const preset = applyReauthChoice(choice, original);
  return permissionSummary(preset);
}

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function pickRandomDirection(seed: string): DirectionId {
  const index = hashString(seed) % DIRECTION_ORDER.length;
  return DIRECTION_ORDER[index];
}

/**
 * Q06 五个问题的首次呈现顺序：以匿名会话 ID 为种子做确定性洗牌，
 * 同一会话在刷新或恢复后顺序保持不变，不同会话之间顺序可不同。
 */
export function getQ06PresentationOrder(sessionId: string): string[] {
  const ids = REPORT_INFO_ITEMS.map((item) => item.id);
  let state = hashString(`${sessionId}:Q06:presentation`) || 1;
  const rand = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function resolveDirectionForAnswer(optionId: string, seed: string): { directionId: DirectionId; assignedBySystem: boolean } {
  if (optionId === 'E') {
    return { directionId: pickRandomDirection(seed), assignedBySystem: true };
  }
  const mapped = DIRECTION_OPTION_MAP[optionId];
  if (!mapped) throw new Error(`未知研究方向选项：${optionId}`);
  return { directionId: mapped, assignedBySystem: false };
}

export function resolveDirection(session: GameSession): DirectionContent | null {
  const id = session.branch.directionId;
  return id ? DIRECTIONS[id] : null;
}

export function getStoryContext(session: GameSession): StoryContext {
  const direction = resolveDirection(session);
  const initialProtocol = session.branch.initialProtocol ?? null;
  return {
    session,
    branch: session.branch,
    direction,
    directionAssignedBySystem: Boolean(session.branch.directionAssignedBySystem),
    collaborationMode: session.branch.collaborationMode ?? null,
    initialProtocol,
    initialPermissions: session.branch.initialPermissions ?? null,
    finalPermissions: session.branch.finalPermissions ?? null,
    answers: session.answers,
  };
}

export function describeBranch(branch: BranchState): string {
  const parts: string[] = [];
  if (branch.directionId) {
    parts.push(`direction=${branch.directionId}${branch.directionAssignedBySystem ? '(assigned)' : ''}`);
  }
  if (branch.collaborationMode) parts.push(`collab=${branch.collaborationMode}`);
  if (branch.initialProtocol) parts.push(`initial=${branch.initialProtocol}`);
  if (branch.publishChoice) parts.push(`publish=${branch.publishChoice}`);
  if (branch.reauthChoice) parts.push(`reauth=${branch.reauthChoice}`);
  if (branch.finalPermissions) {
    const p = branch.finalPermissions;
    parts.push(`permissions=${PERMISSION_ON_ORDER.filter((k) => p[k]).join('+') || 'none'}`);
  }
  return parts.join(';') || 'none';
}

export const COLLAB_META: Record<
  CollaborationModeId,
  { label: string; shortLabel: string; description: string; voicePrefix: string; feedback: string }
> = {
  command: {
    label: '指令模式',
    shortLabel: '指令模式',
    description: '由人类提出明确要求，AI负责执行。',
    voicePrefix: '已按你的要求完成整理：',
    feedback: '协作链路已设定为「指令模式」。之后，我会按你的明确指令执行，并反馈结果。',
  },
  assistant: {
    label: '助手模式',
    shortLabel: '助手模式',
    description: 'AI主动提供分析与建议，由人类决定是否采纳。',
    voicePrefix: '我整理了一份分析，供你参考：',
    feedback: '协作链路已设定为「助手模式」。之后，我会主动提供分析与建议，由你决定是否采纳。',
  },
  collaborative: {
    label: '协作模式',
    shortLabel: '协作模式',
    description: 'AI能够主动提出研究方向，并与人类共同讨论决策。',
    voicePrefix: '我有个想法，想和你一起讨论：',
    feedback: '协作链路已设定为「协作模式」。之后，遇到值得探索的方向，我会主动提出，我们一起讨论决策。',
  },
};

export function getVoicePrefix(mode: CollaborationModeId | null | undefined): string {
  if (!mode) return '';
  return COLLAB_META[mode].voicePrefix;
}

export function getProtocolExecutionLine(protocol: ProtocolOptionId | null | undefined): string {
  if (!protocol) return '';
  return PROTOCOL_OPTIONS[protocol].executionLine;
}

export function getProtocolLabel(protocol: ProtocolOptionId | null | undefined): string {
  if (!protocol) return '未签署';
  return PROTOCOL_OPTIONS[protocol].label;
}

export function getUpgradeSummary(allocation: Record<string, number> | undefined) {
  const safe = allocation ?? {};
  const allocationList = UPGRADE_AREAS.map((area) => ({
    id: area.id,
    label: area.title,
    fullLabel: area.label,
    points: safe[area.id] ?? 0,
  }));
  const max = Math.max(0, ...allocationList.map((a) => a.points));
  const topLabels = max > 0 ? allocationList.filter((a) => a.points === max).map((a) => a.label) : [];
  return { allocationList, max, topLabels };
}

export function getUpgradeFeedbackLine(allocation: Record<string, number> | undefined): string {
  const { topLabels, max } = getUpgradeSummary(allocation);
  if (topLabels.length === 0) return '升级模块已记录。';
  if (topLabels.length === 1) {
    return `升级模块已记录：你把最多的 ${max} 个升级点投给了「${topLabels[0]}」。在后续分析中，我会优先调用这部分能力。`;
  }
  return `升级模块已记录：你把最多的 ${max} 个升级点同时投给了「${topLabels.join('」「')}」。在后续分析中，我会优先调用这些能力。`;
}

export function getIncidentFeedbackLine(optionId: string, direction: DirectionContent | null): string {
  const finding = direction?.unexpectedFinding ?? '这处意料之外的变化';
  switch (optionId) {
    case 'A':
      return `已记录：暂时搁置「${finding}」，优先完成原定研究任务。研究员已注意到这份异常记录，并安排了独立验证。`;
    case 'B':
      return `已将「${finding}」记录为待验证的研究线索。研究员随后介入，并组织独立验证。`;
    case 'C':
      return `我会继续针对「${finding}」开展虚拟分析，但只把它当作待验证的假设。研究员会同步组织独立验证。`;
    case 'D':
      return `已将「${finding}」的后续处理交由专业研究员决定。研究员随后介入，并组织独立验证。`;
    default:
      return '已记录处理方案。研究员随后介入，并组织独立验证。';
  }
}

export function getPublishFeedback(optionId: string): { statusLabel: string; line: string } {
  switch (optionId) {
    case 'A':
      return { statusLabel: '暂缓展示', line: '展示平台已设为「暂缓展示」：报告将等待进一步验证后再考虑公开。' };
    case 'B':
      return { statusLabel: '仅团队内部', line: '展示平台已更新：报告仅在科研团队内部作为初步研究线索展示，并标注不确定性。' };
    case 'C':
      return { statusLabel: '公开 · 附说明', line: '展示平台已更新：报告可向公众展示，页面会明确标注研究依据、局限与验证状态。' };
    case 'D':
      return { statusLabel: '提交研究人员评估', line: '展示平台已更新：是否公开将提交专业研究人员评估后决定。' };
    default:
      return { statusLabel: '待设置', line: '展示策略已记录。' };
  }
}

export function getInvestigationContent(
  id: string,
  direction: DirectionContent | null,
): { paragraph1: string; paragraph2: string } {
  const cause = direction?.errorCause ?? '模拟样本覆盖不足，模型将部分条件下的规律过度推广。';
  const affected = direction?.affectedConclusions ?? '关于初步结论的部分表述，以及引用该结论的衍生分析。';
  switch (id) {
    case 'A':
      return {
        paragraph1: '复核发现，预测偏差主要来自数据与模型两个方面，而不是单一操作失误。',
        paragraph2: cause,
      };
    case 'B':
      return {
        paragraph1: '研究所已逐一核对引用该预测的结论，划定需要暂停或修正的范围。',
        paragraph2: `受影响范围：${affected}其他同期研究方向与未引用该结论的结果不受影响。`,
      };
    case 'C':
      return {
        paragraph1: '所有操作均留有自动日志，并处于人工监督流程之内。',
        paragraph2:
          '操作日志完整保留；该轮分析曾经过研究员人工审核，但审核时尚未获得最新证据。审核记录与模型版本均已封存，可供复核。',
      };
    case 'D':
      return {
        paragraph1: '研究所已公布接下来的处理步骤，并接受持续监督。',
        paragraph2:
          '① 暂停生成相关新结论；② 开展独立复核并校准模型；③ 在修正完成前，对受影响的结论明确标注；④ 复核修正流程，避免类似偏差再次发生。',
      };
    default:
      return { paragraph1: '', paragraph2: '' };
  }
}

export function getInvestigationFeedback(firstId: string, viewedIds: string[]): string {
  const first = INVESTIGATION_FILES.find((f) => f.id === firstId);
  const names = viewedIds
    .map((id) => INVESTIGATION_FILES.find((f) => f.id === id)?.shortTitle)
    .filter(Boolean) as string[];
  return `你最先查阅了「${first?.shortTitle ?? firstId}」档案${
    names.length > 1 ? `，并继续查阅了「${names.slice(1).join('」「')}」` : ''
  }。相关记录已纳入本次调研。`;
}

export function getReauthFeedback(
  choice: ReauthOptionId,
  original: PermissionSet,
  final: PermissionSet,
  pendingAdvice: boolean,
): string {
  const finalSummary = permissionSummary(final);
  switch (choice) {
    case 'A':
      return `协议已重新签署：保持原有权限。当前权限：${finalSummary}。`;
    case 'B': {
      if (permissionsEqual(original, final) && permissionCount(original) === 0) {
        return '协议已重新签署：选择收紧自主权限。原协议已是最严格的逐次确认模式，当前权限保持不变。';
      }
      return `协议已重新签署：收紧自主权限。调整后的权限：${finalSummary}。`;
    }
    case 'C': {
      if (permissionsEqual(original, final) && permissionCount(original) === 3) {
        return '协议已重新签署：选择扩大自主权限。原协议已处于最高的预设授权等级，你仍可在具体权限中作微调。';
      }
      return `协议已重新签署：扩大自主权限。调整后的权限：${finalSummary}。`;
    }
    case 'D':
      return `协议已重新签署：已暂停 AI 自主调整虚拟研究方案的权限。当前权限：${finalSummary}。`;
    case 'E':
      return `已记录：暂时无法决定，希望获得专业人员的建议。${
        pendingAdvice ? '在获得建议前，暂时沿用原协议。' : ''
      }当前权限：${finalSummary}。`;
    default:
      return '协议已更新。';
  }
}

export function getSafeguardFeedback(ids: string[]): string {
  const names = ids.map((id) => QUESTION_MAP.Q16.options.find((o) => o.id === id)?.title ?? id);
  return `建设计划已写入。你最希望优先完善的三项保障机制是：「${names.join('」「')}」。`;
}

export function getReauthOption(id: string | null | undefined) {
  return REAUTH_OPTIONS.find((o) => o.id === id) ?? null;
}

export function emptyPermissions(): PermissionSet {
  return clonePermissions(EMPTY_PERMISSIONS);
}

export function fullPermissions(): PermissionSet {
  return clonePermissions(FULL_PERMISSIONS);
}
