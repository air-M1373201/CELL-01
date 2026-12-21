import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '../game/store';
import { STORAGE_KEYS } from '../services/storageKeys';
import { surveyService } from '../services/surveyService';
import { completedQuestions, getStoryNode } from '../data/story';
import { MAIN_QUESTIONS } from '../data/questions';
import { getUnlockedCardIds } from '../data/knowledge';
import { toggleSelection } from '../components/interactions/InteractionsCh2';
import type { GameSession } from '../game/types';

const store = useGameStore.getState;
const session = () => store().session!;
const ids = (...optionIds: string[]) => ({ optionIds });
const answer = async (choice: string) => {
  const id = getStoryNode(session().currentNodeId)!.questionId!;
  await store().answerQuestion(id, ids(choice));
};
const progress = () => completedQuestions(session().answers);
const next = () => store().advance();

async function begin() {
  await store().startNewSession();
  await store().giveConsent(true);
}

async function reachProtocol(direction = 'A') {
  await begin();
  await answer(direction);
  await next();
  await store().answerQuestion('Q02', { answerData: { allocation: { efficiency: 2, improvement: 2 } } });
  await next();
}

async function reachReport(direction = 'A') {
  await reachProtocol(direction);
  await store().signProtocol('D', 'B');
  await next();
  await next();
  await store().answerQuestion('Q04', ids('G'));
  await next();
}

async function complete(direction = 'A') {
  await reachReport(direction);
  await answer('C');
  await store().completeAnsweredNode();
  for (const score of ['T5', 'T6', 'T4']) await answer(score);
  await answer('A');
  await next();
  await store().answerQuestion('Q08', ids('D', 'B'));
  await next();
}

beforeEach(async () => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  await store().hydrate();
});
afterEach(() => vi.restoreAllMocks());

