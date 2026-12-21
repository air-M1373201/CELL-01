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
  permissionCount,
  permissionSummary,
  permissionsEqual,
  resolveCollaborationMode,
  resolveDirection,
  resolveDirectionForAnswer,
  resolveReauthPresetLabel,
} from '../game/branching';
import { REPORT_INFO_ITEMS } from '../data/questions';
import { makeSession, DEFAULT_ALLOCATION } from './helpers';

describe('权限模型', () => {
  it('三种初始协议的权限配置与正式题目一致，旧协议 D 安全回退', () => {
    expect(getInitialPermissions('A')).toEqual({ routine: false, hypothesis: false, plan: false });
    expect(getInitialPermissions('B')).toEqual({ routine: true, hypothesis: false, plan: false });
    expect(getInitialPermissions('C')).toEqual({ routine: true, hypothesis: true, plan: true });
    // 旧存档中已下线的协议 D 回退为逐次确认，不抛错
    expect(getInitialPermissions('D' as never)).toEqual({ routine: false, hypothesis: false, plan: false });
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
    expect(permissionsEqual(getInitialPermissions('A'), { routine: false, hypothesis: false, plan: false })).toBe(true);
    expect(permissionsEqual(getInitialPermissions('A'), getInitialPermissions('B'))).toBe(false);
    expect(permissionsEqual(null, getInitialPermissions('A'))).toBe(false);
    expect(clonePermissions(getInitialPermissions('C'))).not.toBe(getInitialPermissions('C'));
  });
});

describe('研究方向解析', () => {
  it('A–D 直接映射到四个研究方向，不再提供随机分配选项', () => {
    expect(resolveDirectionForAnswer('A')).toEqual({ directionId: 'disease', assignedBySystem: false });
    expect(resolveDirectionForAnswer('B')).toEqual({ directionId: 'drug', assignedBySystem: false });
    expect(resolveDirectionForAnswer('C')).toEqual({ directionId: 'personalized', assignedBySystem: false });
    expect(resolveDirectionForAnswer('D')).toEqual({ directionId: 'basic', assignedBySystem: false });
    // 已删除的 E 选项与非法选项均抛错
    expect(() => resolveDirectionForAnswer('E')).toThrow();
    expect(() => resolveDirectionForAnswer('Z')).toThrow();
  });

  it('同一选项多次解析结果完全一致', () => {
    expect(resolveDirectionForAnswer('B')).toEqual(resolveDirectionForAnswer('B'));
  });
});

describe('Q06 五问呈现顺序', () => {
  it('固定为 预测依据 → 推理过程 → 出错可能 → 专业人员审核 → 真实实验验证，多次获取一致', () => {
    const first = getQ06PresentationOrder();
    const again = getQ06PresentationOrder();
    expect(first).toEqual(['basis', 'process', 'limitations', 'human_review', 'validation']);
    expect(again).toEqual(first);
    expect(first).not.toBe(again);
    expect(REPORT_INFO_ITEMS.map((i) => i.id)).toEqual([
      'basis',
      'process',
      'limitations',
      'human_review',
      'validation',
    ]);
    expect(REPORT_INFO_ITEMS.map((i) => i.shortTitle)).toEqual([
      '预测依据',
      '推理过程',
      '出错可能',
      '专业人员审核',
      '真实实验验证',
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
