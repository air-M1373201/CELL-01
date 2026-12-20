import { CHAPTER_MAP } from '../data/chapters';
import {
  PROTOCOL_OPTIONS,
  QUESTIONS,
  TRUST_STAGES,
  UPGRADE_AREAS,
  UPGRADE_TOTAL_POINTS,
  getOptionLabel,
  getQuestion,
  getTrustOption,
} from '../data/questions';
import {
  applyReauthChoice,
  clonePermissions,
  describeBranch,
  getInitialPermissions,
  getPublishFeedback,
  getQ06PresentationOrder,
  permissionsEqual,
  resolveDirectionForAnswer,
  resolveReauthPresetLabel,
} from './branching';
import type {
  AnswerRecord,
  BranchState,
  CollaborationModeId,
  GameSession,
  PermissionSet,
  ProtocolOptionId,
  QuestionId,
  ReauthOptionId,
  ResponseRecord,
  TrustOptionId,
} from './types';

export interface AnswerPayload {
  optionIds?: string[];
  answerText?: string;
  answerData?: Record<string, unknown>;
  skipped?: boolean;
}

export interface BuiltAnswer {
  answer: AnswerRecord;
  branchAfter: BranchState;
  trustScore: number | null;
}

const VALID_TRUST_IDS: TrustOptionId[] = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

function cloneBranch(branch: BranchState): BranchState {
  return {
    ...branch,
    initialPermissions: branch.initialPermissions ? clonePermissions(branch.initialPermissions) : undefined,
    finalPermissions: branch.finalPermissions ? clonePermissions(branch.finalPermissions) : undefined,
  };
}

export function sanitizePermissionSet(input: unknown): PermissionSet | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.routine !== 'boolean' || typeof raw.hypothesis !== 'boolean' || typeof raw.plan !== 'boolean') {
    return null;
  }
  return { routine: raw.routine, hypothesis: raw.hypothesis, plan: raw.plan };
}

