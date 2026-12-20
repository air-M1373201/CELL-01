import { useEffect, useRef } from 'react';
import type { CellState } from '../../game/types';
import { useGameStore } from '../../game/store';

interface Palette {
  primary: string;
  secondary: string;
  highlight: string;
  glow: string;
}

const PALETTES: Record<CellState, Palette> = {
  idle: { primary: '#00D9FF', secondary: '#438AFF', highlight: '#C8F7FF', glow: '0, 217, 255' },
  talking: { primary: '#2FE3FF', secondary: '#438AFF', highlight: '#E0FBFF', glow: '0, 217, 255' },
  thinking: { primary: '#7FD8FF', secondary: '#9D7BFF', highlight: '#EFE6FF', glow: '110, 170, 255' },
  analyzing: { primary: '#00E5FF', secondary: '#2F7BFF', highlight: '#D6FAFF', glow: '0, 217, 255' },
  alert: { primary: '#FF5263', secondary: '#FF9D4D', highlight: '#FFE0D6', glow: '255, 82, 99' },
  complete: { primary: '#4CEBFF', secondary: '#9D7BFF', highlight: '#FFFFFF', glow: '90, 225, 255' },
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface OrbitParticle {
  phase: number;
  radiusFactor: number;
  speed: number;
  size: number;
  flat: number;
  tilt: number;
  color: 'primary' | 'secondary' | 'highlight';
}

const PARTICLES: OrbitParticle[] = Array.from({ length: 34 }, (_, i) => {
  const golden = 2.399963;
  return {
    phase: i * golden,
    radiusFactor: 0.44 + ((i * 37) % 100) / 100 * 0.42,
    speed: 0.18 + ((i * 13) % 10) / 10 * 0.5,
    size: 1.2 + ((i * 7) % 5) * 0.45,
    flat: 0.26 + ((i * 11) % 5) * 0.07,
    tilt: ((i * 29) % 60 - 30) * (Math.PI / 180),
    color: i % 5 === 0 ? 'highlight' : i % 3 === 0 ? 'secondary' : 'primary',
  };
});

export function CELL01Core({
  state,
  condense = 1,
  className = '',
}: {
  state: CellState;
  condense?: number;
  className?: string;
}): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const condenseRef = useRef(condense);
  const reduced = useGameStore((s) => s.settings.reducedMotion);

  stateRef.current = state;
  condenseRef.current = condense;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw(performance.now() / 1000);
    });
    observer.observe(canvas);
    resize();

    let raf = 0;
    let lastTime = performance.now();

    const draw = (nowSec: number) => {
      const st = stateRef.current;
      const palette = PALETTES[st];
      const t = reduced ? 2.4 : nowSec;
      const ease = reduced ? 1 : 1 - Math.pow(1 - clamp01(condenseRef.current), 3);
      const cx = width / 2;
      const cy = height / 2;
      const R = Math.min(width, height) * 0.5;
      const breathRate = st === 'talking' ? 2.6 : st === 'alert' ? 6 : st === 'complete' ? 1.9 : 1.25;
      const breath = 1 + Math.sin(t * breathRate) * (st === 'alert' ? 0.05 : 0.035);

      ctx.clearRect(0, 0, width, height);
      if (ease <= 0.001) return;

      const orbitSpeed = st === 'thinking' ? 2.6 : st === 'analyzing' ? 1.9 : st === 'alert' ? 3.4 : st === 'talking' ? 1.25 : st === 'complete' ? 1.1 : 0.7;

      const ellipsePoint = (radius: number, rotation: number, phase: number, flat: number) => {
        const ex = Math.cos(phase) * radius;
        const ey = Math.sin(phase) * radius * flat;
        return {
          x: cx + ex * Math.cos(rotation) - ey * Math.sin(rotation),
          y: cy + ex * Math.sin(rotation) + ey * Math.cos(rotation),
        };
      };

      // 外部光晕
      const halo = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R);
      halo.addColorStop(0, `rgba(${palette.glow}, ${0.26 * ease})`);
      halo.addColorStop(0.42, `rgba(${palette.glow}, ${0.1 * ease})`);
      halo.addColorStop(1, `rgba(${palette.glow}, 0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      const coreR = R * 0.27 * breath * (st === 'thinking' ? 0.94 : 1) * ease;

      // 三条轨道环
      const drawRing = (radius: number, rotation: number, alpha: number, lineWidth: number, dash: number[] = [], flat = 0.36) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.scale(1, flat);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(palette.primary, alpha);
        ctx.lineWidth = lineWidth;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      };

      const ring1Rot = t * 0.22 * orbitSpeed * 0.4 + 0.4;
      const ring2Rot = -t * 0.18 * orbitSpeed * 0.4 - 0.7;
      const ring3Rot = 0.12;
      drawRing(R * 0.86, ring3Rot, 0.12 * ease, 1.2, [2, 10], 0.22);
      drawRing(R * 0.66, ring1Rot, 0.42 * ease, 1.4, [], 0.34);
      drawRing(R * 0.48, ring2Rot, 0.3 * ease, 1.1, [10, 14], 0.48);

      // 轨道上的弧形高光
      const arcRunner = (radius: number, rotation: number, flat: number, phase: number, length: number, alpha: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rotation);
        ctx.scale(1, flat);
        ctx.beginPath();
        ctx.arc(0, 0, radius, phase, phase + length);
        ctx.strokeStyle = rgba(palette.highlight, alpha);
        ctx.lineWidth = 2;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      };
      arcRunner(R * 0.66, ring1Rot, 0.34, t * 0.5 * orbitSpeed, 0.9, 0.85 * ease);
      arcRunner(R * 0.48, ring2Rot, 0.48, -t * 0.7 * orbitSpeed, 0.7, 0.6 * ease);
      if (st === 'alert') {
        arcRunner(R * 0.76, ring1Rot * 1.8, 0.3, t * 2.2, 0.5, 0.7 * ease);
      }

      // 粒子
      ctx.save();
      for (const p of PARTICLES) {
        const radius = R * p.radiusFactor * (0.25 + 0.75 * ease);
        const rot = p.tilt + Math.sin(t * 0.15 * orbitSpeed + p.phase) * 0.25;
        const phase = p.phase + t * p.speed * orbitSpeed;
        const pt = ellipsePoint(radius, rot, phase, p.flat);
        const twinkle = 0.55 + 0.45 * Math.sin(t * (1.4 + p.speed) + p.phase * 2);
        const color = p.color === 'secondary' ? palette.secondary : p.color === 'highlight' ? palette.highlight : palette.primary;
        const baseAlpha = (st === 'alert' ? 0.85 : 0.75) * ease * (0.45 + twinkle * 0.55);
        const size = p.size * (1 + twinkle * 0.35);
        ctx.beginPath();
        ctx.fillStyle = rgba(color, baseAlpha * 0.25);
        ctx.arc(pt.x, pt.y, size * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = rgba(color, baseAlpha);
        ctx.arc(pt.x, pt.y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 凝聚阶段的汇聚光束
      if (ease < 0.99 && !reduced) {
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2 + t * 0.6;
          const outer = R * (0.98 - 0.25 * ((t * 1.3 + i * 0.37) % 1));
          const inner = coreR * 1.4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer * 0.55);
          ctx.lineTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner * 0.55);
          ctx.strokeStyle = rgba(palette.highlight, 0.28 * (1 - ease));
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // 核心球体
      ctx.save();
      if (st === 'alert') {
        const jitterX = Math.sin(t * 41) * R * 0.008;
        const jitterY = Math.cos(t * 37) * R * 0.006;
        ctx.translate(jitterX, jitterY);
      }
      const coreAlpha = st === 'alert' ? 0.84 + 0.16 * Math.abs(Math.sin(t * 15)) : 1;
      ctx.globalAlpha = ease * coreAlpha;

      const grad = ctx.createRadialGradient(cx - coreR * 0.32, cy - coreR * 0.34, coreR * 0.05, cx, cy, coreR);
      grad.addColorStop(0, rgba(palette.highlight, 0.98));
      grad.addColorStop(0.28, rgba(palette.primary, 0.92));
      grad.addColorStop(0.68, rgba(palette.secondary, 0.72));
      grad.addColorStop(1, rgba(palette.secondary, 0.08));
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.shadowColor = palette.primary;
      ctx.shadowBlur = R * 0.18;
      ctx.fill();
      ctx.shadowBlur = 0;

      // 内部光圈
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 0.8, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(palette.highlight, 0.4);
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35 * orbitSpeed);
      ctx.setLineDash([coreR * 0.34, coreR * 0.22]);
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 0.62, 0, Math.PI * 2);
      ctx.strokeStyle = rgba('#FFFFFF', 0.55);
      ctx.lineWidth = Math.max(1.2, R * 0.007);
      ctx.stroke();
      ctx.restore();

      // 内部能量弧
      for (let i = 0; i < 3; i += 1) {
        const phase = -t * (0.5 + i * 0.23) * orbitSpeed + i * 2.1;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * (0.44 + i * 0.11), phase, phase + 1.1);
        ctx.strokeStyle = rgba(palette.highlight, 0.6 - i * 0.12);
        ctx.lineWidth = Math.max(1.4, R * 0.008);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // 镜面高光
      ctx.beginPath();
      ctx.ellipse(cx - coreR * 0.34, cy - coreR * 0.4, coreR * 0.26, coreR * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.fill();

      // 状态专属细节
      if (st === 'talking') {
        for (let i = 0; i < 2; i += 1) {
          const phase = (t * 0.85 + i * 0.5) % 1;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * (1.15 + phase * 0.55), 0, Math.PI * 2);
          ctx.strokeStyle = rgba(palette.highlight, (1 - phase) * 0.42);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      if (st === 'thinking') {
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * Math.PI * 2 + t * 1.4;
          const r1 = coreR * 1.2;
          const r2 = coreR * (1.3 + 0.06 * Math.sin(t * 8 + i));
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          ctx.strokeStyle = rgba(palette.secondary, 0.75);
          ctx.lineWidth = 1.6;
          ctx.stroke();
          if (i % 3 === 0) {
            ctx.beginPath();
            ctx.arc(Math.cos(a) * coreR * 1.56, Math.sin(a) * coreR * 1.56, 2.2, 0, Math.PI * 2);
            ctx.fillStyle = rgba(palette.highlight, 0.95);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      if (st === 'analyzing') {
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * 0.98, 0, Math.PI * 2);
        ctx.clip();
        const sweepY = cy + Math.sin(t * 2.1) * coreR * 0.82;
        const sweep = ctx.createLinearGradient(cx - coreR, 0, cx + coreR, 0);
        sweep.addColorStop(0, rgba(palette.highlight, 0));
        sweep.addColorStop(0.5, rgba(palette.highlight, 0.85));
        sweep.addColorStop(1, rgba(palette.highlight, 0));
        ctx.fillStyle = sweep;
        ctx.fillRect(cx - coreR, sweepY - 1.3, coreR * 2, 2.6);
        ctx.globalAlpha *= 0.22;
        ctx.fillRect(cx - coreR, sweepY - 3, coreR * 2, 6);
        ctx.restore();

        // 汇入的数据线
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + 0.4;
          const phase = (t * 1.5 + i * 0.31) % 1;
          const rOuter = R * 0.86;
          const rInner = coreR * 1.25;
          const rr = rOuter - (rOuter - rInner) * phase;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.6;
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, Math.PI * 2);
          ctx.fillStyle = rgba(palette.highlight, (1 - phase) * 0.9);
          ctx.fill();
        }
      }

      if (st === 'complete') {
        for (let i = 0; i < 3; i += 1) {
          const phase = (t * 0.6 + i / 3) % 1;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR * 1.18 + phase * R * 0.72, 0, Math.PI * 2);
          ctx.strokeStyle = rgba(i === 1 ? palette.secondary : palette.primary, (1 - phase) * 0.5);
          ctx.lineWidth = 2 - phase;
          ctx.stroke();
        }
        for (let i = 0; i < 10; i += 1) {
          const a = (i / 10) * Math.PI * 2 + Math.sin(t * 0.3 + i) * 0.4;
          const tw = (Math.sin(t * 2.4 + i * 1.7) + 1) / 2;
          const rr = coreR * (1.55 + (i % 3) * 0.35);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 1.2 + tw * 1.3, 0, Math.PI * 2);
          ctx.fillStyle = rgba(palette.highlight, 0.25 + tw * 0.6);
          ctx.fill();
        }
      }

      if (st === 'alert') {
        ctx.restore();
        ctx.save();
        for (let i = 0; i < 3; i += 1) {
          const yBand = cy + Math.sin(t * (9 + i * 3.1) + i * 2.2) * coreR * 0.85;
          const bandW = coreR * (1.5 + 0.35 * Math.sin(t * 17 + i));
          ctx.fillStyle = rgba(i === 0 ? '#FF5263' : '#FFB454', 0.22);
          ctx.fillRect(cx - bandW / 2 + Math.sin(t * 23 + i) * coreR * 0.2, yBand, bandW, 2.4);
        }
        ctx.restore();
      } else {
        ctx.restore();
      }
      ctx.restore();
    };

    const loop = (now: number) => {
      const sec = now / 1000;
      lastTime = sec;
      draw(sec);
      raf = requestAnimationFrame(loop);
    };

    if (reduced) {
      draw(performance.now() / 1000);
    } else {
      raf = requestAnimationFrame(loop);
    }
    void lastTime;

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className={`block h-full w-full ${className}`} aria-hidden="true" />;
}
