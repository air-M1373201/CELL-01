import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VirtualCell } from '../components/cell/VirtualCell';
import type { OrganelleId } from '../game/types';

const settings = { reducedMotion: false };
vi.mock('../game/store', () => ({
  useGameStore: (selector: (state: { settings: typeof settings }) => unknown) => selector({ settings }),
}));

let root: Root;
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderModel(reducedMotion: boolean) {
  settings.reducedMotion = reducedMotion;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const requestFrame = vi.fn((_callback: FrameRequestCallback) => 1);
  vi.stubGlobal('requestAnimationFrame', requestFrame);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());

  // Read marker positions directly from the drawing commands rather than reusing hit-test math.
  type Point = { x: number; y: number };
  const markers = new Map<string, Point>();
  let lastPoint: Point;
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const context = {
    beginPath: noop, clearRect: noop, clip: noop, closePath: noop, ellipse: noop, fill: noop,
    fillRect: vi.fn(), lineTo: vi.fn(), moveTo: noop, restore: noop, rotate: noop, save: noop,
    setLineDash: noop, setTransform: noop, stroke: noop, translate: noop,
    createLinearGradient: gradient, createRadialGradient: gradient, scale: vi.fn(),
    arc(x: number, y: number) { lastPoint = { x, y }; },
    fillText(label: string) { markers.set(label, lastPoint); },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 500, 500));
  const container = document.createElement('div');
  root = createRoot(container);
  const onSelect = vi.fn();
  const render = (selected: OrganelleId | null, scanning = false) => {
    act(() => root.render(createElement(VirtualCell, { selected, scanning, interactive: !scanning, onSelect })));
  };
  render(null);
  const canvas = container.querySelector('canvas')!;
  canvas.setPointerCapture = vi.fn();
  canvas.releasePointerCapture = vi.fn();

  function pointer(type: string, { x, y }: Point) {
    const event = new MouseEvent(type, { clientX: x, clientY: y });
    canvas.dispatchEvent(Object.assign(event, { pointerId: 1 }));
  }

  function clickMarker(label: string) {
    const position = markers.get(label)!;
    pointer('pointerdown', position);
    pointer('pointerup', position);
  }

  return { onSelect, markers, clickMarker, pointer, requestFrame, render, context };
}

describe('Virtual cell observation', () => {
  it('selects the visible organelles after time-based rotation', () => {
    const { requestFrame, clickMarker, onSelect, context } = renderModel(false);
    requestFrame.mock.calls[0][0](65_000);
    clickMarker('线粒体');
    clickMarker('细胞核');
    clickMarker('细胞膜');
    expect(onSelect.mock.calls).toEqual([['mitochondrion'], ['nucleus'], ['membrane']]);
    // A mitochondrion must occupy part of the cell radius, not a fraction of a pixel.
    expect(context.scale.mock.calls[0][0]).toBeGreaterThan(20);
  });

  it('keeps drag, tap and selection redraws working without an animation loop', () => {
    const { requestFrame, markers, pointer, clickMarker, onSelect, render } = renderModel(true);
    const before = markers.get('线粒体')!;
    pointer('pointerdown', { x: 150, y: 250 });
    pointer('pointermove', { x: 250, y: 250 });
    pointer('pointerup', { x: 250, y: 250 });
    expect(onSelect).not.toHaveBeenCalled();
    expect(markers.get('线粒体')).not.toEqual(before);
    clickMarker('线粒体');
    expect(onSelect).toHaveBeenCalledWith('mitochondrion');
    markers.clear();
    render('mitochondrion');
    expect(markers.has('线粒体')).toBe(true);
    expect(requestFrame).not.toHaveBeenCalled();
  });

  it('sweeps once on start and then leaves a signal trace', () => {
    const { requestFrame, context, render } = renderModel(false);
    const frame = (time: number) => {
      context.fillRect.mockClear();
      context.lineTo.mockClear();
      requestFrame.mock.calls.at(-1)![0](time);
      return { lines: context.lineTo.mock.calls.length, fills: context.fillRect.mock.calls.length };
    };
    const before = frame(31_000);
    render(null, true);
    const during = frame(34_500);
    expect(during.fills).toBeGreaterThan(before.fills);
    const after = frame(35_450);
    expect(after.fills).toBe(before.fills);
    expect(after.lines).toBeGreaterThan(before.lines);
    expect(frame(38_400)).toEqual(after);
  });
});
