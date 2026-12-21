import { useCallback, useEffect, useRef, useState } from 'react';

interface TypewriterOptions {
  enabled: boolean;
  speedMs?: number;
  startDelayMs?: number;
}

export function useTypewriter(
  text: string,
  { enabled, speedMs = 34, startDelayMs = 120 }: TypewriterOptions,
): { displayed: string; done: boolean; skip: () => void } {
  const key = `${enabled ? '1' : '0'}:${text}`;
  const [typed, setTyped] = useState<{ key: string; count: number }>(() => ({
    key,
    count: enabled ? 0 : text.length,
  }));
  if (typed.key !== key) {
    setTyped({ key, count: enabled ? 0 : text.length });
  }
  const count = typed.key === key ? typed.count : enabled ? 0 : text.length;
  const timersRef = useRef<{ startId?: number; intervalId?: number }>({});

  const clearTimers = useCallback(() => {
    if (timersRef.current.startId !== undefined) window.clearTimeout(timersRef.current.startId);
    if (timersRef.current.intervalId !== undefined) window.clearInterval(timersRef.current.intervalId);
    timersRef.current = {};
  }, []);

  useEffect(() => {
    clearTimers();
    if (!enabled || !text) {
      setTyped({ key, count: text.length });
      return;
    }
    setTyped((prev) => (prev.key === key ? prev : { key, count: 0 }));
    let index = 0;
    timersRef.current.startId = window.setTimeout(() => {
      timersRef.current.startId = undefined;
      index = Math.min(1, text.length);
      setTyped({ key, count: index });
      timersRef.current.intervalId = window.setInterval(() => {
        index += 1;
        setTyped({ key, count: index });
        if (index >= text.length) clearTimers();
      }, Math.max(10, speedMs));
    }, Math.max(0, startDelayMs));

    return clearTimers;
  }, [text, enabled, speedMs, startDelayMs, clearTimers, key]);

  const skip = useCallback(() => {
    clearTimers();
    setTyped({ key, count: text.length });
  }, [key, text.length, clearTimers]);

  const clamped = Math.min(count, text.length);
  return {
    displayed: text.slice(0, clamped),
    done: clamped >= text.length,
    skip,
  };
}
