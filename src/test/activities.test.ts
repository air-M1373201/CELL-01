import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Activities } from '../demo/Activities';
import { createSample, folderOf, loadDemo, saveWorkspace, type Workspace } from '../demo/data';
import { ymd } from '../demo/model';
import type { GameSession } from '../game/types';

// jsdom does not implement a modal top layer.
vi.mock('../demo/Shared', () => ({
  Dialog: ({ children }: { children: ReactNode }) => createElement('div', { role: 'dialog' }, children),
  FolderIcon: () => null,
}));

const descriptor = { serial: 4, at: '2026-02-13T10:00:00.000Z' };
const one = createSample(descriptor.at, descriptor.serial);
const selectFolder = vi.fn();
let host: HTMLDivElement;
let root: Root;
let workspace: Workspace;
let sessions: GameSession[];

function render() {
  function update(next: Workspace, _message: string, added?: GameSession) {
    workspace = next;
    if (added) sessions = [...sessions, added];
    render();
  }
  root.render(createElement(Activities, { workspace, sessions, update, selectFolder }));
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  workspace = {
    anchor: '2026-02-14',
    folders: [{ id: 'school', name: '校园科学节', paused: false, createdAt: descriptor.at }],
    records: { [one.id]: { folderId: 'school', review: 'flagged', note: '核对时间', tags: ['观察'] } },
    samples: [descriptor],
  };
  sessions = [one];
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(render);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  selectFolder.mockReset();
  vi.unstubAllGlobals();
  localStorage.clear();
});

function button(label: string, inside: Element = host) {
  const found = Array.from(inside.querySelectorAll('button')).find(el =>
    el.getAttribute('aria-label') === label || el.textContent?.trim() === label);
  if (!found) throw new Error('Missing control: ' + label);
  return found;
}

function click(label: string, inside?: Element) {
  act(() => button(label, inside).click());
}

function typeName(value: string) {
  const input = host.querySelector('input')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('Demo activity management', () => {
  it('creates and renames an activity while rejecting blank, duplicate and reserved names', () => {
    click('新建活动');
    for (const value of [' ', ' 校园科学节 ', '未分类', '全部活动']) {
      typeName(value);
      click('创建活动');
      expect(host.querySelector('[role="alert"]')).toBeTruthy();
      expect(workspace.folders).toHaveLength(1);
    }
    typeName('  公众开放日  ');
    click('创建活动');
    const added = workspace.folders[1];
    expect(added).toMatchObject({ name: '公众开放日', paused: false });
    click('重命名公众开放日');
    typeName('新生体验日');
    click('保存名称');
    expect(workspace.folders[1]).toEqual({ ...added, name: '新生体验日' });
    click('查看答卷', host.querySelector('[aria-label="新生体验日"]')!);
    expect(selectFolder).toHaveBeenCalledWith(added.id);
  });

  it('prevents paused entry and regenerates a new completed response on the saved local day', () => {
    click('暂停录入');
    expect(button('模拟新增答卷').disabled).toBe(true);
    click('模拟新增答卷');
    expect(sessions).toHaveLength(1);
    click('查看答卷');
    expect(selectFolder).toHaveBeenCalledWith('school');
    click('恢复录入');
    click('模拟新增答卷');
    expect(sessions).toHaveLength(2);
    const added = sessions[1];
    expect(added).toMatchObject({ status: 'completed', isDemo: true });
    expect(ymd(new Date(added.createdAt))).toBe(workspace.anchor);
    expect(ymd(new Date(added.completedAt!))).toBe(workspace.anchor);
    expect(folderOf(workspace, added.id)).toBe('school');
    expect(workspace.samples?.at(-1)?.serial).toBe(5);
    saveWorkspace(workspace);
    const restored = loadDemo();
    expect(restored.sessions.at(-1)).toEqual(added);
    expect(folderOf(restored.workspace, added.id)).toBe('school');
  });

  it('moves records to unfiled only after confirmation, retaining annotations and samples', () => {
    const before = workspace;
    click('移除校园科学节');
    click('取消');
    expect(workspace).toBe(before);
    click('移除校园科学节');
    click('确认移除');
    expect(workspace.folders).toEqual([]);
    expect(workspace.records[one.id]).toEqual({ ...before.records[one.id], folderId: 'unfiled' });
    expect(workspace.samples).toEqual([descriptor]);
    expect(sessions).toEqual([one]);
    click('查看答卷');
    expect(selectFolder).toHaveBeenCalledWith('unfiled');
  });
});
