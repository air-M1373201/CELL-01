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
  const [count, setCount] = useState(() => (enabled ? 0 : text.length));
  const timersRef = useRef<{ startId?: number; intervalId?: number }>({});

  const clearTimers = useCallback(() => {
    if (timersRef.current.startId !== undefined) window.clearTimeout(timersRef.current.startId);
    if (timersRef.current.intervalId !== undefined) window.clearInterval(timersRef.current.intervalId);
    timersRef.current = {};
  }, []);

  useEffect(() => {
    clearTimers();
    if (!enabled || !text) {
      setCount(text.length);
      return;
    }
    setCount(0);
    let index = 0;
    timersRef.current.startId = window.setTimeout(() => {
      timersRef.current.startId = undefined;
      index = Math.min(1, text.length);
      setCount(index);
      timersRef.current.intervalId = window.setInterval(() => {
        index += 1;
        setCount(index);
        if (index >= text.length) clearTimers();
      }, Math.max(10, speedMs));
    }, Math.max(0, startDelayMs));

    return clearTimers;
  }, [text, enabled, speedMs, startDelayMs, clearTimers]);

  const skip = useCallback(() => {
    clearTimers();
    setCount(text.length);
  }, [text.length, clearTimers]);

  const clamped = Math.min(count, text.length);
  return {
    displayed: text.slice(0, clamped),
    done: clamped >= text.length,
    skip,
  };
}