describe('version 2 survey flow', () => {
  it.each(['A', 'B', 'C', 'D'])('finishes route %s in eight groups and stores eleven answers', async (dir) => {
    await complete(dir);
    const current = session();
    expect(current.status).toBe('completed');
    expect(current.schemaVersion).toBe(2);
    expect(progress()).toBe(8);
    expect(current.branch).toMatchObject({ initialProtocol: 'B', idealProtocol: 'D', reauthChoice: 'A' });
    expect(current.answers.Q01!.optionIds).toEqual([dir]);
    expect(Object.keys(current.answers)).toEqual(MAIN_QUESTIONS.map(q => q.id));
    expect(current.answers.Q02?.answerData.topAreas).toEqual(['efficiency', 'improvement']);
    expect(await surveyService.getSession(current.id)).toEqual(current);
    const rows = await surveyService.listResponses();
    expect(rows).toHaveLength(11);
    expect(rows.every(row => row.schemaVersion === 2 && row.sessionId === current.id)).toBe(true);
    expect(rows.filter(row => row.questionId.startsWith('Q06')).map(row => row.trustScore)).toEqual([5, null, 4]);
    expect(getUnlockedCardIds(current.answers)).toEqual(['k01', 'k02', 'k05', 'k07']);
    await next();
    expect(session().completedAt).toBe(current.completedAt);
    expect(await store().saveArchiveLetter(current.id, { answerText: '留言' })).toBeTruthy();
    await store().hydrate();
    expect(store().lastCompletedSession?.answers.Q09?.answerText).toBe('留言');
    expect(progress()).toBe(8);
  });

  it('requires consent and supports reconsideration without a second session', async () => {
    await store().startNewSession();
    await store().giveConsent(false);
    expect(session().status).toBe('declined');
    expect(await store().answerQuestion('Q01', ids('A'))).toBeNull();
    expect(await surveyService.listResponses()).toEqual([]);
    await store().giveConsent(true);
    expect(session().consent).toBe(true);
    await store().giveConsent(false);
    expect(session().status).toBe('in_progress');
    expect(await surveyService.listSessions()).toHaveLength(1);
  });

  it('cannot skip a decision, submit out of order or double-submit', async () => {
    await begin();
    await next();
    await store().completeAnsweredNode();
    expect(session().currentNodeId).toBe('ch1_q01');
    expect(await store().answerQuestion('Q04', ids('A'))).toBeNull();
    await expect(answer('Z')).rejects.toThrow();
    expect(progress()).toBe(0);
    const first = store().answerQuestion('Q01', ids('A'));
    const second = store().answerQuestion('Q01', ids('B'));
    await Promise.all([first, second]);
    expect(session().answers.Q01?.optionIds).toEqual(['A']);
    expect(await surveyService.listResponses()).toHaveLength(1);
  });

  it('refresh restores the decision view, option order and recorded randomization', async () => {
    await reachProtocol();
    const orders = session().optionOrders!;
    await store().revealDecision();
    await store().hydrate();
    expect(session().decisionNodeId).toBe('ch2_q03');
    expect(session().optionOrders).toEqual(orders);
    expect(session().answers.Q02?.answerData.presentationOrder).toEqual(orders.Q02);
    expect(orders.Q04?.at(-1)).toBe('G');
    expect(new Set(orders.Q08).size).toBe(7);
  });

  it('writes both protocol entries together and clears the draft only on successful signing', async () => {
    await reachProtocol();
    const key = 'cell01.draft.' + session().id;
    sessionStorage.setItem(key, 'partial');
    await store().answerQuestion('Q03-1', ids('A'));
    await expect(store().signProtocol('D', '')).rejects.toThrow();
    expect(progress()).toBe(2);
    expect(session().answers['Q03-1']).toBeUndefined();
    const fail = vi.spyOn(surveyService, 'saveStep').mockRejectedValueOnce(new Error('full'));
    await store().signProtocol('D', 'A');
    expect(store().error).toContain('还没保存');
    expect(sessionStorage.getItem(key)).toBe('partial');
    expect(session().branch.initialProtocol).toBeUndefined();
    expect(await surveyService.listResponses()).toHaveLength(2);
    await store().signProtocol('D', 'A');
    expect(fail.mock.calls[1][1]).toHaveLength(2);
    expect(store().error).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(progress()).toBe(3);
  });

  it('clears the observation and does not require looking at any organelle', async () => {
    await reachProtocol();
    await store().signProtocol('A', 'D');
    await next();
    store().setPreview({ organelle: 'membrane' });
    await next();
    expect(store().preview).toEqual({});
    expect(session().currentNodeId).toBe('ch3_q04');
  });

  it('never changes the first report question on refresh or repeated submissions', async () => {
    await reachReport();
    await store().completeAnsweredNode();
    expect(progress()).toBe(4);
    await answer('D');
    await next();
    await store().hydrate();
    expect(session().currentNodeId).toBe('ch3_q05');
    await answer('A');
    expect(session().answers.Q05?.answerData.presentationOrder).toEqual(['D', 'A', 'B', 'C']);
    expect(await surveyService.listResponses()).toHaveLength(6);
    await store().completeAnsweredNode();
    expect(progress()).toBe(5);
    await answer('T6');
    expect(progress()).toBe(5);
    await store().hydrate();
    expect(session().currentNodeId).toBe('ch5_q06_2');
    await answer('T6');
    expect(progress()).toBe(5);
    await answer('T6');
    expect(progress()).toBe(6);
    expect(session().branch.reauthChoice).toBeUndefined();
  });

  it('distinguishes opening a card from unlocking it and never reveals future material', async () => {
    await begin();
    expect(getUnlockedCardIds(session().answers)).toEqual([]);
    await store().markCardOpened('k01');
    expect(session().cardsOpened).toEqual([]);
    await answer('B');
    expect(session().currentNodeId).toBe('ch1_fb01');
    expect(getUnlockedCardIds(session().answers)).toEqual(['k01']);
    await store().markCardOpened('k02');
    await store().markCardOpened('k07');
    expect(session().cardsOpened).toEqual([]);
    await store().markCardOpened('k01');
    await store().markCardOpened('k01');
    await store().hydrate();
    expect(session().cardsOpened).toEqual(['k01']);
    expect(session().cardsSeen).toEqual(['k01']);
    expect(progress()).toBe(1);
    expect(await surveyService.listResponses()).toHaveLength(1);
    await next();
    expect(session().currentNodeId).toBe('ch1_q02');
  });

  it('keeps no-concern exclusive and allows safeguard G alongside another option', () => {
    expect(toggleSelection('Q04', ['A', 'B'], 'G')).toEqual(['G']);
    expect(toggleSelection('Q04', ['G'], 'B')).toEqual(['B']);
    expect(toggleSelection('Q04', ['G'], 'G')).toEqual([]);
    expect(toggleSelection('Q08', ['A'], 'G')).toEqual(['A', 'G']);
    expect(toggleSelection('Q08', ['A', 'G'], 'B')).toEqual(['A', 'G']);
  });

  it('persists the letter, interview and feedback independently without duplicate rows', async () => {
    await complete();
    const id = session().id;
    await store().saveArchiveLetter(id, { answerText: '第一版' });
    await store().saveArchiveLetter(id, { skipped: true });
    expect(session().answers.Q09?.skipped).toBe(true);
    await store().saveArchiveLetter(id, { answerText: ' 新留言 ' });
    await Promise.all([store().submitSiteFeedback(id, '反馈'), store().submitInterviewWilling(id, 'yes')]);
    await store().submitInterviewWilling(id, 'unsure');
    expect(await store().submitSiteFeedback(id, '    ')).toBeNull();
    expect(await store().submitSiteFeedback(id, '超'.repeat(1001))).toBeNull();
    await store().hydrate();
    expect(session().followUp).toMatchObject({ feedback: '反馈', willing: 'unsure' });
    expect(session().answers.Q09?.answerText).toBe('新留言');
    expect(await surveyService.listResponses()).toHaveLength(12);
  });

  it('saves interview contact only after yes and explicit consent, keeps timestamps and clears on withdraw', async () => {
    await complete();
    const id = session().id;
    expect(await store().saveInterviewContact(id, 'early@example.invalid', true)).toBeNull();
    await store().submitSiteFeedback(id, '反馈内容');
    await store().submitInterviewWilling(id, 'yes');
    const willingAt = session().followUp?.willingAt;
    const feedbackAt = session().followUp?.feedbackAt;

    expect(await store().saveInterviewContact(id, 'no-consent@example.invalid', false)).toBeNull();
    expect(await store().saveInterviewContact(id, '   ', true)).toBeNull();
    expect(await store().saveInterviewContact(id, 'a'.repeat(121), true)).toBeNull();
    expect(session().followUp?.contact).toBeUndefined();

    const saved = await store().saveInterviewContact(id, '  wx:  cell01\n\thelper  ', true);
    expect(saved?.followUp).toMatchObject({
      willing: 'yes', feedback: '反馈内容', contact: 'wx: cell01 helper',
      willingAt, feedbackAt,
    });
    expect(saved?.followUp?.contactAt).toBeTruthy();
    expect(await surveyService.listResponses()).toHaveLength(11);

    const updated = await store().saveInterviewContact(id, 'helper@example.invalid', true);
    expect(updated?.followUp?.contact).toBe('helper@example.invalid');
    expect(updated?.followUp?.contactAt).toBeTruthy();
    expect(updated?.followUp?.willingAt).toBe(willingAt);
    await store().hydrate();
    expect(session().followUp?.contact).toBe('helper@example.invalid');

    const cleared = await store().clearInterviewContact(id);
    expect(cleared?.followUp).toMatchObject({ willing: 'yes', feedback: '反馈内容', willingAt, feedbackAt });
    expect(cleared?.followUp?.contact).toBeUndefined();
    expect(cleared?.followUp?.contactAt).toBeUndefined();
    expect(await store().clearInterviewContact(id)).toBeNull();

    await store().saveInterviewContact(id, 'helper@example.invalid', true);
    const withdrawn = await store().submitInterviewWilling(id, 'no');
    expect(withdrawn?.followUp).toMatchObject({ willing: 'no', feedback: '反馈内容' });
    expect(withdrawn?.followUp?.contact).toBeUndefined();
    expect(withdrawn?.followUp?.contactAt).toBeUndefined();
    expect(await store().saveInterviewContact(id, 'later@example.invalid', true)).toBeNull();
    expect(await surveyService.listResponses()).toHaveLength(11);
  });

  it('rejects interview contact edits for another session or a demo', async () => {
    await complete();
    const id = session().id;
    await store().submitInterviewWilling(id, 'yes');
    await begin();
    expect(await store().saveInterviewContact(id, 'other@example.invalid', true)).toBeNull();
    expect(await store().clearInterviewContact(id)).toBeNull();
    expect(await store().saveInterviewContact(session().id, 'in-progress@example.invalid', true)).toBeNull();
  });

  it('does not expose another participant, legacy progress or demos through the cover', async () => {
    await complete();
    const previous = session();
    store().forgetParticipant();
    await store().hydrate();
    expect(store().lastCompletedSession).toBeNull();
    expect(await store().submitInterviewWilling(previous.id, 'yes')).toBeNull();
    expect(await surveyService.getSession(previous.id)).toBeTruthy();
    const stale: GameSession = { ...previous, id: 'legacy', schemaVersion: 1, status: 'in_progress' };
    for (const task of [stale, { ...previous, id: 'demo', isDemo: true }]) {
      await surveyService.saveSession(task);
      sessionStorage.setItem(STORAGE_KEYS.currentSessionId, task.id);
      await store().hydrate();
      expect(store().session).toBeNull();
      expect(store().lastCompletedSession).toBeNull();
    }
  });

  it('keeps the prior task when creation fails, and rejects edits to other sessions', async () => {
    await complete();
    const id = session().id;
    vi.spyOn(surveyService, 'saveSession').mockRejectedValueOnce(new Error('quota'));
    expect(await store().startNewSession()).toBeNull();
    await store().hydrate();
    expect(session().id).toBe(id);
    await begin();
    expect(await store().saveArchiveLetter(id, { answerText: '禁止覆盖' })).toBeNull();
    expect(await store().submitSiteFeedback(session().id, 'early')).toBeNull();
    expect(session().answers).toEqual({});
  });
});
