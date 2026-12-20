import { useEffect, useRef } from 'react';
import { useGameStore } from '../../game/store';

interface Particle {
  x: number;
  y: number;
  r: number;
  speed: number;
  drift: number;
  phase: number;
  hue: 'cyan' | 'violet' | 'blue';
}

const COLORS: Record<Particle['hue'], string> = {
  cyan: '120, 235, 255',
  violet: '176, 150, 255',
  blue: '90, 160, 255',
};

export function AmbientParticles({ alert = false, density = 1 }: { alert?: boolean; density?: number }): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = useGameStore((s) => s.settings.reducedMotion);
  const alertRef = useRef(alert);
  alertRef.current = alert;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles: Particle[] = [];

    const seed = () => {
      const count = Math.round(Math.min(90, Math.max(26, (width * height) / 16000)) * density);
      particles = Array.from({ length: count }, (_, i) => {
        const r = (n: number) => {
          const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453;
          return v - Math.floor(v);
        };
        return {
          x: r(1) * width,
          y: r(2) * height,
          r: 0.8 + r(3) * 2,
          speed: 6 + r(4) * 22,
          drift: (r(5) - 0.5) * 14,
          phase: r(6) * Math.PI * 2,
          hue: i % 5 === 0 ? 'violet' : i % 3 === 0 ? 'blue' : 'cyan',
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const draw = (nowSec: number) => {
      const t = reduced ? 3 : nowSec;
      const isAlert = alertRef.current;
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        const span = height + 40;
        const y = (((p.y - t * p.speed * (isAlert ? 1.8 : 1)) % span) + span) % span - 20;
        const x = p.x + Math.sin(t * 0.4 + p.phase) * p.drift;
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 1.1 + p.phase * 3));
        const rgb = isAlert && p.hue !== 'violet' ? '255, 120, 110' : COLORS[p.hue];
        ctx.beginPath();
        ctx.fillStyle = `rgba(${rgb}, ${0.42 * tw})`;
        ctx.arc(x, y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.r > 1.8) {
          ctx.beginPath();
          ctx.fillStyle = `rgba(${rgb}, ${0.1 * tw})`;
          ctx.arc(x, y, p.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw(0);
    });
    observer.observe(canvas);
    resize();

    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      acc += dt;
      if (acc > 1 / 30) {
        draw(now / 1000);
        acc = 0;
      }
      raf = requestAnimationFrame(loop);
    };
    if (reduced) draw(0);
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [reduced, density]);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
}

export function LabEnvironment({
  alert = false,
  dim = false,
}: {
  alert?: boolean;
  dim?: boolean;
}): JSX.Element {
  const reduced = useGameStore((s) => s.settings.reducedMotion);
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-ink" aria-hidden="true">
      <div
        className={`absolute inset-0 bg-cover bg-center ${reduced ? '' : 'animate-slow-zoom'}`}
        style={{ backgroundImage: `url('${import.meta.env.BASE_URL}assets/lab-backdrop.png')`, opacity: dim ? 0.5 : 0.82 }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 46%, rgba(7, 18, 36, 0.12) 0%, rgba(5, 11, 22, 0.58) 55%, rgba(5, 11, 22, 0.94) 100%)',
        }}
      />
      <div className="grid-overlay absolute inset-0 opacity-40" />
      <AmbientParticles alert={alert} />
      <div className="scanlines absolute inset-0 opacity-60" />
      {!reduced && (
        <div
          className="absolute inset-x-0 top-0 h-40 animate-scan-move bg-gradient-to-b from-transparent via-cyanx/[0.06] to-transparent"
          style={{ filter: 'blur(1px)' }}
        />
      )}
      {alert && (
        <>
          <div
            className={`absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(255,82,99,0.22)_100%)] ${
              reduced ? '' : 'animate-pulse'
            }`}
          />
          <div
            className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-alertx/80 to-transparent ${
              reduced ? 'opacity-60' : 'animate-[scan-move_2.8s_linear_infinite]'
            }`}
          />
        </>
      )}
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-ink via-ink/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-ink via-ink/50 to-transparent" />
    </div>
  );
}
