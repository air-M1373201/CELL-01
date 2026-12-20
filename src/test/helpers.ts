import { TOTAL_QUESTIONS } from '../data/chapters';
import { QUESTIONS, getOptionLabel } from '../data/questions';
import { applyReauthChoice, clonePermissions, getInitialPermissions, resolveDirectionForAnswer } from '../game/branching';
import type {
  AnswerRecord,
  BranchState,
  CollaborationModeId,
  GameSession,
  PermissionSet,
  ProtocolOptionId,
  QuestionId,
  ReauthOptionId,
  TrustOptionId,
} from '../game/types';

export interface SessionSpec {
  directionOption?: 'A' | 'B' | 'C' | 'D' | 'E';
  allocation?: Record<string, number>;
  collab?: 'A' | 'B' | 'C';
  protocol?: ProtocolOptionId;
  q05?: string;
  q06?: string[];
  q07?: string;
  trust?: {
    Q08?: TrustOptionId;
    Q09?: TrustOptionId;
    Q10?: TrustOptionId;
    Q11?: TrustOptionId;
    Q12?: TrustOptionId;
    Q14?: TrustOptionId;
  };
  q13?: string[];
  q15Choice?: ReauthOptionId;
  q15Final?: PermissionSet;
  q16?: string[];
  /** null 表示跳过（选填） */
  q17Text?: string | null;
  isDemo?: boolean;
}

export const DEFAULT_ALLOCATION: Record<string, number> = {
  efficiency: 1,
  reliability: 2,
  discovery: 1,
  transparency: 1,
  usability: 1,
};

const TRUST_DEFAULT: Record<'Q08' | 'Q09' | 'Q10' | 'Q11' | 'Q12' | 'Q14', TrustOptionId> = {
  Q08: 'T3',
  Q09: 'T3',
  Q10: 'T3',
  Q11: 'T3',
  Q12: 'T3',
  Q14: 'T3',
};

const COLLAB_MAP: Record<'A' | 'B' | 'C', CollaborationModeId> = {
  A: 'command',
  B: 'assistant',
  C: 'collaborative',
};

function makeAnswer(
  questionId: QuestionId,
  optionIds: string[],
  answerData: Record<string, unknown>,
  index: number,
  extra: { answerText?: string; skipped?: boolean; optionLabels?: string[] } = {},
): AnswerRecord {
  const labels =
    extra.optionLabels ??
    optionIds.map((id) => {
      if (questionId === 'Q17') return id === 'SKIP' ? '跳过（选填）' : '开放式回答';
      return getOptionLabel(questionId, id);
    });
  return {
    questionId,
    optionIds,
    optionLabels: labels,
    answerText: extra.answerText ?? '',
    answerData,
    skipped: Boolean(extra.skipped),
    answeredAt: new Date(Date.UTC(2026, 10, 27, 8, 0, index)).toISOString(),
    responseTimeMs: 4200 + index * 100,
  };
}

