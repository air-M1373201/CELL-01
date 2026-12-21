import { create } from 'zustand';
import { STORY_START_NODE_ID, COMPLETE_NODE_ID, getStoryNode, completedQuestions } from '../data/story';
import { getUnlockedCardIds } from '../data/knowledge';
import { TOTAL_QUESTIONS } from '../data/chapters';
import { INTERVIEW_CONTACT_MAX_LENGTH } from '../data/questions';
import type {
  AnswerRecord, FollowUpRecord, GameSession, GameSettings, KnowledgeId, QuestionId, ResponseRecord, ScenePreview,
} from './types';
import { surveyService } from '../services/surveyService';
import { STORAGE_KEYS } from '../services/storageKeys';
import { createParticipantId, createSessionId } from '../services/ids';
import {
  createAnswerForQuestion, createResponseRecord, createOptionOrders, computeTotalElapsed, type AnswerPayload,
} from './recordBuilder';

const MAX_RESPONSE_TIME_MS = 30 * 60 * 1000;
const SAVE_ERROR = '这一步还没保存，请重试。';

function loadSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const defaults: GameSettings = { sound: true, reducedMotion: prefersReduced, typewriter: true };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.settings);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : defaults.sound,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : defaults.reducedMotion,
      typewriter: typeof parsed.typewriter === 'boolean' ? parsed.typewriter : defaults.typewriter,
    };
  } catch {
    return defaults;
  }
}

function persistSettings(settings: GameSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch (error) {
    console.warn('[CELL-01] 保存设置失败', error);
  }
}


export interface GameStore {
  session: GameSession | null;
  lastCompletedSession: GameSession | null;
  settings: GameSettings;
  hydrated: boolean;
  preview: ScenePreview;
  error: string | null;
  hydrate: () => Promise<void>;
  startNewSession: () => Promise<GameSession | null>;
  giveConsent: (accept: boolean) => Promise<void>;
  answerQuestion: (id: QuestionId, payload: AnswerPayload) => Promise<AnswerRecord | null>;
  signProtocol: (ideal: string, actual: string) => Promise<void>;
  completeAnsweredNode: () => Promise<void>;
  revealDecision: () => Promise<void>;
  advance: () => Promise<void>;
  markCardOpened: (cardId: KnowledgeId) => Promise<void>;
  saveArchiveLetter: (sessionId: string, payload: AnswerPayload) => Promise<GameSession | null>;
  setPreview: (patch: Partial<ScenePreview>) => void;
  resetPreview: () => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  submitInterviewWilling: (sessionId: string, willing: FollowUpRecord['willing']) => Promise<GameSession | null>;
  submitSiteFeedback: (sessionId: string, feedback: string) => Promise<GameSession | null>;
  saveInterviewContact: (sessionId: string, contact: string, consented: boolean) => Promise<GameSession | null>;
  clearInterviewContact: (sessionId: string) => Promise<GameSession | null>;
  loadSession: (sessionId: string) => Promise<GameSession | null>;
  refreshLastCompleted: () => Promise<void>;
  forgetParticipant: () => void;
}

type Submission = [QuestionId, AnswerPayload];

function record(session: GameSession, items: Submission[], now: number) {
  const updated = { ...session, updatedAt: new Date(now).toISOString(), answers: { ...session.answers } };
  const responses: ResponseRecord[] = [];
  for (const [questionId, payload] of items) {
    const { answer, branchAfter } = createAnswerForQuestion({
      sessionId: session.id, questionId, payload, branchBefore: updated.branch,
      answeredAt: updated.updatedAt, presentationOrder: session.optionOrders?.[questionId],
      responseTimeMs: questionId === 'Q09' ? 0 : Math.min(MAX_RESPONSE_TIME_MS, now - session.nodeEnteredAt),
    });
    updated.answers[questionId] = answer;
    updated.branch = branchAfter;
    responses.push(createResponseRecord({
      session: updated, questionId, answer, branch: branchAfter,
      totalElapsedMs: computeTotalElapsed(session, session.completedAt ? Date.parse(session.completedAt) : now),
    }));
  }
  return { updated, responses };
}

function enter(session: GameSession, next: string, now: number): GameSession {
  if (!getStoryNode(next)) throw new Error('找不到后续剧情。');
  return { ...session, currentNodeId: next, decisionNodeId: undefined, nodeEnteredAt: now, updatedAt: new Date(now).toISOString() };
}

// The tab owns only its current task. Survey data stay in local storage across participant changes.
async function currentTask() {
  const id = window.sessionStorage.getItem(STORAGE_KEYS.currentSessionId);
  const task = id ? await surveyService.getSession(id) : null;
  if (!task || task.isDemo || task.schemaVersion !== 2) return null;
  return task;
}