function validUnique(order: string[], allowed: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of order) {
    if (allowed.includes(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export function createAnswerForQuestion(params: {
  sessionId: string;
  questionId: QuestionId;
  payload: AnswerPayload;
  branchBefore: BranchState;
  answeredAt: string;
  responseTimeMs: number;
}): BuiltAnswer {
  const { sessionId, questionId, payload, branchBefore, answeredAt } = params;
  const responseTimeMs = Math.max(0, Math.round(params.responseTimeMs));
  const branchAfter = cloneBranch(branchBefore);
  let optionIds: string[] = [];
  let answerText = '';
  let answerData: Record<string, unknown> = { ...(payload.answerData ?? {}) };
  let skipped = Boolean(payload.skipped);
  let trustScore: number | null = null;

  switch (questionId) {
    case 'Q01': {
      const id = payload.optionIds?.[0] ?? '';
      if (!['A', 'B', 'C', 'D', 'E'].includes(id)) throw new Error('请选择一个研究方向。');
      const resolved = resolveDirectionForAnswer(id, `${sessionId}:Q01`);
      optionIds = [id];
      branchAfter.directionId = resolved.directionId;
      branchAfter.directionAssignedBySystem = resolved.assignedBySystem;
      answerData = {
        requestedOptionId: id,
        assignedDirection: resolved.directionId,
        assignedBySystem: resolved.assignedBySystem,
      };
      break;
    }
    case 'Q02': {
      const raw = (payload.answerData?.allocation as Record<string, unknown> | undefined) ?? {};
      const allocation: Record<string, number> = {};
      let sum = 0;
      for (const area of UPGRADE_AREAS) {
        const value = Number(raw[area.id] ?? 0);
        if (!Number.isInteger(value) || value < 0 || value > UPGRADE_TOTAL_POINTS) {
          throw new Error('升级点必须是非负整数。');
        }
        allocation[area.id] = value;
        sum += value;
      }
      if (sum !== UPGRADE_TOTAL_POINTS) throw new Error(`需要分配完 ${UPGRADE_TOTAL_POINTS} 个升级点。`);
      optionIds = UPGRADE_AREAS.filter((a) => allocation[a.id] > 0).map((a) => a.id);
      const max = Math.max(...Object.values(allocation));
      answerData = {
        allocation,
        totalPoints: UPGRADE_TOTAL_POINTS,
        topAreas: UPGRADE_AREAS.filter((a) => allocation[a.id] === max).map((a) => a.id),
      };
      break;
    }
    case 'Q03': {
      const id = payload.optionIds?.[0] ?? '';
      const map: Record<string, CollaborationModeId> = { A: 'command', B: 'assistant', C: 'collaborative' };
      if (!map[id]) throw new Error('请选择一种协作模式。');
      optionIds = [id];
      branchAfter.collaborationMode = map[id];
      answerData = { mode: map[id] };
      break;
    }
    case 'Q04': {
      const id = (payload.optionIds?.[0] ?? '') as ProtocolOptionId;
      if (!['A', 'B', 'C', 'D'].includes(id)) throw new Error('请选择一种权限协议。');
      const perms = getInitialPermissions(id);
      optionIds = [id];
      branchAfter.initialProtocol = id;
      branchAfter.initialPermissions = clonePermissions(perms);
      branchAfter.finalPermissions = clonePermissions(perms);
      answerData = { protocol: id, effectiveLabel: PROTOCOL_OPTIONS[id].label, permissions: perms };
      break;
    }
    case 'Q05':
    case 'Q07': {
      const id = payload.optionIds?.[0] ?? '';
      const allowed = getQuestion(questionId).options.map((o) => o.id);
      if (!allowed.includes(id)) throw new Error('请选择处理方案。');
      optionIds = [id];
      if (questionId === 'Q07') {
        branchAfter.publishChoice = id;
        answerData = { optionId: id, statusLabel: getPublishFeedback(id).statusLabel };
      } else {
        answerData = { optionId: id };
      }
      break;
    }
    case 'Q06': {
      const allowed = getQuestion('Q06').options.map((o) => o.id);
      const raw = payload.optionIds ?? [];
      const selected = validUnique(raw, allowed);
      if (raw.length !== 2 || selected.length !== 2) {
        throw new Error('请选择你最关注的两项信息。');
      }
      optionIds = selected;
      skipped = false;
      answerData = {
        selected,
        presentationOrder: getQ06PresentationOrder(sessionId),
        submitted: true,
        submittedAt: answeredAt,
      };
      break;
    }
    case 'Q08':
    case 'Q11':
    case 'Q12':
    case 'Q14': {
      const id = payload.optionIds?.[0] ?? '';
      if (!VALID_TRUST_IDS.includes(id as TrustOptionId)) throw new Error('请选择你的信任判断。');
      const opt = getTrustOption(id)!;
      const stage = TRUST_STAGES.find((s) => s.questionId === questionId);
      optionIds = [id];
      trustScore = opt.score;
      answerData = { trustScore: opt.score, trustLabel: opt.label, stage: stage?.key ?? null };
      break;
    }
    case 'Q13': {
      const allowed = getQuestion('Q13').options.map((o) => o.id);
      const order = validUnique(payload.optionIds ?? [], allowed);
      if (order.length === 0) throw new Error('请至少查阅一份档案。');
      optionIds = order;
      skipped = false;
      answerData = { viewedOrder: order, viewedCount: order.length, firstFocus: order[0] };
      break;
    }
    case 'Q15': {
      const id = (payload.optionIds?.[0] ?? '') as ReauthOptionId;
      if (!['A', 'B', 'C', 'D', 'E'].includes(id)) throw new Error('请选择一种权限调整方案。');
      const originalProtocol = (branchBefore.initialProtocol ?? 'A') as ProtocolOptionId;
      const originalPermissions = clonePermissions(
        branchBefore.initialPermissions ?? getInitialPermissions(originalProtocol),
      );
      const presetPermissions = applyReauthChoice(id, originalPermissions);
      const submitted = sanitizePermissionSet(payload.answerData?.finalPermissions);
      const finalPermissions = submitted ?? presetPermissions;
      optionIds = [id];
      branchAfter.reauthChoice = id;
      branchAfter.finalPermissions = clonePermissions(finalPermissions);
      answerData = {
        choice: id,
        originalProtocol,
        originalPermissions,
        presetPermissions,
        presetSummary: resolveReauthPresetLabel(id, originalPermissions),
        finalPermissions,
        permissionsModifiedByUser: !permissionsEqual(presetPermissions, finalPermissions),
        pendingAdvice: id === 'E',
      };
      break;
    }
    case 'Q16': {
      const allowed = getQuestion('Q16').options.map((o) => o.id);
      const order = validUnique(payload.optionIds ?? [], allowed);
      if (order.length !== 3) throw new Error('请选择恰好三项保障机制。');
      optionIds = order;
      answerData = { selections: order, selectionOrder: order, targetCount: 3 };
      break;
    }
    case 'Q17': {
      const text = (payload.answerText ?? '').trim();
      if (skipped) {
        optionIds = ['SKIP'];
        answerText = '';
        answerData = { length: 0, skipped: true };
      } else {
        if (!text) throw new Error('请写下你的建议，或选择跳过。');
        if (text.length > 500) throw new Error('建议内容请控制在 500 字以内。');
        optionIds = ['OPEN'];
        answerText = text;
        answerData = { length: text.length, skipped: false };
      }
      break;
    }
    default:
      throw new Error(`未支持的题目类型：${questionId}`);
  }

  const optionLabels = optionIds.map((id) => {
    if (questionId === 'Q17') return id === 'SKIP' ? '跳过（选填）' : '开放式回答';
    return getOptionLabel(questionId, id);
  });

  return {
    answer: {
      questionId,
      optionIds,
      optionLabels,
      answerText,
      answerData,
      skipped: questionId === 'Q17' ? skipped : false,
      answeredAt,
      responseTimeMs,
    },
    branchAfter,
    trustScore,
  };
}

export function createResponseRecord(params: {
  session: GameSession;
  questionId: QuestionId;
  answer: AnswerRecord;
  branch: BranchState;
  totalElapsedMs: number;
}): ResponseRecord {
  const { session, questionId, answer, branch } = params;
  const question = getQuestion(questionId);
  const chapter = CHAPTER_MAP[question.chapterId];
  const dimensions = [question.dimension, ...(question.secondaryDimensions ?? [])];
  return {
    id: `${session.id}:${questionId}`,
    sessionId: session.id,
    participantId: session.participantId,
    isDemo: session.isDemo,
    chapterId: question.chapterId,
    chapterNumber: question.chapterNumber,
    chapterTitle: chapter?.title ?? '',
    questionId,
    questionNumber: question.number,
    questionTitle: question.title,
    dimension: question.dimension,
    dimensions,
    optionIds: answer.optionIds,
    optionLabels: answer.optionLabels,
    answerText: answer.answerText,
    answerData: answer.answerData,
    trustScore: typeof answer.answerData.trustScore === 'number' ? (answer.answerData.trustScore as number) : null,
    branch: describeBranch(branch),
    completed: true,
    answeredAt: answer.answeredAt,
    responseTimeMs: answer.responseTimeMs,
    totalElapsedMs: Math.max(0, Math.round(params.totalElapsedMs)),
  };
}

export function computeTotalElapsed(session: Pick<GameSession, 'startedAt' | 'createdAt'>, nowMs = Date.now()): number {
  const base = session.startedAt ? Date.parse(session.startedAt) : Date.parse(session.createdAt);
  if (!Number.isFinite(base)) return 0;
  return Math.max(0, nowMs - base);
}

export const ALL_QUESTIONS = QUESTIONS;
