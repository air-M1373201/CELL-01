import { create } from 'zustand';
import { STORY_NODE_MAP, STORY_START_NODE_ID, COMPLETE_NODE_ID, getNextNodeId, getStoryNode } from '../data/story';
import { ARCHIVE_LETTER_QUESTION_ID, getQuestion } from '../data/questions';
import type {
  FollowUpRecord,
  GameSession,
  GameSettings,
  KnowledgeId,
  QuestionId,
  ScenePreview,
} from './types';
import { DEFAULT_COLLABORATION_MODE } from './branching';
import { surveyService } from '../services/surveyService';
import { STORAGE_KEYS } from '../services/storageKeys';
import { createParticipantId, createSessionId } from '../services/ids';
import {
  createAnswerForQuestion,
  createResponseRecord,
  computeTotalElapsed,
  type AnswerPayload,
} from './recordBuilder';

const MAX_RESPONSE_TIME_MS = 30 * 60 * 1000;

// 旧存档节点迁移：已移除的交互节点/过渡节点映射到新流程中的对应节点
const LEGACY_NODE_REMAP: Record<string, string> = {
  ch4_q09: 'ch4_fb08',
  ch4_fb09: 'ch4_q10',
  ch4_fb10: 'ch4_q11',
  ch2_q03: 'ch2_link',
  ch2_fb03: 'ch2_link',
  ch5_q13: 'ch5_q14',
  ch5_fb13: 'ch5_q14',
  ch6_fb16: 'ch6_fb17',
  ch6_q17: 'ch6_fb17',
};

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

async function saveSessionSafe(session: GameSession): Promise<void> {
  try {
    await surveyService.saveSession(session);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS.currentSessionId, session.id);
    }
  } catch (error) {
    console.error('[CELL-01] 自动保存进度失败', error);
  }
}

/** 仅持久化会话本身，不改写当前会话指针（用于在档案页修改已完成的会话） */
async function saveSessionOnly(session: GameSession): Promise<void> {
  try {
    await surveyService.saveSession(session);
  } catch (error) {
    console.error('[CELL-01] 保存会话失败', error);
  }
}

export interface GameStore {
  session: GameSession | null;
  lastCompletedSession: GameSession | null;
  settings: GameSettings;
  hydrated: boolean;
  preview: ScenePreview;
  hydrate: () => Promise<void>;
  startNewSession: () => Promise<GameSession>;
  giveConsent: (accept: boolean) => Promise<void>;
  answerQuestion: (
    questionId: QuestionId,
    payload: AnswerPayload,
    options?: { stay?: boolean },
  ) => Promise<GameSession['answers'][QuestionId] | null>;
  completeAnsweredNode: () => Promise<void>;
  advance: () => Promise<void>;
  markCardSeen: (cardId: KnowledgeId) => Promise<void>;
  /** 自动弹卡实际展示时记录（cardsShown） */
  markCardShown: (cardId: KnowledgeId) => Promise<void>;
  /** 卡片被完整阅读并关闭（“收起并继续研究”/“关闭并返回报告”）时记录（cardsOpened + cardsSeen），即科普箱解锁 */
  markCardOpened: (cardId: KnowledgeId) => Promise<void>;
  /** 在协作档案页为已完成会话写入/修改选填留言（Q17），按同一 response id 覆盖保存 */
  saveArchiveLetter: (sessionId: string, payload: AnswerPayload) => Promise<GameSession | null>;
  setPreview: (patch: Partial<ScenePreview>) => void;
  resetPreview: () => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  submitFollowUp: (
    sessionId: string,
    payload: { willing: FollowUpRecord['willing']; feedback: string },
  ) => Promise<GameSession | null>;
  /** 单独提交后续访谈参与意愿（不收集联系方式） */
  submitInterviewWilling: (sessionId: string, willing: FollowUpRecord['willing']) => Promise<GameSession | null>;
  /** 单独提交网站使用体验反馈 */
  submitSiteFeedback: (sessionId: string, feedback: string) => Promise<GameSession | null>;
  loadSession: (sessionId: string) => Promise<GameSession | null>;
  refreshLastCompleted: () => Promise<void>;
}

