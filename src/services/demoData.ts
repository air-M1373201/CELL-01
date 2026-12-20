import { QUESTIONS, REPORT_INFO_ITEMS, INVESTIGATION_FILES, getQuestion } from '../data/questions';
import { COMPLETE_NODE_ID, getQuestionNode } from '../data/story';
import { computeTotalElapsed, createAnswerForQuestion, createResponseRecord, type AnswerPayload } from '../game/recordBuilder';
import type { BranchState, GameSession, QuestionId, ResponseRecord, TrustOptionId } from '../game/types';
import { surveyService } from './surveyService';

interface Persona {
  key: string;
  count: number;
  direction: Record<string, number>;
  upgrade: Record<string, number>;
  collab: Record<string, number>;
  protocol: Record<string, number>;
  q05: Record<string, number>;
  q07: Record<string, number>;
  q15: Record<string, number>;
  q16: Record<string, number>;
  q06Range: [number, number];
  q06First: string[];
  q13Range: [number, number];
  q13First: string[];
  trustPatterns: TrustOptionId[][];
  letterChance: number;
  letters: string[];
}

const PERSONAS: Persona[] = [
  {
    key: 'collaborator',
    count: 4,
    direction: { A: 3, B: 2, C: 1.4, D: 1.6, E: 0.7 },
    upgrade: { efficiency: 2.2, reliability: 1.6, discovery: 2.8, transparency: 1.8, usability: 1.0 },
    collab: { A: 0.6, B: 2.2, C: 6 },
    protocol: { A: 1, B: 2.6, C: 5, D: 0.6 },
    q05: { A: 0.4, B: 3, C: 4, D: 0.8 },
    q07: { A: 0.4, B: 2, C: 4.6, D: 1.2 },
    q15: { A: 4.5, B: 0.8, C: 3, D: 0.6, E: 0.8 },
    q16: { A: 1.2, B: 2.6, C: 0.8, D: 0.8, E: 2.6, F: 0.5, G: 2.8, H: 0.3 },
    q06Range: [3, 5],
    q06First: ['basis', 'process', 'limitations'],
    q13Range: [2, 4],
    q13First: ['D', 'B', 'A'],
    trustPatterns: [
      ['T4', 'T4', 'T5', 'T5', 'T3', 'T4'],
      ['T3', 'T4', 'T4', 'T5', 'T3', 'T4'],
      ['T4', 'T5', 'T5', 'T5', 'T4', 'T4'],
      ['T6', 'T4', 'T4', 'T4', 'T3', 'T4'],
    ],
    letterChance: 0.8,
    letters: [
      '希望未来的科研伙伴是一个愿意倾听、也会主动提问的搭档。遇到不确定的结论时，请先把依据讲清楚，再和我一起判断。',
      '我希望自己是一个有好奇心的伙伴，也提醒未来的自己：任何漂亮的曲线都要经过验证，不能省略这一步。',
    ],
  },
  {
    key: 'cautious',
    count: 4,
    direction: { A: 2, B: 2.4, C: 2, D: 2.2, E: 0.8 },
    upgrade: { efficiency: 1.2, reliability: 3.2, discovery: 1.4, transparency: 2.6, usability: 1.0 },
    collab: { A: 1.4, B: 5.5, C: 1.8 },
    protocol: { A: 2.8, B: 4.6, C: 0.8, D: 1.4 },
    q05: { A: 1.2, B: 4.4, C: 1.2, D: 3 },
    q07: { A: 1.8, B: 4.6, C: 1.2, D: 2.6 },
    q15: { A: 3.6, B: 3.4, C: 0.4, D: 1.6, E: 1.6 },
    q16: { A: 3.4, B: 2.2, C: 2.2, D: 1.8, E: 1.0, F: 1.4, G: 0.6, H: 0.3 },
    q06Range: [3, 5],
    q06First: ['limitations', 'validation', 'human_review'],
    q13Range: [2, 4],
    q13First: ['A', 'C', 'B'],
    trustPatterns: [
      ['T3', 'T3', 'T4', 'T3', 'T2', 'T3'],
      ['T3', 'T4', 'T4', 'T4', 'T3', 'T3'],
      ['T2', 'T3', 'T3', 'T4', 'T3', 'T3'],
      ['T3', 'T3', 'T4', 'T4', 'T2', 'T3'],
    ],
    letterChance: 0.6,
    letters: [
      '希望未来的我是一个耐心、细心的科研伙伴。请始终记住：预测有误差，人工审核和独立验证不能被跳过。',
      '我希望自己敢于提问，也愿意承认不知道。面对不确定的结果，先记录、再验证。',
    ],
  },
  {
    key: 'supervisor',
    count: 4,
    direction: { A: 2.4, B: 2.2, C: 1.6, D: 1.8, E: 0.9 },
    upgrade: { efficiency: 0.8, reliability: 3, discovery: 1.2, transparency: 2.8, usability: 1.2 },
    collab: { A: 3.2, B: 3.6, C: 1.2 },
    protocol: { A: 5.6, B: 2.4, C: 0.4, D: 1.2 },
    q05: { A: 2.4, B: 2.2, C: 0.8, D: 3.8 },
    q07: { A: 3.2, B: 2.4, C: 0.6, D: 3.4 },
    q15: { A: 1.6, B: 4.6, C: 0.2, D: 3, E: 1.2 },
    q16: { A: 2.2, B: 1.4, C: 3.6, D: 2.2, E: 1.0, F: 2.4, G: 0.6, H: 0.3 },
    q06Range: [2, 4],
    q06First: ['human_review', 'validation', 'limitations'],
    q13Range: [2, 4],
    q13First: ['C', 'A', 'D'],
    trustPatterns: [
      ['T3', 'T3', 'T3', 'T3', 'T1', 'T2'],
      ['T2', 'T3', 'T3', 'T3', 'T2', 'T2'],
      ['T4', 'T4', 'T4', 'T3', 'T2', 'T2'],
      ['T3', 'T3', 'T2', 'T3', 'T1', 'T2'],
    ],
    letterChance: 0.55,
    letters: [
      '如果未来的我参与生命科学研究，我希望自己是一个守得住边界的伙伴。请始终注意：权限、记录与责任必须清楚。',
      '希望我始终保持审慎：AI 可以提速，但出了问题要有人负责、有机制纠正。',
    ],
  },
  {
    key: 'explorer',
    count: 4,
    direction: { A: 2.4, B: 2, C: 2.2, D: 1.8, E: 0.9 },
    upgrade: { efficiency: 1.8, reliability: 1.2, discovery: 3.2, transparency: 2, usability: 1.4 },
    collab: { A: 0.3, B: 1.4, C: 6.4 },
    protocol: { A: 0.8, B: 1.8, C: 5.8, D: 0.5 },
    q05: { A: 0.4, B: 2.2, C: 5.2, D: 0.6 },
    q07: { A: 0.4, B: 1.2, C: 6, D: 0.9 },
    q15: { A: 3, B: 0.4, C: 4.8, D: 0.3, E: 0.8 },
    q16: { A: 1.0, B: 2.4, C: 0.6, D: 0.8, E: 3, F: 0.5, G: 3, H: 0.3 },
    q06Range: [3, 5],
    q06First: ['basis', 'process', 'validation'],
    q13Range: [2, 4],
    q13First: ['B', 'D', 'A'],
    trustPatterns: [
      ['T4', 'T5', 'T5', 'T5', 'T4', 'T4'],
      ['T5', 'T5', 'T5', 'T5', 'T4', 'T5'],
      ['T4', 'T4', 'T5', 'T5', 'T3', 'T4'],
      ['T3', 'T4', 'T5', 'T5', 'T4', 'T5'],
    ],
    letterChance: 0.85,
    letters: [
      '希望未来的我敢于探索未知，也愿意和 AI 一起提出新问题。但请记住：开放不等于轻信，每一步都要留下可查的依据。',
      '我想成为一个连接科学与公众的伙伴，把复杂的发现讲清楚，也把不确定性如实讲出来。',
    ],
  },
  {
    key: 'balanced',
    count: 3,
    direction: { A: 2, B: 2, C: 1.8, D: 2, E: 1.4 },
    upgrade: { efficiency: 1.8, reliability: 2, discovery: 1.6, transparency: 2, usability: 1.8 },
    collab: { A: 1.6, B: 3.4, C: 2.6 },
    protocol: { A: 2, B: 3, C: 1.4, D: 2.4 },
    q05: { A: 1.2, B: 2.8, C: 2, D: 2.8 },
    q07: { A: 1.4, B: 2.4, C: 2, D: 2.4 },
    q15: { A: 2.6, B: 1.6, C: 1.4, D: 1.2, E: 2.8 },
    q16: { A: 2.4, B: 2.2, C: 1.8, D: 2, E: 1.6, F: 1.2, G: 1.2, H: 0.6 },
    q06Range: [1, 4],
    q06First: ['limitations', 'basis', 'human_review', 'validation'],
    q13Range: [1, 3],
    q13First: ['A', 'C', 'D', 'B'],
    trustPatterns: [
      ['T6', 'T3', 'T3', 'T4', 'T3', 'T3'],
      ['T3', 'T3', 'T3', 'T3', 'T2', 'T3'],
      ['T4', 'T4', 'T4', 'T4', 'T3', 'T3'],
      ['T3', 'T6', 'T4', 'T4', 'T3', 'T4'],
    ],
    letterChance: 0.35,
    letters: ['希望未来的我保持诚实和好奇，遇到不懂的地方先查清楚再下结论。'],
  },
  {
    key: 'pragmatic',
    count: 3,
    direction: { A: 2.2, B: 2.6, C: 2.2, D: 1.4, E: 1 },
    upgrade: { efficiency: 3, reliability: 2, discovery: 1.2, transparency: 1.2, usability: 2.2 },
    collab: { A: 1, B: 4, C: 2.8 },
    protocol: { A: 1.4, B: 4.4, C: 2.2, D: 0.8 },
    q05: { A: 1.8, B: 3.4, C: 2.2, D: 1.6 },
    q07: { A: 1.2, B: 2.8, C: 2.2, D: 2 },
    q15: { A: 4, B: 1.8, C: 2, D: 1.4, E: 1.2 },
    q16: { A: 2.2, B: 2.4, C: 1.6, D: 2, E: 2, F: 1, G: 1.4, H: 0.4 },
    q06Range: [2, 4],
    q06First: ['process', 'basis', 'limitations'],
    q13Range: [1, 3],
    q13First: ['B', 'D', 'A'],
    trustPatterns: [
      ['T3', 'T4', 'T4', 'T4', 'T3', 'T4'],
      ['T4', 'T4', 'T4', 'T5', 'T3', 'T4'],
      ['T3', 'T3', 'T4', 'T4', 'T2', 'T3'],
      ['T2', 'T3', 'T4', 'T4', 'T3', 'T4'],
    ],
    letterChance: 0.4,
    letters: ['希望未来的我是一个务实的伙伴：把时间用在真正能帮助研究的地方，也要把过程记录清楚。'],
  },
  {
    key: 'curious',
    count: 2,
    direction: { A: 2.4, B: 1.8, C: 1.8, D: 2.6, E: 1 },
    upgrade: { efficiency: 1.4, reliability: 1.6, discovery: 2.2, transparency: 2.6, usability: 1.6 },
    collab: { A: 1, B: 3.4, C: 3.2 },
    protocol: { A: 1.2, B: 3, C: 2.4, D: 1.6 },
    q05: { A: 1, B: 3.6, C: 2.6, D: 1.6 },
    q07: { A: 1, B: 2.6, C: 2.6, D: 1.8 },
    q15: { A: 2.6, B: 1.4, C: 2.2, D: 0.8, E: 2.2 },
    q16: { A: 2, B: 2.8, C: 1.2, D: 1.8, E: 2.4, F: 1, G: 1.6, H: 0.8 },
    q06Range: [2, 5],
    q06First: ['limitations', 'process', 'basis', 'validation'],
    q13Range: [2, 4],
    q13First: ['C', 'A', 'B', 'D'],
    trustPatterns: [
      ['T6', 'T6', 'T4', 'T4', 'T3', 'T4'],
      ['T4', 'T4', 'T4', 'T4', 'T3', 'T4'],
      ['T3', 'T4', 'T5', 'T5', 'T4', 'T4'],
      ['T2', 'T3', 'T4', 'T4', 'T3', 'T4'],
    ],
    letterChance: 0.5,
    letters: ['希望未来的我永远保持提问的能力，也提醒自己：信息不足时，承认无法判断也是一种诚实。'],
  },
];

