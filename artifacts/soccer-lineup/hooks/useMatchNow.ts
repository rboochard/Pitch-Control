import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { GameDayMatch } from '@/data/gameday';

type MatchClockState = Pick<GameDayMatch, 'clockStartedAt' | 'elapsedSeconds'>;

export function useMatchNow(
  match: MatchClockState | null | undefined,
  resolution: 'second' | 'minute' = 'second',
): number {
  const clockStartedAt = match?.clockStartedAt ?? null;
  const elapsedSeconds = match?.elapsedSeconds;
  const savedElapsedSeconds = typeof elapsedSeconds === 'number' && Number.isFinite(elapsedSeconds)
    ? Math.max(0, Math.floor(elapsedSeconds))
    : 0;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!clockStartedAt) return;
    const startedAtMs = Date.parse(clockStartedAt);
    if (!Number.isFinite(startedAtMs)) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    const nextTickDelayMs = () => {
      const currentMs = Date.now();
      const elapsedMs = Math.max(0, currentMs - startedAtMs);
      if (resolution === 'minute') {
        const elapsedSeconds = savedElapsedSeconds + Math.floor(elapsedMs / 1000);
        return Math.max(1, (60 - (elapsedSeconds % 60)) * 1000 - (elapsedMs % 1000));
      }
      const remainderMs = elapsedMs % 1000;
      return remainderMs === 0 ? 1000 : 1000 - remainderMs;
    };
    const scheduleNextTick = () => {
      if (disposed || AppState.currentState !== 'active') return;
      timer = setTimeout(() => {
        if (disposed) return;
        setNow(Date.now());
        scheduleNextTick();
      }, nextTickDelayMs());
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (state === 'active') {
        setNow(Date.now());
        scheduleNextTick();
      }
    });
    setNow(Date.now());
    scheduleNextTick();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [clockStartedAt, savedElapsedSeconds, resolution]);

  return now;
}
