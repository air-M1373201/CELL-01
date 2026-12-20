import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSubmitGuard } from '../components/interactions/parts';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// 回归：Q06 使用 { stay: true } 提交后组件不卸载，guard 成功路径必须复位 submitting，
// 否则锁定报告页的「继续研究」会永久 loading 且点击被 `if (submitting) return` 吞掉。
describe('useSubmitGuard', () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    const r = root;
    act(() => r?.unmount());
    container?.remove();
    root = null;
    container = null;
  });

  const mountGuard = () => {
    const ref: { current: ReturnType<typeof useSubmitGuard> | null } = { current: null };
    function Harness() {
      ref.current = useSubmitGuard();
      return null;
    }
    act(() => root!.render(createElement(Harness)));
    return () => ref.current as ReturnType<typeof useSubmitGuard>;
  };

  it('成功执行后复位 submitting，同一实例内可连续执行第二次 guard（提交后继续研究）', async () => {
    const get = mountGuard();
    const calls: string[] = [];

    await act(async () => {
      await get().guard(async () => {
        await Promise.resolve();
        calls.push('submit');
      });
    });
    expect(calls).toEqual(['submit']);
    expect(get().submitting).toBe(false);
    expect(get().error).toBeNull();

    await act(async () => {
      await get().guard(async () => {
        await Promise.resolve();
        calls.push('continue');
      });
    });
    expect(calls).toEqual(['submit', 'continue']);
    expect(get().submitting).toBe(false);
  });

  it('异常时记录错误并复位 submitting，可再次尝试', async () => {
    const get = mountGuard();
    const calls: string[] = [];

    await act(async () => {
      await get().guard(async () => {
        throw new Error('保存失败');
      });
    });
    expect(get().error).toBe('保存失败');
    expect(get().submitting).toBe(false);

    await act(async () => {
      await get().guard(async () => {
        calls.push('retry');
      });
    });
    expect(calls).toEqual(['retry']);
    expect(get().error).toBeNull();
    expect(get().submitting).toBe(false);
  });

  it('执行期间 submitting 为 true 且重复调用被忽略', async () => {
    const get = mountGuard();
    const calls: string[] = [];
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    let first: Promise<void> = Promise.resolve();
    await act(async () => {
      first = get().guard(async () => {
        calls.push('first');
        await gate;
        calls.push('first-done');
      });
      await Promise.resolve();
    });
    expect(get().submitting).toBe(true);

    await act(async () => {
      await get().guard(async () => {
        calls.push('second');
      });
    });
    expect(calls).toEqual(['first']);

    await act(async () => {
      release();
      await first;
    });
    expect(calls).toEqual(['first', 'first-done']);
    expect(get().submitting).toBe(false);
  });
});
