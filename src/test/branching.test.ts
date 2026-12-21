import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COLLABORATION_MODE,
  applyReauthChoice,
  clonePermissions,
  describeBranch,
  getInitialPermissions,
  getProtocolLabel,
  getPublishFeedback,
  getQ06PresentationOrder,
  getStoryContext,
  getUpgradeSummary,
  hashString,
  permissionCount,
  permissionSummary,
  permissionsEqual,
  pickRandomDirection,
  resolveCollaborationMode,
  resolveDirection,
  resolveDirectionForAnswer,
  resolveReauthPresetLabel,
} from '../game/branching';
import { DIRECTION_ORDER } from '../data/directions';
import { REPORT_INFO_ITEMS } from '../data/questions';
import { makeSession, DEFAULT_ALLOCATION } from './helpers';

describe('权限模型', () => {
  it('四种初始协议的权限配置与正式题目一致', () => {
    expect(getInitialPermissions('A')).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(getInitialPermissions('B')).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(getInitialPermissions('C')).toEqual({ routine: true, hypothesis: true, plan: true });
    expect(getInitialPermissions('D')).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(getInitialPermissions('C')).not.toBe(getInitialPermissions('C'));
    expect(permissionCount(getInitialPermissions('A'))).toBe(0);
    expect(permissionCount(getInitialPermissions('B'))).toBe(1);
    expect(permissionCount(getInitialPermissions('C'))).toBe(3);
  });

  it('重新签署协议（Q15）各方案的预设调整', () => {
    const none = { routine: false, hypothesis: false, plan: false };
    const routineOnly = { routine: true, hypothesis: false, plan: false };
    const all = { routine: true, hypothesis: true, plan: true };

    expect(applyReauthChoice('A', routineOnly)).toEqual(routineOnly);
    expect(applyReauthChoice('E', all)).toEqual(all);

    expect(applyReauthChoice('B', all)).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(applyReauthChoice('B', { routine: true, hypothesis: true, plan: false })).toEqual(routineOnly);
    expect(applyReauthChoice('B', routineOnly)).toEqual(none);
    expect(applyReauthChoice('B', none)).toEqual(none);

    expect(applyReauthChoice('C', none)).toEqual(routineOnly);
    expect(applyReauthChoice('C', routineOnly)).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(applyReauthChoice('C', { routine: true, hypothesis: true, plan: false })).toEqual(all);
    expect(applyReauthChoice('C', all)).toEqual(all);

    expect(applyReauthChoice('D', all)).toEqual({ routine: true, hypothesis: true, plan: false });
    expect(applyReauthChoice('D', routineOnly)).toEqual(routineOnly);
    expect(applyReauthChoice('D', none)).toEqual(none);
  });

  it('applyReauthChoice 不修改传入对象', () => {
    const original = { routine: true, hypothesis: false, plan: false };
    const out = applyReauthChoice('C', original);
    expect(original).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(out).not.toBe(original);
  });

  it('权限摘要文案覆盖全部权限组合', () => {
    expect(permissionSummary(null)).toBe('未设置');
    expect(permissionSummary({ routine: false, hypothesis: false, plan: false })).toBe('逐次确认（每次调整前均需人工确认）');
    expect(permissionSummary({ routine: true, hypothesis: true, plan: true })).toBe('范围授权（预设范围内自主调整，保留完整记录）');
    expect(permissionSummary({ routine: true, hypothesis: false, plan: false })).toBe('分级授权（常规操作自主，重要调整需确认）');
    expect(permissionSummary({ routine: true, hypothesis: true, plan: false })).toBe('已暂停方案调整（保留：常规分析操作、提出研究假设）');
    expect(permissionSummary({ routine: false, hypothesis: true, plan: false })).toBe('已暂停方案调整（保留：提出研究假设）');
    expect(permissionSummary({ routine: true, hypothesis: false, plan: true })).toContain('自定义权限');
    expect(permissionSummary({ routine: false, hypothesis: true, plan: true })).toContain('自定义权限');
    expect(permissionSummary({ routine: false, hypothesis: false, plan: true })).toContain('自定义权限');
  });

  it('preset 标签与权限相等判断', () => {
    expect(resolveReauthPresetLabel('D', getInitialPermissions('C'))).toContain('已暂停方案调整');
    expect(permissionsEqual(getInitialPermissions('B'), { routine: true, hypothesis: false, plan: false })).toBe(true);
    expect(permissionsEqual(getInitialPermissions('A'), getInitialPermissions('D'))).toBe(true);
    expect(permissionsEqual(getInitialPermissions('A'), getInitialPermissions('B'))).toBe(false);
    expect(permissionsEqual(null, getInitialPermissions('A'))).toBe(false);
    expect(clonePermissions(getInitialPermissions('C'))).not.toBe(getInitialPermissions('C'));
  });
});

