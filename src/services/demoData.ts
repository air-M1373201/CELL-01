import { MAIN_QUESTIONS, UPGRADE_AREAS, UPGRADE_TOTAL_POINTS } from '../data/questions';
import { COMPLETE_NODE_ID, getQuestionNode } from '../data/story';
import { createAnswerForQuestion, createResponseRecord, type AnswerPayload } from '../game/recordBuilder';
import type { GameSession, QuestionId, ResponseRecord } from '../game/types';
import { surveyService } from './surveyService';

export interface DemoDataResult {
  sessions: GameSession[];
  responses: ResponseRecord[];
}

const LETTERS = [
  '希望你把推理过程和还不能确定的地方说清楚。',
  '如果发现新证据，请提醒研究人员重新检查预测。',
  '请保留不同版本的判断，方便我们回头比较。',
];

// Deterministic examples exercise both ties and incomplete confidence trajectories.
function samplePayload(index: number, id: QuestionId): AnswerPayload {
  const choice = (i: number) => ({ optionIds: ['ABCD'[i % 4]] });
  switch (id) {
    case 'Q01': return choice(index);
    case 'Q02': {
      const allocation = Object.fromEntries(UPGRADE_AREAS.map(area => [area.id, 0]));
      for (let p = 0; p < UPGRADE_TOTAL_POINTS; p++) {
        const position = (index + p % (1 + index % UPGRADE_TOTAL_POINTS)) % UPGRADE_AREAS.length;
        allocation[UPGRADE_AREAS[position].id]++;
      }
      return { answerData: { allocation } };
    }
    case 'Q03-1': return choice(Math.floor(index / 4) + index);
    case 'Q03-2': return choice(index + 1);
    case 'Q04': {
      if (index % 7 === 0) return { optionIds: ['G'] };
      const concerns = ['ABCDEF'[index % 6], 'ABCDEF'[(index + 2) % 6]];
      return { optionIds: index % 3 ? concerns : concerns.slice(0, 1) };
    }
    case 'Q05': return choice(index + Math.floor(index / 4));
    case 'Q06-1': return { optionIds: ['T' + (1 + index % 6)] };
    case 'Q06-2': return { optionIds: ['T' + (1 + (5 * index + Math.floor(index / 6)) % 6)] };
    case 'Q06-3': return { optionIds: ['T' + (1 + (index + Math.floor(index / 4)) % 6)] };
    case 'Q07': return choice(Math.floor(index / 4));
    case 'Q08': return { optionIds: ['ABCDEFG'[index % 7], 'ABCDEFG'[(index + 3) % 7]] };
    case 'Q09': return index % 3 === 1 ? { skipped: true } : { answerText: LETTERS[Math.floor(index / 3) % LETTERS.length] };
  }
}

function rotated(ids: string[], by: number) {
  const start = by % ids.length;
  return [...ids.slice(start), ...ids.slice(0, start)];
}

export function generateDemoData(nowMs = Date.now()): DemoDataResult {
  const sessions: GameSession[] = [];
  const responses: ResponseRecord[] = [];
  for (let i = 0; i < 27; i++) {
    const serial = String(i + 1).padStart(3, '0');
    const status = i < 24 ? 'completed' : i === 26 ? 'declined' : 'in_progress';
    const start = nowMs - (27 - i) * 45 * 60_000;
    const iso = (time: number) => new Date(time).toISOString();
    const session: GameSession = {
      id: `DEMO-V2-S-${serial}`, participantId: `DM-V2-${serial}`, schemaVersion: 2,
      isDemo: true, status, consent: status !== 'declined',
      createdAt: iso(start - 15_000), startedAt: status === 'declined' ? null : iso(start),
      completedAt: null, updatedAt: iso(start), currentNodeId: 'prologue',
      nodeEnteredAt: start, answers: {}, branch: {},
    };
    sessions.push(session);
    if (status === 'declined') continue;
    const orders: NonNullable<GameSession['optionOrders']> = {
      Q02: rotated(UPGRADE_AREAS.map(a => a.id), i),
      Q04: [...rotated(Array.from('ABCDEF'), i), 'G'],
      Q08: rotated(Array.from('ABCDEFG'), 3 * i + 1),
    };
    session.optionOrders = orders;
    let cursor = start;
    function record(questionId: QuestionId) {
      const responseTimeMs = 13_000 + (i % 9) * 1_000;
      cursor += 10_000 + responseTimeMs;
      const built = createAnswerForQuestion({
        sessionId: session.id, questionId, payload: samplePayload(i, questionId),
        branchBefore: session.branch, answeredAt: iso(cursor), responseTimeMs,
        presentationOrder: orders[questionId],
      });
      session.answers[questionId] = built.answer;
      session.branch = built.branchAfter;
      responses.push(createResponseRecord({
        session, questionId, answer: built.answer, branch: session.branch, totalElapsedMs: cursor - start,
      }));
    }
    const limit = i === 24 ? 6 : MAIN_QUESTIONS.length;
    for (const q of MAIN_QUESTIONS.slice(0, limit)) record(q.id);
    if (status === 'completed') {
      session.currentNodeId = COMPLETE_NODE_ID;
      session.completedAt = iso(cursor + 5_000);
      cursor += 5_000;
      if (i % 3 !== 2) record('Q09');
      if (i % 4 !== 3) {
        const willing = (['yes', 'unsure', 'no'] as const)[i % 3];
        const submittedAt = iso(cursor += 10_000);
        session.followUp = {
          submittedAt, willing: i % 4 === 2 ? '' : willing, willingAt: i % 4 === 2 ? undefined : submittedAt,
          feedback: i % 4 === 1 ? '' : '希望能在报告里再多看一些说明。', feedbackAt: i % 4 === 1 ? undefined : submittedAt,
        };
      }
    } else {
      const next = MAIN_QUESTIONS[limit];
      session.currentNodeId = next ? getQuestionNode(next.id)!.id : 'ch6_end';
    }
    session.updatedAt = iso(cursor);
    session.nodeEnteredAt = cursor;
  }
  return { sessions, responses };
}

export async function loadDemoData(): Promise<{ sessions: number; responses: number }> {
  const { sessions, responses } = generateDemoData();
  for (const s of sessions) {
    await surveyService.saveStep(s, responses.filter(r => r.sessionId === s.id));
  }
  return { sessions: sessions.length, responses: responses.length };
}

export async function clearDemoData(): Promise<void> {
  await surveyService.clearDemo();
}