export const useGameStore = create<GameStore>((set, get) => ({
  session: null,
  lastCompletedSession: null,
  settings: { sound: true, reducedMotion: false, typewriter: true },
  hydrated: false,
  preview: {},

  hydrate: async () => {
    const settings = loadSettings();
    let session: GameSession | null = null;
    let lastCompletedSession: GameSession | null = null;
    try {
      const currentId = window.localStorage.getItem(STORAGE_KEYS.currentSessionId);
      if (currentId) {
        session = await surveyService.getSession(currentId);
      }
      if (session && session.status === 'in_progress') {
        const mappedNode = LEGACY_NODE_REMAP[session.currentNodeId];
        const cardsSeen = session.cardsSeen ?? [];
        session = {
          ...session,
          cardsSeen,
          cardsShown: session.cardsShown ?? [],
          cardsOpened: session.cardsOpened ?? [...cardsSeen],
          cardsSkipped: session.cardsSkipped ?? [],
          branch: session.branch.collaborationMode
            ? session.branch
            : { ...session.branch, collaborationMode: DEFAULT_COLLABORATION_MODE },
          currentNodeId: mappedNode && !STORY_NODE_MAP[session.currentNodeId] ? mappedNode : session.currentNodeId,
          nodeEnteredAt: Date.now(),
        };
      }
      const sessions = await surveyService.listSessions();
      const completed = sessions
        .filter((s) => s.status === 'completed')
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
      lastCompletedSession = completed[0] ?? null;
    } catch (error) {
      console.warn('[CELL-01] 读取历史进度失败', error);
    }
    set({ settings, session, lastCompletedSession, hydrated: true });
  },

  startNewSession: async () => {
    const now = Date.now();
    const iso = new Date(now).toISOString();
    const session: GameSession = {
      id: createSessionId(false),
      participantId: createParticipantId(false),
      schemaVersion: 1,
      isDemo: false,
      createdAt: iso,
      updatedAt: iso,
      startedAt: null,
      completedAt: null,
      status: 'in_progress',
      consent: null,
      currentNodeId: 'prologue',
      nodeEnteredAt: now,
      answers: {},
      branch: { collaborationMode: DEFAULT_COLLABORATION_MODE },
      cardsSeen: [],
      cardsShown: [],
      cardsOpened: [],
      cardsSkipped: [],
    };
    set({ session, preview: {} });
    await saveSessionSafe(session);
    return session;
  },

  giveConsent: async (accept: boolean) => {
    const session = get().session;
    if (!session || session.isDemo) return;
    const now = Date.now();
    const iso = new Date(now).toISOString();
    let updated: GameSession;
    if (accept) {
      updated = {
        ...session,
        consent: true,
        status: 'in_progress',
        startedAt: session.startedAt ?? iso,
        currentNodeId: STORY_START_NODE_ID,
        nodeEnteredAt: now,
        updatedAt: iso,
      };
    } else {
      updated = {
        ...session,
        consent: false,
        status: 'declined',
        updatedAt: iso,
        nodeEnteredAt: now,
      };
    }
    set({ session: updated, preview: {} });
    await saveSessionSafe(updated);
  },

  answerQuestion: async (questionId, payload, options) => {
    const session = get().session;
    if (!session || session.status !== 'in_progress') return null;
    const node = getStoryNode(session.currentNodeId);
    if (!node || node.questionId !== questionId) return null;
    if (session.answers[questionId]) return session.answers[questionId] ?? null;
    getQuestion(questionId);
    const nextNodeId = getNextNodeId(node);
    if (!nextNodeId) throw new Error(`剧情节点 ${node.id} 缺少下一节点。`);
    const stay = Boolean(options?.stay);

    const now = Date.now();
    const iso = new Date(now).toISOString();
    const responseTimeMs = Math.min(Math.max(0, now - (session.nodeEnteredAt || now)), MAX_RESPONSE_TIME_MS);

    const built = createAnswerForQuestion({
      sessionId: session.id,
      questionId,
      payload,
      branchBefore: session.branch,
      answeredAt: iso,
      responseTimeMs,
    });

    const updated: GameSession = stay
      ? {
          ...session,
          answers: { ...session.answers, [questionId]: built.answer },
          branch: built.branchAfter,
          updatedAt: iso,
        }
      : {
          ...session,
          answers: { ...session.answers, [questionId]: built.answer },
          branch: built.branchAfter,
          currentNodeId: nextNodeId,
          nodeEnteredAt: now,
          updatedAt: iso,
        };

    const response = createResponseRecord({
      session: updated,
      questionId,
      answer: built.answer,
      branch: built.branchAfter,
      totalElapsedMs: computeTotalElapsed(session, now),
    });

    set({ session: updated, preview: stay ? get().preview : {} });
    try {
      await surveyService.saveResponse(response);
      await saveSessionSafe(updated);
    } catch (error) {
      console.error('[CELL-01] 保存作答记录失败', error);
    }
    return built.answer;
  },

  completeAnsweredNode: async () => {
    const session = get().session;
    if (!session || session.status !== 'in_progress') return;
    const node = getStoryNode(session.currentNodeId);
    if (!node || node.kind !== 'interaction' || !node.questionId) return;
    if (!session.answers[node.questionId]) return;
    const next = getNextNodeId(node);
    if (!next || !STORY_NODE_MAP[next]) return;
    const now = Date.now();
    const iso = new Date(now).toISOString();
    const updated: GameSession = {
      ...session,
      currentNodeId: next,
      nodeEnteredAt: now,
      updatedAt: iso,
    };
    set({ session: updated, preview: {} });
    await saveSessionSafe(updated);
  },

  advance: async () => {
    const session = get().session;
    if (!session || session.status !== 'in_progress') return;
    const node = getStoryNode(session.currentNodeId);
    if (!node) return;
    if (node.kind === 'interaction' || node.kind === 'prologue') return;
    const now = Date.now();
    const iso = new Date(now).toISOString();
    const next = getNextNodeId(node);

    if (!next || next === COMPLETE_NODE_ID) {
      const completed: GameSession = {
        ...session,
        status: 'completed',
        completedAt: iso,
        updatedAt: iso,
        nodeEnteredAt: now,
      };
      set({ session: completed, lastCompletedSession: completed, preview: {} });
      await saveSessionSafe(completed);
      return;
    }

    if (!STORY_NODE_MAP[next]) {
      console.error(`[CELL-01] 未知剧情节点：${next}`);
      return;
    }

    const updated: GameSession = {
      ...session,
      currentNodeId: next,
      nodeEnteredAt: now,
      updatedAt: iso,
    };
    set({ session: updated, preview: {} });
    await saveSessionSafe(updated);
  },

  markCardSeen: async (cardId) => {
    const session = get().session;
    if (!session || session.status !== 'in_progress' || session.isDemo) return;
    const seen = session.cardsSeen ?? [];
    if (seen.includes(cardId)) return;
    const iso = new Date().toISOString();
    const updated: GameSession = {
      ...session,
      cardsSeen: [...seen, cardId],
      updatedAt: iso,
    };
    set({ session: updated });
    await saveSessionSafe(updated);
  },

  markCardShown: async (cardId) => {
    const session = get().session;
    if (!session || session.status !== 'in_progress' || session.isDemo) return;
    const shown = session.cardsShown ?? [];
    if (shown.includes(cardId)) return;
    const iso = new Date().toISOString();
    const updated: GameSession = {
      ...session,
      cardsShown: [...shown, cardId],
      updatedAt: iso,
    };
    set({ session: updated });
    await saveSessionSafe(updated);
  },

  markCardOpened: async (cardId) => {
    const session = get().session;
    if (!session || session.status !== 'in_progress' || session.isDemo) return;
    const opened = session.cardsOpened ?? [];
    const seen = session.cardsSeen ?? [];
    if (opened.includes(cardId) && seen.includes(cardId)) return;
    const iso = new Date().toISOString();
    const updated: GameSession = {
      ...session,
      cardsOpened: opened.includes(cardId) ? opened : [...opened, cardId],
      cardsSeen: seen.includes(cardId) ? seen : [...seen, cardId],
      updatedAt: iso,
    };
    set({ session: updated });
    await saveSessionSafe(updated);
  },

  saveArchiveLetter: async (sessionId, payload) => {
    const current = get().session?.id === sessionId ? get().session : null;
    const target = current ?? (await surveyService.getSession(sessionId));
    if (!target || target.status !== 'completed') return null;
    const nowMs = Date.now();
    const iso = new Date(nowMs).toISOString();
    const built = createAnswerForQuestion({
      sessionId: target.id,
      questionId: ARCHIVE_LETTER_QUESTION_ID,
      payload,
      branchBefore: target.branch,
      answeredAt: iso,
      responseTimeMs: 0,
    });
    const updated: GameSession = {
      ...target,
      answers: { ...target.answers, [ARCHIVE_LETTER_QUESTION_ID]: built.answer },
      updatedAt: iso,
    };
    const response = createResponseRecord({
      session: updated,
      questionId: ARCHIVE_LETTER_QUESTION_ID,
      answer: built.answer,
      branch: built.branchAfter,
      totalElapsedMs: computeTotalElapsed(updated, nowMs),
    });
    if (get().session?.id === sessionId) set({ session: updated });
    const last = get().lastCompletedSession;
    if (last?.id === sessionId) set({ lastCompletedSession: updated });
    if (updated.isDemo) return updated;
    try {
      await surveyService.saveResponse(response);
    } catch (error) {
      console.error('[CELL-01] 保存档案留言作答失败', error);
    }
    await saveSessionOnly(updated);
    return updated;
  },

  setPreview: (patch) => set((state) => ({ preview: { ...state.preview, ...patch } })),
  resetPreview: () => set({ preview: {} }),

  updateSettings: (patch) => {
    const merged = { ...get().settings, ...patch };
    persistSettings(merged);
    set({ settings: merged });
  },

  submitFollowUp: async (sessionId, payload) => {
    const current = get().session?.id === sessionId ? get().session : null;
    const target = current ?? (await surveyService.getSession(sessionId));
    if (!target) return null;
    const now = new Date().toISOString();
    const updated: GameSession = {
      ...target,
      followUp: {
        willing: payload.willing,
        feedback: payload.feedback.trim().slice(0, 1000),
        submittedAt: now,
        willingAt: payload.willing ? now : target.followUp?.willingAt,
        feedbackAt: payload.feedback.trim() ? now : target.followUp?.feedbackAt,
      },
      updatedAt: now,
    };
    if (get().session?.id === sessionId) set({ session: updated });
    const last = get().lastCompletedSession;
    if (last?.id === sessionId) set({ lastCompletedSession: updated });
    if (updated.isDemo) return updated;
    await saveSessionSafe(updated);
    return updated;
  },

  submitInterviewWilling: async (sessionId, willing) => {
    const current = get().session?.id === sessionId ? get().session : null;
    const target = current ?? (await surveyService.getSession(sessionId));
    if (!target) return null;
    const now = new Date().toISOString();
    const prev = target.followUp;
    const updated: GameSession = {
      ...target,
      followUp: {
        willing,
        feedback: prev?.feedback ?? '',
        submittedAt: now,
        willingAt: now,
        feedbackAt: prev?.feedbackAt,
      },
      updatedAt: now,
    };
    if (get().session?.id === sessionId) set({ session: updated });
    const last = get().lastCompletedSession;
    if (last?.id === sessionId) set({ lastCompletedSession: updated });
    if (updated.isDemo) return updated;
    await saveSessionSafe(updated);
    return updated;
  },

  submitSiteFeedback: async (sessionId, feedback) => {
    const current = get().session?.id === sessionId ? get().session : null;
    const target = current ?? (await surveyService.getSession(sessionId));
    if (!target) return null;
    const trimmed = feedback.trim().slice(0, 1000);
    if (!trimmed) return target;
    const now = new Date().toISOString();
    const prev = target.followUp;
    const updated: GameSession = {
      ...target,
      followUp: {
        willing: prev?.willing ?? '',
        feedback: trimmed,
        submittedAt: now,
        willingAt: prev?.willingAt,
        feedbackAt: now,
      },
      updatedAt: now,
    };
    if (get().session?.id === sessionId) set({ session: updated });
    const last = get().lastCompletedSession;
    if (last?.id === sessionId) set({ lastCompletedSession: updated });
    if (updated.isDemo) return updated;
    await saveSessionSafe(updated);
    return updated;
  },

  loadSession: async (sessionId) => surveyService.getSession(sessionId),

  refreshLastCompleted: async () => {
    const sessions = await surveyService.listSessions();
    const completed = sessions
      .filter((s) => s.status === 'completed')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
    set({ lastCompletedSession: completed[0] ?? null });
  },
}));