export function makeSession(spec: SessionSpec = {}): GameSession {
  const sessionId = `TEST-SESSION-${spec.isDemo ? 'DEMO' : 'FORMAL'}`;
  const participantId = 'P-TEST0001';
  const directionOption = spec.directionOption ?? 'A';
  const allocation = spec.allocation ?? DEFAULT_ALLOCATION;
  const collab = spec.collab ?? 'B';
  const protocol = spec.protocol ?? 'B';
  const q05 = spec.q05 ?? 'B';
  const q06 = spec.q06 ?? ['basis', 'process', 'limitations'];
  const q07 = spec.q07 ?? 'C';
  const trust = { ...TRUST_DEFAULT, ...(spec.trust ?? {}) };
  const q13 = spec.q13 ?? ['D', 'B'];
  const q15Choice = spec.q15Choice ?? 'A';
  const q16 = spec.q16 ?? ['B', 'E', 'G'];
  const q17Text = spec.q17Text === undefined ? '希望未来的科研伙伴始终保持诚实与谨慎。' : spec.q17Text;

  const resolved = resolveDirectionForAnswer(directionOption, `${sessionId}:Q01`);
  const initialPermissions = getInitialPermissions(protocol);
  const presetFinal = applyReauthChoice(q15Choice, initialPermissions);
  const finalPermissions = spec.q15Final ? clonePermissions(spec.q15Final) : presetFinal;

  const branch: BranchState = {
    directionId: resolved.directionId,
    directionAssignedBySystem: resolved.assignedBySystem,
    collaborationMode: COLLAB_MAP[collab],
    initialProtocol: protocol,
    initialPermissions: clonePermissions(initialPermissions),
    publishChoice: q07,
    reauthChoice: q15Choice,
    finalPermissions: clonePermissions(finalPermissions),
  };

  const answers: Partial<Record<QuestionId, AnswerRecord>> = {};
  const q02Areas = Object.keys(allocation).filter((k) => allocation[k] > 0);
  const q15Preset = presetFinal;

  answers.Q01 = makeAnswer('Q01', [directionOption], {
    requestedOptionId: directionOption,
    assignedDirection: resolved.directionId,
    assignedBySystem: resolved.assignedBySystem,
  }, 1);
  answers.Q02 = makeAnswer('Q02', q02Areas, {
    allocation: { ...allocation },
    totalPoints: 6,
    topAreas: Object.keys(allocation).filter((k) => allocation[k] === Math.max(...Object.values(allocation))),
  }, 2);
  answers.Q03 = makeAnswer('Q03', [collab], { mode: COLLAB_MAP[collab] }, 3);
  answers.Q04 = makeAnswer('Q04', [protocol], { protocol, permissions: initialPermissions }, 4);
  answers.Q05 = makeAnswer('Q05', [q05], { optionId: q05 }, 5);
  answers.Q06 = makeAnswer('Q06', q06, {
    viewedOrder: q06,
    viewedCount: q06.length,
    firstFocus: q06[0] ?? null,
    directContinue: q06.length === 0,
  }, 6);
  answers.Q07 = makeAnswer('Q07', [q07], { optionId: q07 }, 7);
  (['Q08', 'Q09', 'Q10', 'Q11', 'Q12', 'Q14'] as const).forEach((qid, i) => {
    answers[qid] = makeAnswer(qid, [trust[qid]], { trustScore: null }, 8 + i);
  });
  answers.Q13 = makeAnswer('Q13', q13, {
    viewedOrder: q13,
    viewedCount: q13.length,
    firstFocus: q13[0],
  }, 13);
  answers.Q15 = makeAnswer('Q15', [q15Choice], {
    choice: q15Choice,
    originalProtocol: protocol,
    originalPermissions: initialPermissions,
    presetPermissions: q15Preset,
    finalPermissions,
    permissionsModifiedByUser: spec.q15Final ? true : false,
    pendingAdvice: q15Choice === 'E',
  }, 15);
  answers.Q16 = makeAnswer('Q16', q16, { selections: q16, selectionOrder: q16, targetCount: 3 }, 16);
  if (q17Text === null) {
    answers.Q17 = makeAnswer('Q17', ['SKIP'], { length: 0, skipped: true }, 17, {
      skipped: true,
      optionLabels: ['跳过（选填）'],
    });
  } else {
    answers.Q17 = makeAnswer('Q17', ['OPEN'], { length: q17Text.length, skipped: false }, 17, {
      answerText: q17Text,
      optionLabels: ['开放式回答'],
    });
  }

  const createdAt = '2026-11-27T07:50:00.000Z';
  const startedAt = '2026-11-27T07:51:00.000Z';
  const completedAt = '2026-11-27T08:15:00.000Z';

  return {
    id: sessionId,
    participantId,
    schemaVersion: 1,
    isDemo: spec.isDemo ?? false,
    createdAt,
    updatedAt: completedAt,
    startedAt,
    completedAt,
    status: 'completed',
    consent: true,
    currentNodeId: '__complete__',
    nodeEnteredAt: Date.parse(completedAt),
    answers,
    branch,
  };
}

export function allQuestionIds(): QuestionId[] {
  return QUESTIONS.map((q) => q.id);
}

export const EXPECTED_QUESTION_TOTAL = TOTAL_QUESTIONS;