export const useGameStore = create<GameStore>((set, get) => {
  // Serialize writes. Validate the node again inside the queue, including after a double click.
  let pending = Promise.resolve();
  function enqueue<T>(action: () => Promise<T>): Promise<T> {
    const run = pending.then(action);
    pending = run.then(() => undefined, () => undefined);
    return run;
  }

  async function persist(session: GameSession, responses: ResponseRecord[] = [], resetPreview = true) {
    try {
      if (responses.length) await surveyService.saveStep(session, responses);
      else await surveyService.saveSession(session);
    } catch {
      set({ error: SAVE_ERROR });
      return false;
    }
    set({
      session, error: null, preview: resetPreview ? {} : get().preview,
      lastCompletedSession: session.status === 'completed' ? session : null,
    });
    return true;
  }

  function editCurrent<T>(fn: (task: GameSession) => Promise<T>) {
    const before = get().session;
    return enqueue(async () => {
      const task = get().session;
      if (!task || task.isDemo || task.schemaVersion !== 2 ||
          task.id !== before?.id || task.currentNodeId !== before.currentNodeId) return null;
      return fn(task);
    });
  }

  function submit(items: Submission[]) {
    return editCurrent(async (task) => {
      const id = items[0][0];
      const node = getStoryNode(task.currentNodeId);
      if (!task.consent || task.status !== 'in_progress' || !node?.next || node.questionId !== id) return null;
      if ((id === 'Q03-1') !== (items.length === 2)) return null;
      if (task.answers[id]) return task.answers[id]!;
      const now = Date.now();
      const { updated, responses } = record(task, items, now);
      const target = id === 'Q05' ? updated : enter(updated, node.next, now);
      if (!(await persist(target, responses))) return null;
      if (id === 'Q03-1') window.sessionStorage.removeItem('cell01.draft.' + task.id);
      return updated.answers[id]!;
    });
  }

  async function move(report: boolean) {
    await editCurrent(async (task) => {
      const node = getStoryNode(task.currentNodeId);
      if (!task.consent || task.status !== 'in_progress' || !node?.next) return;
      if (report ? node.questionId !== 'Q05' || !task.answers.Q05 : node.kind === 'interaction' || node.kind === 'prologue') return;
      const now = Date.now();
      if (node.next === COMPLETE_NODE_ID) {
        if (completedQuestions(task.answers) !== TOTAL_QUESTIONS) return;
        const iso = new Date(now).toISOString();
        await persist({ ...task, status: 'completed', completedAt: iso, updatedAt: iso });
      } else await persist(enter(task, node.next, now));
    });
  }

  function followUp(id: string, patch: { willing?: FollowUpRecord['willing']; feedback?: string }) {
    return editCurrent(async (task) => {
      if (task.id !== id || task.status !== 'completed') return null;
      const now = new Date().toISOString();
      const base: FollowUpRecord = task.followUp ?? { willing: '', feedback: '', submittedAt: now };
      const willing = patch.willing ?? base.willing;
      // Withdrawing interview willingness also withdraws the previously saved contact.
      const keepContact = willing === 'yes' && base.willing === 'yes' && Boolean(base.contact);
      const followUp: FollowUpRecord = {
        willing,
        feedback: patch.feedback ?? base.feedback,
        submittedAt: now,
        ...(patch.willing !== undefined ? { willingAt: now } : base.willingAt ? { willingAt: base.willingAt } : {}),
        ...(patch.feedback !== undefined ? { feedbackAt: now } : base.feedbackAt ? { feedbackAt: base.feedbackAt } : {}),
        ...(keepContact ? { contact: base.contact, ...(base.contactAt ? { contactAt: base.contactAt } : {}) } : {}),
      };
      const updated = { ...task, followUp, updatedAt: now };
      return await persist(updated) ? updated : null;
    });
  }

  return {
    session: null, lastCompletedSession: null, hydrated: false, error: null,
    settings: { sound: true, reducedMotion: false, typewriter: true }, preview: {},

    hydrate: async () => {
      try {
        const task = await currentTask();
        const session = task?.status === 'in_progress' ? { ...task, nodeEnteredAt: Date.now() } : task;
        set({ settings: loadSettings(), session, lastCompletedSession: session?.status === 'completed' ? session : null,
          hydrated: true, error: null, preview: {} });
      } catch {
        set({ settings: loadSettings(), hydrated: true, error: '无法读取本机记录，请检查浏览器存储设置。' });
      }
    },

    startNewSession: () => enqueue(async () => {
      const now = Date.now();
      const iso = new Date(now).toISOString();
      const task: GameSession = {
        id: createSessionId(false), participantId: createParticipantId(false), isDemo: false, schemaVersion: 2,
        createdAt: iso, updatedAt: iso, startedAt: null, completedAt: null, status: 'in_progress', consent: null,
        currentNodeId: 'prologue', nodeEnteredAt: now, answers: {}, branch: {}, optionOrders: createOptionOrders(),
        cardsSeen: [], cardsOpened: [],
      };
      try {
        window.sessionStorage.setItem(STORAGE_KEYS.currentSessionId, task.id);
        if (await persist(task)) return task;
        const previous = get().session;
        if (previous) window.sessionStorage.setItem(STORAGE_KEYS.currentSessionId, previous.id);
        else window.sessionStorage.removeItem(STORAGE_KEYS.currentSessionId);
      } catch {
        set({ error: SAVE_ERROR });
      }
      return null;
    }),

    forgetParticipant: () => {
      window.sessionStorage.removeItem(STORAGE_KEYS.currentSessionId);
      window.sessionStorage.removeItem('cell01.draft.' + get().session?.id);
      set({ session: null, lastCompletedSession: null, preview: {}, error: null });
    },

    giveConsent: async (accept) => {
      await editCurrent(async (task) => {
        if (task.currentNodeId !== 'prologue' || task.consent === true) return;
        const now = Date.now();
        const iso = new Date(now).toISOString();
        await persist(accept
          ? { ...enter(task, STORY_START_NODE_ID, now), consent: true, status: 'in_progress', startedAt: iso }
          : { ...task, consent: false, status: 'declined', updatedAt: iso });
      });
    },

    revealDecision: async () => {
      await editCurrent(async (task) => {
        if (task.status !== 'in_progress' || task.decisionNodeId === task.currentNodeId) return;
        await persist({ ...task, decisionNodeId: task.currentNodeId, nodeEnteredAt: Date.now() });
      });
    },
    signProtocol: async (ideal, actual) => {
      await submit([['Q03-1', { optionIds: [ideal] }], ['Q03-2', { optionIds: [actual] }]]);
    },
    answerQuestion: (id, payload) => submit([[id, payload]]),
    completeAnsweredNode: () => move(true),
    advance: () => move(false),

    markCardOpened: async (id) => {
      await editCurrent(async (task) => {
        if (!task.consent || task.cardsOpened?.includes(id) || !getUnlockedCardIds(task.answers).includes(id)) return;
        await persist({ ...task, cardsSeen: [...(task.cardsSeen ?? []), id], cardsOpened: [...(task.cardsOpened ?? []), id],
          updatedAt: new Date().toISOString() }, [], false);
      });
    },

    saveArchiveLetter: (id, payload) => editCurrent(async (task) => {
      if (task.id !== id || task.status !== 'completed') return null;
      const { updated, responses } = record(task, [['Q09', payload]], Date.now());
      return await persist(updated, responses) ? updated : null;
    }),

    submitInterviewWilling: (id, willing) => willing ? followUp(id, { willing }) : Promise.resolve(null),
    submitSiteFeedback: (id, text) => {
      const feedback = text.trim();
      return feedback && feedback.length <= 1000 ? followUp(id, { feedback }) : Promise.resolve(null);
    },
    saveInterviewContact: (id, rawContact, consented) => {
      if (!consented) return Promise.resolve(null);
      const contact = rawContact.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!contact || contact.length > INTERVIEW_CONTACT_MAX_LENGTH) return Promise.resolve(null);
      return editCurrent(async (task) => {
        if (task.id !== id || task.status !== 'completed' || task.followUp?.willing !== 'yes') return null;
        const now = new Date().toISOString();
        const base: FollowUpRecord = task.followUp ?? { willing: '', feedback: '', submittedAt: now };
        const followUp: FollowUpRecord = {
          willing: 'yes',
          feedback: base.feedback,
          submittedAt: now,
          ...(base.willingAt ? { willingAt: base.willingAt } : {}),
          ...(base.feedbackAt ? { feedbackAt: base.feedbackAt } : {}),
          contact,
          contactAt: now,
        };
        const updated = { ...task, followUp, updatedAt: now };
        return await persist(updated) ? updated : null;
      });
    },
    clearInterviewContact: (id) => editCurrent(async (task) => {
      if (task.id !== id || task.status !== 'completed' || !task.followUp?.contact) return null;
      const now = new Date().toISOString();
      const base: FollowUpRecord = task.followUp ?? { willing: '', feedback: '', submittedAt: now };
      const followUp: FollowUpRecord = {
        willing: base.willing,
        feedback: base.feedback,
        submittedAt: now,
        ...(base.willingAt ? { willingAt: base.willingAt } : {}),
        ...(base.feedbackAt ? { feedbackAt: base.feedbackAt } : {}),
      };
      const updated = { ...task, followUp, updatedAt: now };
      return await persist(updated) ? updated : null;
    }),

    setPreview: (patch) => set((state) => ({ preview: { ...state.preview, ...patch } })),
    resetPreview: () => set({ preview: {} }),
    updateSettings: (patch) => {
      const merged = { ...get().settings, ...patch };
      persistSettings(merged);
      set({ settings: merged });
    },
    loadSession: async (id) => {
      const local = await surveyService.getSession(id);
      if (local || surveyService.kind === 'local') return local;
      return (await surveyService.listSessions()).find((s) => s.id === id) ?? null;
    },
    refreshLastCompleted: async () => {
      const session = await currentTask();
      set({ session, lastCompletedSession: session?.status === 'completed' ? session : null });
    },
  };
});
