import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Records } from '../demo/Records';
import { createSample, folderOf, type Annotation, type Workspace } from '../demo/data';
import { valid } from '../demo/model';
import { createAnswerForQuestion } from '../game/recordBuilder';

const stamp = '2026-12-10T04:10:00.000Z';

function fixtures() {
  const sessions = Array.from({ length: 15 }, (_, i) => createSample(stamp, i + 1));
  const first = sessions[0];
  first.answers.Q09 = createAnswerForQuestion({
    questionId: 'Q09', payload: { answerText: '希望了解分析的过程。' }, sessionId: first.id,
    branchBefore: first.branch, answeredAt: stamp, responseTimeMs: 0,
  }).answer;
  first.followUp = { feedback: '我想重读这张卡片。', willing: 'yes', submittedAt: stamp, feedbackAt: stamp };
  sessions[1].status = 'in_progress';
  sessions[1].completedAt = null;
  delete sessions[1].answers.Q08;
  const workspace: Workspace = {
    anchor: '2026-12-10',
    folders: [{ id: 'class', name: '科学课', paused: false, createdAt: stamp }],
    records: { [first.id]: { folderId: 'class', review: 'flagged', reason: '检查用时' } },
  };
  return { sessions, first, workspace };
}

let host: HTMLDivElement;
let root: Root;
const proto = HTMLDialogElement.prototype;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  Object.defineProperty(proto, 'showModal', { configurable: true, value(this: HTMLDialogElement) { this.open = true; } });
  Object.defineProperty(proto, 'close', { configurable: true, value(this: HTMLDialogElement) { this.open = false; } });
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  Reflect.deleteProperty(proto, 'showModal');
  Reflect.deleteProperty(proto, 'close');
  vi.unstubAllGlobals();
});

async function start(page: 'records' | 'messages', initialStatus?: 'flagged' | 'in_progress', activity = false) {
  const { sessions, first, workspace } = fixtures();
  const patch = vi.fn();
  function Preview() {
    const [state, update] = useState(workspace);
    return createElement(Records, {
      page, initialStatus, workspace: state,
      sessions: sessions.filter(s => (!activity || folderOf(state, s.id) === 'class') && (page !== 'messages' || valid(s, state))),
      annotate: (id: string, change: Annotation) => {
        patch(id, change);
        update({ ...state, records: { ...state.records, [id]: { ...state.records[id], ...change } } });
      },
    });
  }
  await act(async () => root.render(createElement(Preview)));
  return { patch, first };
}

async function click(label: string) {
  const button = [...host.querySelectorAll('button')].find(el =>
    el.getAttribute('aria-label') === label || el.textContent?.trim() === label);
  expect(button, label).toBeTruthy();
  await act(async () => button!.click());
}

async function change(selector: string, value: string) {
  const field = host.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
}

describe('standalone response management', () => {
  it('paginates, searches by ID, filters by status and resets an empty scope', async () => {
    await start('records');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(10);
    await click('下一页');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(5);
    await change('input[type="search"]', 'add-0001');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
    await change('select[aria-label="审核状态"]', 'excluded');
    expect(host.textContent).toContain('当前筛选范围暂无答卷');
    await click('重置筛选');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(10);
  });

  it('shows all items and retains original choices when manually excluding a flagged submission', async () => {
    const { first, patch } = await start('records', 'flagged');
    const snapshot = JSON.stringify(first);
    await click(first.participantId);
    const detail = host.querySelector('dialog')!;
    expect(detail.open).toBe(true);
    expect(detail.textContent).toContain('Q03-1');
    expect(detail.textContent).toContain('Q06-3');
    expect(detail.textContent).toContain('研究效率');
    expect(detail.textContent).toContain('希望了解分析的过程。');
    expect(detail.textContent).toContain('我想重读这张卡片。');
    await click('已排除');
    await change('dialog textarea', '场地测试');
    await click('保存更改');
    expect(patch).toHaveBeenCalledWith(first.id, { folderId: 'class', review: 'excluded', reason: '场地测试' });
    expect(host.querySelector('dialog')).toBeNull();
    expect(host.textContent).not.toContain(first.participantId);
    expect(JSON.stringify(first)).toBe(snapshot);
  });

  it('closes a moved record when the activity filter no longer matches', async () => {
    const { first, patch } = await start('records', undefined, true);
    await click(first.participantId);
    await change('dialog select', 'unfiled');
    await click('保存更改');
    expect(patch).toHaveBeenCalledWith(first.id, { folderId: 'unfiled', review: 'flagged', reason: '检查用时' });
    expect(host.textContent).toContain('当前筛选范围暂无答卷');
    expect(host.querySelector('dialog')).toBeNull();
  });

  it('opens incomplete submissions and discards cancelled changes', async () => {
    const { patch } = await start('records', 'in_progress');
    expect(host.querySelectorAll('tbody tr')).toHaveLength(1);
    await click('ADD-0002');
    expect(host.textContent).toContain('未作答');
    await click('已排除');
    await click('取消');
    expect(patch).not.toHaveBeenCalled();
  });

  it('separates feedback from letters and opens the associated response', async () => {
    const { first } = await start('messages');
    expect(host.textContent).not.toContain('我想重读这张卡片。');
    const tab = [...host.querySelectorAll('button')].find(el => el.textContent?.startsWith('体验反馈'))!;
    await act(async () => tab.click());
    expect(host.textContent).toContain('我想重读这张卡片。');
    expect(host.textContent).not.toContain('希望了解分析的过程。');
    await click('关联答卷');
    expect(host.querySelector('dialog')?.textContent).toContain(first.participantId);
  });

  it('keeps letter annotations linked to the same survey and out of the original text', async () => {
    const { first, patch } = await start('messages');
    await click('收藏 ' + first.participantId + ' 的留言');
    await click('仅看收藏');
    await click('标签与备注');
    await change('.rec-editor input', '可解释性，分析过程, 可解释性');
    await change('.rec-editor textarea', '访谈时可以追问');
    await click('保存标注');
    expect(patch).toHaveBeenCalledWith(first.id, { tags: ['可解释性', '分析过程'], note: '访谈时可以追问' });
    await change('input[type="search"]', '追问');
    expect(host.querySelectorAll('article')).toHaveLength(1);
    await click('关联答卷');
    expect(host.querySelector('dialog')?.textContent).toContain(first.participantId);
    await click('关闭答卷详情');
    expect(first.answers.Q09?.answerText).toBe('希望了解分析的过程。');
    await click('收藏 ' + first.participantId + ' 的留言');
    expect(host.textContent).toContain('当前筛选范围暂无留言');
  });
});
