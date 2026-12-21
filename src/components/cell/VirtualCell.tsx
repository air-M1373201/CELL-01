import { useEffect, useRef } from 'react';
import type { OrganelleId } from '../../game/types';
import { useGameStore } from '../../game/store';

const RIBOSOMES = Array.from({ length: 46 }, (_, i) => {
  const golden = 2.399963;
  return {
    radius: 0.3 + ((i * 53) % 100) / 100 * 0.56,
    phase: i * golden,
    speed: 0.05 + ((i * 17) % 10) / 10 * 0.06,
    size: 0.9 + ((i * 7) % 4) * 0.45,
    violet: i % 4 === 0,
  };
});

const NUCLEUS = { x: -0.16, y: -0.05 };
const MITO = { x: 0.4, y: 0.26 };
const MITO_SMALL = { x: -0.4, y: 0.42 };
const MEMBRANE_ANCHOR = { x: 0.34, y: -0.76 };
const VERTICAL_SCALE = 0.94;

interface VirtualCellProps {
  selected?: OrganelleId | null;
  onSelect?: (id: OrganelleId) => void;
  scanning?: boolean;
  alert?: boolean;
  interactive?: boolean;
  className?: string;
}

export function VirtualCell({
  selected = null,
  onSelect,
  scanning = false,
  alert = false,
  interactive = true,
  className = '',
}: VirtualCellProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useGameStore((s) => s.settings.reducedMotion);
  const propsRef = useRef({ selected, scanning, alert, interactive, onSelect });
  propsRef.current = { selected, scanning, alert, interactive, onSelect };

  const angleRef = useRef(0.35);
  const redrawStatic = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let displayedAngle = angleRef.current;
    let scanStartedAt: number | null = null;
    const drag = { lastX: 0, lastY: 0, moved: 0, pointerId: -1 };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const metrics = () => {
      const cx = width / 2;
      const cy = height / 2;
      const R = Math.min(width, height) * 0.4;
      return { cx, cy, R };
    };

    const hitTest = (px: number, py: number): OrganelleId | null => {
      const { cx, cy, R } = metrics();
      const dx = (px - cx) / R;
      // Undo the projection used by toPt, including the last displayed frame's rotation.
      const dy = (py - cy) / (R * VERTICAL_SCALE);
      const cos = Math.cos(-displayedAngle);
      const sin = Math.sin(-displayedAngle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const distO = Math.hypot(lx, ly);
      const dNuc = Math.hypot(lx - NUCLEUS.x, ly - NUCLEUS.y);
      const dMito = Math.hypot(lx - MITO.x, (ly - MITO.y) * 0.72);
      const dMito2 = Math.hypot(lx - MITO_SMALL.x, ly - MITO_SMALL.y);
      if (dNuc < 0.3) return 'nucleus';
      if (dMito < 0.28 || dMito2 < 0.18) return 'mitochondrion';
      if (distO > 0.6 && distO < 1.08) return 'membrane';
      return null;
    };

    const draw = (nowSec: number) => {
      const { selected: sel, scanning: scan, alert: isAlert, interactive: canInteract } = propsRef.current;
      const t = reduced ? 1.1 : nowSec;
      const theta = angleRef.current + (reduced ? 0 : t * 0.025);
      displayedAngle = theta;
      const { cx, cy, R } = metrics();
      const unit = R;

      const toPt = (lx: number, ly: number) => {
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);
        const x = lx * cos - ly * sin;
        const y = (lx * sin + ly * cos) * VERTICAL_SCALE;
        return { x: cx + x * unit, y: cy + y * unit };
      };

      ctx.clearRect(0, 0, width, height);

      const membraneColor = isAlert ? '#FF6B72' : '#2FE0FF';
      const breath = 1 + Math.sin(t * (isAlert ? 5.2 : 1.5)) * (isAlert ? 0.02 : 0.012);

      // 背景光场
      const bg = ctx.createRadialGradient(cx, cy, unit * 0.1, cx, cy, unit * 1.65);
      bg.addColorStop(0, isAlert ? 'rgba(255, 82, 99, 0.16)' : 'rgba(0, 217, 255, 0.16)');
      bg.addColorStop(0.55, isAlert ? 'rgba(255, 130, 90, 0.07)' : 'rgba(67, 138, 255, 0.08)');
      bg.addColorStop(1, 'rgba(5, 11, 22, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 膜轮廓路径
      const buildMembrane = (scale: number) => {
        ctx.beginPath();
        const steps = 120;
        for (let i = 0; i <= steps; i += 1) {
          const phi = (i / steps) * Math.PI * 2;
          const wobble =
            1 +
            (isAlert ? 0.032 : 0.022) * Math.sin(3 * phi + t * 0.9) +
            0.016 * Math.sin(5 * phi - t * (isAlert ? 1.8 : 0.6));
          const r = unit * breath * scale * wobble;
          const x = cx + Math.cos(phi + theta * 0.15) * r;
          const y = cy + Math.sin(phi + theta * 0.15) * r * 0.95;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      };

      // 外发光
      ctx.save();
      ctx.shadowColor = membraneColor;
      ctx.shadowBlur = 26;
      buildMembrane(1);
      const bodyGrad = ctx.createRadialGradient(cx - unit * 0.25, cy - unit * 0.3, unit * 0.1, cx, cy, unit * 1.05);
      bodyGrad.addColorStop(0, 'rgba(67, 138, 255, 0.2)');
      bodyGrad.addColorStop(0.55, 'rgba(157, 123, 255, 0.12)');
      bodyGrad.addColorStop(0.86, 'rgba(0, 217, 255, 0.12)');
      bodyGrad.addColorStop(1, isAlert ? 'rgba(255, 82, 99, 0.24)' : 'rgba(0, 217, 255, 0.26)');
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.restore();

      buildMembrane(1);
      ctx.strokeStyle = membraneColor;
      ctx.lineWidth = Math.max(2, unit * 0.022);
      ctx.shadowColor = membraneColor;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;

      buildMembrane(0.92);
      ctx.strokeStyle = isAlert ? 'rgba(255, 180, 84, 0.45)' : 'rgba(80, 230, 255, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([unit * 0.05, unit * 0.035]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 膜上的通道蛋白小点
      for (let i = 0; i < 14; i += 1) {
        const phi = (i / 14) * Math.PI * 2 + theta * 0.15;
        const wob = 1 + 0.022 * Math.sin(3 * phi + t * 0.9);
        const x = cx + Math.cos(phi) * unit * breath * wob;
        const y = cy + Math.sin(phi) * unit * breath * wob * 0.95;
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = isAlert && i % 3 === 0 ? 'rgba(255, 180, 84, 0.95)' : 'rgba(190, 250, 255, 0.85)';
        ctx.fill();
      }

      // 内部（裁剪）
      ctx.save();
      buildMembrane(0.985);
      ctx.clip();

      // 内质网弧线
      for (let i = 0; i < 4; i += 1) {
        const nuc = toPt(NUCLEUS.x, NUCLEUS.y);
        ctx.beginPath();
        const start = theta + t * (0.08 + i * 0.015) + i * 0.9;
        ctx.arc(nuc.x, nuc.y, unit * (0.46 + i * 0.07), start, start + 1.5 - i * 0.12);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(157, 123, 255, 0.38)' : 'rgba(67, 160, 255, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 高尔基体弧带
      const golgi = toPt(0.16, -0.46);
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(golgi.x + i * 3, golgi.y + i * 5, unit * (0.16 - i * 0.018), 0.15 + theta * 0.3, 1.35 + theta * 0.3);
        ctx.strokeStyle = 'rgba(0, 217, 255, 0.4)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 线粒体
      const drawMito = (
        center: { x: number; y: number },
        rx: number,
        ry: number,
        rot: number,
        phase: number,
        highlighted: boolean,
      ) => {
        const p = toPt(center.x, center.y);
        const pulse = 1 + Math.sin(t * 2.2 + phase) * 0.05;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(rot + theta * 0.6);
        ctx.scale(rx * unit * pulse, ry * unit * pulse);
        ctx.beginPath();
        ctx.ellipse(0, 0, 1, 1, 0, 0, Math.PI * 2);
        const mg = ctx.createLinearGradient(-1, -1, 1, 1);
        mg.addColorStop(0, 'rgba(255, 206, 130, 0.96)');
        mg.addColorStop(0.55, 'rgba(255, 160, 78, 0.92)');
        mg.addColorStop(1, 'rgba(255, 110, 70, 0.82)');
        ctx.fillStyle = mg;
        ctx.shadowColor = isAlert ? '#FF5263' : '#FFB454';
        ctx.shadowBlur = highlighted ? 26 : 14;
        ctx.fill();
        ctx.shadowBlur = 0;
        if (isAlert) {
          ctx.fillStyle = `rgba(255, 82, 99, ${0.22 + 0.2 * Math.abs(Math.sin(t * 5 + phase))})`;
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(120, 50, 20, 0.55)';
        ctx.lineWidth = 0.09;
        ctx.beginPath();
        for (let i = -2; i <= 2; i += 1) {
          const x = i * 0.3;
          ctx.moveTo(x - 0.1, -0.62);
          ctx.lineTo(x + 0.12, 0);
          ctx.lineTo(x - 0.1, 0.62);
        }
        ctx.stroke();
        ctx.restore();
        if (highlighted) {
          const ringPhase = reduced ? 0.5 : (t * 0.9) % 1;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rx * unit * (1.35 + ringPhase * 0.4), ry * unit * (1.7 + ringPhase * 0.5), rot + theta * 0.6, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 214, 150, ${0.75 * (1 - ringPhase)})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      };
      drawMito(MITO, 0.24, 0.105, -0.42, 0, sel === 'mitochondrion');
      drawMito(MITO_SMALL, 0.15, 0.075, 0.55, 1.7, sel === 'mitochondrion');
      drawMito({ x: -0.28, y: 0.56 }, 0.12, 0.06, 0.2, 3.1, false);

      // 核糖体颗粒
      for (const r of RIBOSOMES) {
        const phase = r.phase + (reduced ? 0 : t * r.speed);
        const lx = Math.cos(phase) * r.radius;
        const ly = Math.sin(phase) * r.radius;
        const p = toPt(lx, ly);
        const tw = 0.5 + 0.5 * Math.sin(t * 1.8 + r.phase * 3);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r.size, 0, Math.PI * 2);
        ctx.fillStyle = r.violet ? `rgba(190, 160, 255, ${0.35 + tw * 0.45})` : `rgba(120, 235, 255, ${0.3 + tw * 0.45})`;
        ctx.fill();
      }

      // 细胞核
      const nuc = toPt(NUCLEUS.x, NUCLEUS.y);
      const nucR = unit * 0.29 * (1 + Math.sin(t * 1.3) * 0.015);
      ctx.save();
      const ng = ctx.createRadialGradient(nuc.x - nucR * 0.3, nuc.y - nucR * 0.32, nucR * 0.08, nuc.x, nuc.y, nucR);
      ng.addColorStop(0, 'rgba(238, 230, 255, 0.98)');
      ng.addColorStop(0.28, 'rgba(186, 160, 255, 0.95)');
      ng.addColorStop(0.72, 'rgba(140, 103, 255, 0.88)');
      ng.addColorStop(1, 'rgba(88, 58, 200, 0.66)');
      ctx.beginPath();
      ctx.arc(nuc.x, nuc.y, nucR, 0, Math.PI * 2);
      ctx.fillStyle = ng;
      ctx.shadowColor = isAlert ? '#FF7A8A' : '#9D7BFF';
      ctx.shadowBlur = sel === 'nucleus' ? 34 : 20;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(nuc.x, nuc.y, nucR * 0.88, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(230, 220, 255, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([nucR * 0.35, nucR * 0.22]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 染色质纹理
      ctx.beginPath();
      for (let i = 0; i <= 30; i += 1) {
        const a = (i / 30) * Math.PI * 2;
        const rr = nucR * (0.42 + 0.16 * Math.sin(a * 3 + t * 0.5));
        const x = nuc.x + Math.cos(a + theta) * rr;
        const y = nuc.y + Math.sin(a + theta) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(nuc.x + nucR * 0.18, nuc.y - nucR * 0.12, nucR * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 44, 170, 0.65)';
      ctx.fill();
      ctx.restore();

      if (sel === 'nucleus') {
        const ringPhase = reduced ? 0.5 : (t * 0.8) % 1;
        ctx.beginPath();
        ctx.arc(nuc.x, nuc.y, nucR * (1.32 + ringPhase * 0.45), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(210, 190, 255, ${0.8 * (1 - ringPhase)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Show one sweep and a shared illustrative trace only after the player starts the simulation.
      if (scan) scanStartedAt ??= nowSec;
      else scanStartedAt = null;
      const elapsed = reduced ? 0.9 : nowSec - (scanStartedAt ?? nowSec);
      if (scan && elapsed < 0.55) {
        const phase = elapsed / 0.55;
        const y = cy - unit * 1.05 + phase * unit * 2.1;
        const band = ctx.createLinearGradient(0, y - unit * 0.24, 0, y + 4);
        band.addColorStop(0, 'rgba(0, 217, 255, 0)');
        band.addColorStop(0.82, 'rgba(0, 217, 255, 0.2)');
        band.addColorStop(1, 'rgba(190, 250, 255, 0.85)');
        ctx.fillStyle = band;
        ctx.fillRect(cx - unit * 1.2, y - unit * 0.24, unit * 2.4, unit * 0.24 + 3);
        ctx.fillStyle = 'rgba(210, 252, 255, 0.95)';
        ctx.fillRect(cx - unit * 1.2, y, unit * 2.4, 1.6);
      }
      if (scan && elapsed >= 0.3) {
        const progress = Math.min(1, (elapsed - 0.3) / 0.6);
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= 80 * progress; i++) {
          const u = i / 80;
          const x = cx + unit * (u - 0.5) * 1.72;
          const spike = 0.32 * Math.exp(-Math.pow((u - 0.64) / 0.055, 2));
          const y = cy + unit * (0.05 * Math.sin(18 * u) + 0.03 * Math.sin(31 * u) - spike);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#D6FAFF';
        ctx.shadowColor = '#00D9FF';
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      if (isAlert) {
        const pulse = 0.14 + 0.12 * Math.abs(Math.sin(t * 4.2));
        ctx.fillStyle = `rgba(255, 82, 99, ${pulse})`;
        ctx.fillRect(cx - unit * 1.2, cy - unit * 1.2, unit * 2.4, unit * 2.4);
      }

      ctx.restore();

      // 膜选中高亮
      if (sel === 'membrane') {
        const anchor = toPt(MEMBRANE_ANCHOR.x, MEMBRANE_ANCHOR.y);
        const ringPhase = reduced ? 0.5 : (t * 0.8) % 1;
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, unit * (0.14 + ringPhase * 0.12), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(120, 240, 255, ${0.85 * (1 - ringPhase)})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 可交互热点标记
      if (canInteract) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
        const marks: { lx: number; ly: number; id: OrganelleId; label: string; color: string }[] = [
          { lx: NUCLEUS.x, ly: NUCLEUS.y, id: 'nucleus', label: '细胞核', color: '#D7C8FF' },
          { lx: MITO.x, ly: MITO.y, id: 'mitochondrion', label: '线粒体', color: '#FFD08A' },
          { lx: MEMBRANE_ANCHOR.x, ly: MEMBRANE_ANCHOR.y, id: 'membrane', label: '细胞膜', color: '#8FEBFF' },
        ];
        for (const m of marks) {
          const p = toPt(m.lx, m.ly);
          const active = sel === m.id;
          const r = unit * (0.055 + pulse * 0.014) * (active ? 1.25 : 1);
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.strokeStyle = active ? '#FFFFFF' : m.color;
          ctx.lineWidth = active ? 2.4 : 1.6;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = active ? '#FFFFFF' : m.color;
          ctx.fill();
          ctx.font = `600 ${Math.max(11, Math.round(unit * 0.062))}px "Noto Sans SC", "Microsoft YaHei", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = active ? '#FFFFFF' : 'rgba(230, 241, 255, 0.86)';
          ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
          ctx.shadowBlur = 6;
          ctx.fillText(m.label, p.x, p.y - r - 7);
          ctx.shadowBlur = 0;
        }
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!propsRef.current.interactive || drag.pointerId !== -1 || event.button !== 0) return;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      drag.moved = 0;
      drag.pointerId = event.pointerId;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== drag.pointerId) return;
      const dx = event.clientX - drag.lastX;
      drag.moved += Math.hypot(dx, event.clientY - drag.lastY);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      angleRef.current += dx * 0.011;
      redrawStatic.current?.();
    };

    const finishDrag = (event: PointerEvent) => {
      if (event.pointerId !== drag.pointerId) return;
      drag.pointerId = -1;
      canvas.style.cursor = propsRef.current.interactive ? 'grab' : 'default';
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // ignore
      }
      const distance = drag.moved + Math.hypot(event.clientX - drag.lastX, event.clientY - drag.lastY);
      if (distance < 6 && event.type === 'pointerup') {
        const rect = canvas.getBoundingClientRect();
        const hit = hitTest(event.clientX - rect.left, event.clientY - rect.top);
        if (hit) propsRef.current.onSelect?.(hit);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', finishDrag);
    canvas.addEventListener('pointercancel', finishDrag);
    canvas.addEventListener('lostpointercapture', finishDrag);
    canvas.style.cursor = interactive ? 'grab' : 'default';

    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw(1.1);
    });
    observer.observe(canvas);
    resize();

    let raf = 0;
    const loop = (now: number) => {
      draw(now / 1000);
      raf = requestAnimationFrame(loop);
    };
    if (reduced) redrawStatic.current = () => draw(1.1);
    else raf = requestAnimationFrame(loop);

    return () => {
      redrawStatic.current = null;
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', finishDrag);
      canvas.removeEventListener('pointercancel', finishDrag);
      canvas.removeEventListener('lostpointercapture', finishDrag);
    };
  }, [reduced, interactive]);

  // Reduced motion skips the animation loop, but selections and direct manipulation still update.
  useEffect(() => {
    redrawStatic.current?.();
  }, [reduced, interactive, selected, scanning, alert]);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-full w-full touch-none select-none ${className}`}
      role={interactive ? 'img' : undefined}
      aria-label={interactive ? '可拖拽旋转的虚拟细胞模型，发光热点可点击查看细胞核、线粒体与细胞膜' : '虚拟细胞模型'}
    />
  );
}
