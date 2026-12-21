import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CELL01Core } from '../cell/CELL01Core';
import { HoloButton } from '../ui/Holo';
import { useGameStore } from '../../game/store';
import { useSfx } from '../../hooks/useSfx';
import { playSfx } from '../../services/sound';

const LOG_LINES: { at: number; tag: string; text: string; status: 'OK' | 'WAIT' | 'LINKED' | 'READY' }[] = [
  { at: 0.06, tag: 'BIO-LINK', text: '实验室环境初始化完成', status: 'OK' },
  { at: 0.2, tag: 'MODEL', text: '载入虚拟细胞模型 v0.9-sim', status: 'OK' },
  { at: 0.36, tag: 'AGENT', text: '唤醒 AI Agent 核心 CELL-01', status: 'OK' },
  { at: 0.52, tag: 'PROTOCOL', text: '科研协作协议 · 待签署', status: 'WAIT' },
  { at: 0.68, tag: 'HOLO-LINK', text: '建立全息接入连接', status: 'LINKED' },
  { at: 0.84, tag: 'RESEARCHER', text: '等待科研探索员接入', status: 'READY' },
];

export function BootSequence({ onDone }: { onDone: () => void }): JSX.Element {
  const reducedMotion = useGameStore((s) => s.settings.reducedMotion);
  const sound = useGameStore((s) => s.settings.sound);
  const sfx = useSfx();
  const [progress, setProgress] = useState(0);
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [onDone]);

  useEffect(() => {
    playSfx('boot', sound);
    // 启动音效只在挂载时触发一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const duration = reducedMotion ? 1200 : 3800;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setProgress(p);
      if (p >= 1) {
        sfx('confirm');
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, finish, sfx]);

  const skip = () => {
    sfx('advance');
    finish();
  };

  const totalSeconds = reducedMotion ? 1.2 : 3.8;
  const visibleLogs = LOG_LINES.filter((l) => progress >= l.at);

  return (
    <motion.div
      className="fixed inset-0 z-[95] flex flex-col bg-ink"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      role="dialog"
      aria-modal="true"
      aria-label="实验室系统启动"
    >
      <div className="pointer-events-none absolute inset-0 grid-overlay opacity-40" />
      <div className="pointer-events-none absolute inset-0 scanlines opacity-60" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(0,217,255,0.12),transparent_58%)]" />

      <div className="relative z-10 mx-auto flex h-full w-full max-w-4xl flex-col items-center justify-center px-5 py-6">
        <div className="hud-kicker text-[12px] sm:text-[13px]">BOOT SEQUENCE // 实验室系统启动</div>

        <div className="relative mt-2 aspect-square w-[50vw] max-w-[280px] sm:max-w-[320px]">
          <div className="absolute inset-[6%] rounded-full border border-cyanx/10" />
          <CELL01Core
            state={progress < 0.88 ? 'thinking' : 'talking'}
            condense={0.25 + progress * 0.75}
            className="absolute inset-0 h-full w-full"
          />
        </div>

        <div className="mt-2 w-full max-w-md">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs tracking-[0.22em] text-cyanx/85">CELL-01</span>
            <span className="hud-number text-xs text-frost/60">{Math.round(progress * 100)}%</span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden border border-cyanx/25 bg-ink">
            <div
              className="h-full bg-gradient-to-r from-cyanx to-bluex shadow-[0_0_12px_rgba(0,217,255,0.7)]"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          <div className="mt-3 h-[138px] space-y-1 overflow-hidden font-hud text-[11.5px] leading-relaxed sm:text-xs" aria-live="polite">
            {visibleLogs.map((l) => (
              <motion.div
                key={l.tag}
                className="flex items-center gap-2"
                initial={{ opacity: 0, x: reducedMotion ? 0 : -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span className="hud-number w-12 shrink-0 text-cyanx/55">{(l.at * totalSeconds).toFixed(1)}s</span>
                <span className="w-[76px] shrink-0 text-frost/45">{l.tag}</span>
                <span className="min-w-0 flex-1 truncate text-frost/85">{l.text}</span>
                <span
                  className={`hud-number shrink-0 px-1 text-[10.5px] ${
                    l.status === 'WAIT' ? 'text-amberx/90' : 'text-cyanx/90'
                  }`}
                >
                  {l.status}
                </span>
              </motion.div>
            ))}
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-[11px] text-frost/40">正在建立全息连接，请稍候…</span>
            <HoloButton size="sm" variant="ghost" iconRight="chevron-right" onClick={skip}>
              跳过启动
            </HoloButton>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
