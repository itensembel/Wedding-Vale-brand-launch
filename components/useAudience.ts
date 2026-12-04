'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getServerSnapshot, getSnapshot, subscribe, type Audience } from '@/lib/simulate';

const noop = () => () => {};

/** The local-testing audience, or null when `enabled` is false (always the case in production). */
export function useAudience(enabled: boolean): Audience | null {
  return useSyncExternalStore(enabled ? subscribe : noop, enabled ? getSnapshot : getServerSnapshot, getServerSnapshot);
}

/**
 * Counts up (or down) to `target` one step at a time over `duration`, instead of jumping,
 * the way YouTube's watching-now figure creeps between refreshes.
 */
export function useTween(target: number | null | undefined, duration = 2000): number | null {
  const [value, setValue] = useState<number | null>(target ?? null);
  const current = useRef(value);

  useEffect(() => {
    if (target == null) {
      current.current = null;
      setValue(null);
      return;
    }
    const from = current.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (from == null || from === target || reduce) {
      current.current = target;
      setValue(target);
      return;
    }
    const steps = Math.abs(target - from);
    const start = performance.now();
    const timer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / duration);
      const next = Math.round(from + (target - from) * p);
      current.current = next;
      setValue(next);
      if (p >= 1) window.clearInterval(timer);
    }, Math.max(60, duration / steps));
    return () => window.clearInterval(timer);
  }, [target, duration]);

  return value;
}