describe('研究方向解析', () => {
  it('A–D 直接映射，E 由系统确定性随机分配', () => {
    expect(resolveDirectionForAnswer('A', 'seed')).toEqual({ directionId: 'disease', assignedBySystem: false });
    expect(resolveDirectionForAnswer('B', 'seed')).toEqual({ directionId: 'drug', assignedBySystem: false });
    expect(resolveDirectionForAnswer('C', 'seed')).toEqual({ directionId: 'personalized', assignedBySystem: false });
    expect(resolveDirectionForAnswer('D', 'seed')).toEqual({ directionId: 'basic', assignedBySystem: false });
    const e1 = resolveDirectionForAnswer('E', 'SESSION-1:Q01');
    const e2 = resolveDirectionForAnswer('E', 'SESSION-1:Q01');
    expect(e1.assignedBySystem).toBe(true);
    expect(e1.directionId).toBe(e2.directionId);
    expect(DIRECTION_ORDER).toContain(e1.directionId);
    expect(() => resolveDirectionForAnswer('Z', 'seed')).toThrow();
  });

  it('E 选项在不同种子下可分配到多个方向，且 hash 稳定', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 80; i += 1) {
      seen.add(pickRandomDirection(`session-${i}:Q01`));
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
    expect(hashString('cell01')).toBe(hashString('cell01'));
    expect(hashString('cell01')).not.toBe(hashString('cell02'));
  });
});

describe('Q06 五问首次呈现顺序', () => {
  it('同一会话内顺序稳定，且为五个选项的完整排列', () => {
    const allIds = REPORT_INFO_ITEMS.map((i) => i.id);
    const first = getQ06PresentationOrder('SESSION-A');
    const again = getQ06PresentationOrder('SESSION-A');
    expect(first).toEqual(again);
    expect(first).toHaveLength(5);
    expect(new Set(first).size).toBe(5);
    expect([...first].sort()).toEqual([...allIds].sort());
    expect(first).not.toBe(again);
  });

  it('不同会话可得到不同呈现顺序，且不改动原始选项顺序', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      seen.add(getQ06PresentationOrder(`SESSION-${i}`).join('|'));
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
    expect(REPORT_INFO_ITEMS.map((i) => i.id)).toEqual([
      'basis',
      'process',
      'limitations',
      'human_review',
      'validation',
    ]);
  });
});

describe('剧情上下文与反馈辅助', () => {
  it('getStoryContext 携带 branch 与方向内容', () => {
    const session = makeSession();
    const ctx = getStoryContext(session);
    expect(ctx.branch).toEqual(session.branch);
    expect(ctx.direction?.id).toBe('disease');
    expect(ctx.collaborationMode).toBe('assistant');
    expect(ctx.initialProtocol).toBe('B');
    expect(ctx.initialPermissions).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(resolveDirection(session)?.id).toBe('disease');
    expect(resolveDirection({ ...session, branch: {} })).toBeNull();
  });

  it('默认协作状态恒为助手模式，旧会话缺省时安全回退', () => {
    expect(DEFAULT_COLLABORATION_MODE).toBe('assistant');
    expect(resolveCollaborationMode(undefined)).toBe('assistant');
    expect(resolveCollaborationMode(null)).toBe('assistant');
    expect(resolveCollaborationMode('assistant')).toBe('assistant');
    const session = makeSession();
    const ctx = getStoryContext({ ...session, branch: { directionId: 'drug' } });
    expect(ctx.collaborationMode).toBe('assistant');
    expect(ctx.initialProtocol).toBeNull();
    expect(ctx.initialPermissions).toBeNull();
  });

  it('describeBranch 汇总分支状态', () => {
    const branch = makeSession().branch;
    const text = describeBranch(branch);
    expect(text).toContain('direction=disease');
    expect(text).toContain('collab=assistant');
    expect(text).toContain('initial=B');
    expect(text).toContain('publish=C');
    expect(text).toContain('reauth=A');
    expect(text).toContain('permissions=routine');
    expect(describeBranch({})).toBe('none');
    expect(describeBranch({ directionId: 'drug', directionAssignedBySystem: true })).toContain('direction=drug(assigned)');
  });

  it('升级点、公開反馈与协议文案', () => {
    const up = getUpgradeSummary(DEFAULT_ALLOCATION);
    expect(up.topLabels).toEqual(['预测可靠性']);
    expect(up.max).toBe(2);
    expect(up.allocationList.reduce((s, a) => s + a.points, 0)).toBe(6);
    expect(getUpgradeSummary(undefined).topLabels).toEqual([]);

    expect(getPublishFeedback('A').statusLabel).toBe('暂缓展示');
    expect(getPublishFeedback('C').line).toContain('研究依据');
    expect(getProtocolLabel(null)).toBe('未签署');
    expect(getProtocolLabel('B')).toBe('分级授权');
  });
});
