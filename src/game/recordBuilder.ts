import { CHAPTER_MAP } from '../data/chapters';
import { DIRECTION_OPTION_MAP } from '../data/directions';
import {
  REPORT_INFO_ITEMS, UPGRADE_AREAS, UPGRADE_TOTAL_POINTS, TRUST_STAGES,
  getOptionLabel, getQuestion, getTrustOption, SAFEGUARD_TARGET_COUNT,
} from '../data/questions';
import { describeBranch } from './branching';
import type {
  AnswerRecord, BranchState, GameSession, ProtocolOptionId, QuestionId, ResponseRecord,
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


function shuffle(ids: string[], random: () => number): string[] {
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

// Only generate orders at session creation. Rendering and restoring are deterministic.
export function createOptionOrders(random = Math.random): NonNullable<GameSession['optionOrders']> {
  const ids = (id: QuestionId) => getQuestion(id).options.map((o) => o.id);
  return {
    Q02: shuffle(ids('Q02'), random),
    Q04: [...shuffle(ids('Q04').filter((id) => id !== 'G'), random), 'G'],
    Q08: shuffle(ids('Q08'), random),
  };
}

export function createAnswerForQuestion(params: {
  sessionId: string;
  questionId: QuestionId;
  payload: AnswerPayload;
  branchBefore: BranchState;
  answeredAt: string;
  responseTimeMs: number;
  presentationOrder?: string[];
}): BuiltAnswer {
  const { questionId, payload, branchBefore, answeredAt, presentationOrder } = params;
  const question = getQuestion(questionId);
  const responseTimeMs = Math.max(0, Math.round(params.responseTimeMs));
  const branchAfter = { ...branchBefore };
  let optionIds = [...(payload.optionIds ?? [])];
  const skipped = questionId === 'Q09' && !!payload.skipped;
  let answerText = '';
  let answerData: Record<string, unknown> = {};
  let trustScore: number | null = null;
  const allowed = question.options.map((o) => o.id);
  if (question.kind === 'single' || question.kind === 'trust' || question.kind === 'multi') {
    if (!optionIds.length || optionIds.some((id) => !allowed.includes(id)) ||
        new Set(optionIds).size !== optionIds.length ||
        (question.kind !== 'multi' && optionIds.length !== 1)) {
      throw new Error('请选择有效的选项。');
    }
  }
  const id = optionIds[0];

  switch (questionId) {
    case 'Q01':
      branchAfter.directionId = DIRECTION_OPTION_MAP[id];
      answerData = { assignedDirection: branchAfter.directionId };
      break;
    case 'Q02': {
      const raw = payload.answerData?.allocation;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) ||
          Object.keys(raw).some((key) => !allowed.includes(key))) throw new Error('升级项目无效。');
      const allocation: Record<string, number> = {};
      for (const area of UPGRADE_AREAS) {
        const value = (raw as Record<string, unknown>)[area.id] ?? 0;
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > UPGRADE_TOTAL_POINTS)
          throw new Error('升级点必须是非负整数。');
        allocation[area.id] = value;
      }
      const totalPoints = Object.values(allocation).reduce((sum, n) => sum + n, 0);
      if (totalPoints !== UPGRADE_TOTAL_POINTS) throw new Error('请用完 4 个升级点。');
      const max = Math.max(...Object.values(allocation));
      optionIds = allowed.filter((key) => allocation[key] > 0);
      answerData = { allocation, totalPoints, topAreas: optionIds.filter((key) => allocation[key] === max) };
      break;
    }
    case 'Q03-1':
      branchAfter.idealProtocol = id as ProtocolOptionId;
      break;
    case 'Q03-2':
      branchAfter.initialProtocol = id as ProtocolOptionId;
      break;
    case 'Q04':
      if (optionIds.length > 2 || (optionIds.includes('G') && optionIds.length !== 1))
        throw new Error('最多选择两项，暂无特别顾虑需单选。');
      break;
    case 'Q05':
      answerData = { presentationOrder: [id, ...REPORT_INFO_ITEMS.map((item) => item.id).filter((key) => key !== id)] };
      break;
    case 'Q06-1':
    case 'Q06-2':
    case 'Q06-3': {
      const opt = getTrustOption(id)!;
      trustScore = opt.score;
      answerData = { trustScore, trustLabel: opt.label, stage: TRUST_STAGES.find((s) => s.questionId === questionId)!.key };
      break;
    }
    case 'Q07':
      branchAfter.reauthChoice = id as ProtocolOptionId;
      answerData = { originalProtocol: branchBefore.initialProtocol, choice: id };
      break;
    case 'Q08':
      if (optionIds.length !== SAFEGUARD_TARGET_COUNT) throw new Error('请恰好选择两项建议。');
      break;
    case 'Q09':
      answerText = skipped ? '' : (payload.answerText ?? '').trim();
      if (!skipped && (!answerText || answerText.length > 500)) throw new Error('请写下 1 至 500 字的留言，或选择跳过。');
      optionIds = [skipped ? 'SKIP' : 'OPEN'];
      answerData = { skipped, length: answerText.length };
      break;
  }
  if (presentationOrder && ['Q02', 'Q04', 'Q08'].includes(questionId)) {
    if (presentationOrder.length !== allowed.length || !allowed.every((id) => presentationOrder.includes(id)) ||
        (questionId === 'Q04' && presentationOrder.at(-1) !== 'G')) throw new Error('选项顺序异常。');
    answerData.presentationOrder = [...presentationOrder];
  }
  const optionLabels = questionId === 'Q09'
    ? [skipped ? '跳过（选填）' : '开放式回答']
    : optionIds.map((key) => getOptionLabel(questionId, key));
  return {
    answer: { questionId, optionIds, optionLabels, answerText, answerData, skipped, answeredAt, responseTimeMs },
    branchAfter, trustScore,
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
    schemaVersion: session.schemaVersion,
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