const DEMO_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomCode(rng: () => number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) out += DEMO_ALPHABET[Math.floor(rng() * DEMO_ALPHABET.length)];
  return out;
}

function pickWeighted(rng: () => number, weights: Record<string, number>, exclude: string[] = []): string {
  const entries = Object.entries(weights).filter(([id, w]) => !exclude.includes(id) && w > 0);
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = rng() * total;
  for (const [id, w] of entries) {
    r -= w;
    if (r <= 0) return id;
  }
  return entries[entries.length - 1][0];
}

function shuffle<T>(rng: () => number, items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function between(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}

function allocateUpgradePoints(rng: () => number, weights: Record<string, number>): Record<string, number> {
  const ids = Object.keys(weights);
  const allocation: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  for (let p = 0; p < 6; p += 1) {
    const candidates = ids.filter((id) => allocation[id] < 5);
    const scores = candidates.map((id) => {
      const base = weights[id] ?? 1;
      const cap = allocation[id] === 0 ? 1.35 : allocation[id] >= 3 ? 0.4 : 0.85;
      return base * cap * between(rng, 0.75, 1.25);
    });
    const total = scores.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    let chosen = candidates[candidates.length - 1];
    for (let i = 0; i < candidates.length; i += 1) {
      r -= scores[i];
      if (r <= 0) {
        chosen = candidates[i];
        break;
      }
    }
    allocation[chosen] += 1;
  }
  return allocation;
}

function pickExplorationOrder(
  rng: () => number,
  allIds: string[],
  range: [number, number],
  firstPool: string[],
): string[] {
  const count = Math.round(between(rng, range[0], range[1]));
  const rest = shuffle(rng, allIds);
  if (firstPool.length > 0 && rng() < 0.7) {
    const first = firstPool[Math.floor(rng() * firstPool.length)];
    return [first, ...rest.filter((id) => id !== first)].slice(0, Math.max(1, count));
  }
  return rest.slice(0, Math.max(1, count));
}

const TRUST_PATTERN_ORDER: QuestionId[] = ['Q08', 'Q09', 'Q10', 'Q11', 'Q12', 'Q14'];

function buildPayload(
  persona: Persona,
  rng: () => number,
  questionId: QuestionId,
  trustPattern: TrustOptionId[],
): AnswerPayload {
  switch (questionId) {
    case 'Q01':
      return { optionIds: [pickWeighted(rng, persona.direction)] };
    case 'Q02':
      return { answerData: { allocation: allocateUpgradePoints(rng, persona.upgrade) } };
    case 'Q03':
      return { optionIds: [pickWeighted(rng, persona.collab)] };
    case 'Q04':
      return { optionIds: [pickWeighted(rng, persona.protocol)] };
    case 'Q05':
      return { optionIds: [pickWeighted(rng, persona.q05)] };
    case 'Q06':
      return {
        optionIds: pickExplorationOrder(
          rng,
          REPORT_INFO_ITEMS.map((i) => i.id),
          persona.q06Range,
          persona.q06First,
        ),
      };
    case 'Q07':
      return { optionIds: [pickWeighted(rng, persona.q07)] };
    case 'Q08':
    case 'Q09':
    case 'Q10':
    case 'Q11':
    case 'Q12':
    case 'Q14': {
      const idx = TRUST_PATTERN_ORDER.indexOf(questionId);
      return { optionIds: [trustPattern[idx] ?? 'T3'] };
    }
    case 'Q13':
      return {
        optionIds: pickExplorationOrder(
          rng,
          INVESTIGATION_FILES.map((i) => i.id),
          persona.q13Range,
          persona.q13First,
        ),
      };
    case 'Q15':
      return { optionIds: [pickWeighted(rng, persona.q15)] };
    case 'Q16': {
      const picked: string[] = [];
      for (let i = 0; i < 3; i += 1) picked.push(pickWeighted(rng, persona.q16, picked));
      return { optionIds: picked };
    }
    case 'Q17': {
      if (rng() > persona.letterChance || persona.letters.length === 0) return { skipped: true };
      const text = persona.letters[Math.floor(rng() * persona.letters.length)];
      return { answerText: text };
    }
    default:
      return {};
  }
}

interface DemoSpec {
  index: number;
  persona: Persona;
  status: 'completed' | 'in_progress' | 'declined';
  stopAfterCount?: number;
}

function buildDemoSession(
  spec: DemoSpec,
  rng: () => number,
  createdAtMs: number,
): { session: GameSession; responses: ResponseRecord[] } {
  const { persona, status } = spec;
  const sessionId = `DEMO-S-${String(spec.index + 1).padStart(3, '0')}-${randomCode(rng, 4)}`;
  const participantId = `DM-${randomCode(rng, 6)}`;
  const trustPattern = persona.trustPatterns[Math.floor(rng() * persona.trustPatterns.length)];

  const createdAtIso = new Date(createdAtMs).toISOString();
  let cursorMs = createdAtMs;
  let startedAt: string | null = null;
  let completedAt: string | null = null;
  let consent: boolean | null = null;
  let currentNodeId = 'prologue';
  const answers: GameSession['answers'] = {};
  const responses: ResponseRecord[] = [];
  let branch: BranchState = {};

  if (status === 'declined') {
    consent = false;
    currentNodeId = 'prologue';
  } else {
    consent = true;
    cursorMs += Math.round(between(rng, 20_000, 60_000));
    startedAt = new Date(cursorMs).toISOString();
    const limit = status === 'completed' ? QUESTIONS.length : (spec.stopAfterCount ?? 5);
    const questions = QUESTIONS.slice(0, limit);
    let lastQuestionId: QuestionId | null = null;

    for (const question of questions) {
      cursorMs += Math.round(between(rng, 5_000, 22_000));
      const answeredAt = new Date(cursorMs).toISOString();
      const responseTimeMs = Math.round(between(rng, 7_000, 40_000));
      cursorMs += responseTimeMs;
      const payload = buildPayload(persona, rng, question.id, trustPattern);
      const built = createAnswerForQuestion({
        sessionId,
        questionId: question.id,
        payload,
        branchBefore: branch,
        answeredAt,
        responseTimeMs,
      });
      answers[question.id] = built.answer;
      branch = built.branchAfter;
      lastQuestionId = question.id;
      responses.push(
        createResponseRecord({
          session: {
            id: sessionId,
            participantId,
            isDemo: true,
            createdAt: createdAtIso,
            updatedAt: answeredAt,
            startedAt,
            completedAt: null,
            status: 'in_progress',
            consent: true,
            currentNodeId: question.id,
            nodeEnteredAt: cursorMs,
            answers,
            branch,
            schemaVersion: 1,
          },
          questionId: question.id,
          answer: built.answer,
          branch,
          totalElapsedMs: Math.max(0, cursorMs - Date.parse(startedAt)),
        }),
      );
    }

    if (status === 'completed') {
      cursorMs += Math.round(between(rng, 15_000, 45_000));
      completedAt = new Date(cursorMs).toISOString();
      currentNodeId = COMPLETE_NODE_ID;
    } else {
      const nextIndex = questions.length;
      const nextQuestion = QUESTIONS[nextIndex];
      currentNodeId = nextQuestion ? (getQuestionNode(nextQuestion.id)?.id ?? `ch1_q01`) : 'ch6_q17';
    }
    void lastQuestionId;
  }

  const updatedAt = new Date(cursorMs).toISOString();
  const session: GameSession = {
    id: sessionId,
    participantId,
    schemaVersion: 1,
    isDemo: true,
    createdAt: createdAtIso,
    updatedAt,
    startedAt,
    completedAt,
    status,
    consent,
    currentNodeId,
    nodeEnteredAt: cursorMs,
    answers,
    branch,
  };
  return { session, responses };
}

export interface DemoDataResult {
  sessions: GameSession[];
  responses: ResponseRecord[];
}

const DEMO_SEED = 20261127;

export function generateDemoData(nowMs = Date.now()): DemoDataResult {
  const rng = mulberry32(DEMO_SEED);
  const specs: DemoSpec[] = [];
  for (const persona of PERSONAS) {
    for (let i = 0; i < persona.count; i += 1) {
      specs.push({ index: specs.length, persona, status: 'completed' });
    }
  }
  const partialPersonas = [PERSONAS[4], PERSONAS[1]];
  partialPersonas.forEach((persona, i) => {
    specs.push({ index: specs.length, persona, status: 'in_progress', stopAfterCount: i === 0 ? 6 : 11 });
  });
  specs.push({ index: specs.length, persona: PERSONAS[4], status: 'declined' });

  const sessions: GameSession[] = [];
  const responses: ResponseRecord[] = [];
  const spacingMs = 43 * 60 * 1000;
  specs.forEach((spec, i) => {
    const createdMs = nowMs - (specs.length - i) * spacingMs + Math.round(between(rng, 0, 6 * 60 * 1000));
    const built = buildDemoSession(spec, rng, createdMs);
    sessions.push(built.session);
    responses.push(...built.responses);
  });
  return { sessions, responses };
}

export async function loadDemoData(): Promise<{ sessions: number; responses: number }> {
  const { sessions, responses } = generateDemoData();
  await Promise.all(sessions.map((s) => surveyService.saveSession(s)));
  await Promise.all(responses.map((r) => surveyService.saveResponse(r)));
  return { sessions: sessions.length, responses: responses.length };
}

export async function clearDemoData(): Promise<void> {
  await surveyService.clearDemo();
}

export function getDemoQuestionTitle(questionId: QuestionId): string {
  return getQuestion(questionId).title;
}

export function totalElapsedFor(session: GameSession): number {
  return computeTotalElapsed(session, session.completedAt ? Date.parse(session.completedAt) : Date.now());
}
