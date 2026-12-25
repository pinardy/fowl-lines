import { useCallback, useEffect, useRef, useState } from "react";
import type { GameEvent } from "../game/types";

// The alarm when the henhouse is an egg short. One that has been taken may yet be got back, so that only makes the counter
// jump. One that is gone for good shakes it, and the edges of the yard go red. Styles are at the end of yard.css.

/** `n` goes up each time, so that the same thing twice running starts again. */
export interface Alarm {
  n: number;
  what: "taken" | "lost";
}

/** Milliseconds from one alarm to the next, however many eggs go, or it would strobe; and how long the last one stays. */
export const APART = 700;
const LASTS = 1000;

/** What has happened to the eggs, if it is anything to be alarmed about. */
function whatOf(e: GameEvent): Alarm["what"] | null {
  if (e.t === "grab") return "taken";
  if (e.t === "goldGone") return "lost";
  // Without an egg gone, nobody got in who mattered, or Goldie gave one of hers.
  return (e.t === "in" || e.t === "fled") && e.eggs > 0 ? "lost" : null;
}

/** The alarm to raise for something that has happened, or null. An egg lost does not wait for one only taken. */
export function alarmFor(e: GameEvent, now: number, last: { what: Alarm["what"]; at: number } | null): Alarm["what"] | null {
  const what = whatOf(e);
  if (!what || (last && now - last.at < APART && !(what === "lost" && last.what === "taken"))) return null;
  return what;
}

/** The alarm that is up, and what to tell it of everything that happens. */
export function useAlarm(): [Alarm | null, (e: GameEvent) => void] {
  const [alarm, setAlarm] = useState<Alarm | null>(null);
  const last = useRef<{ what: Alarm["what"]; at: number } | null>(null);
  const raise = useCallback((e: GameEvent) => {
    const at = performance.now();
    const what = alarmFor(e, at, last.current);
    if (!what) return;
    last.current = { what, at };
    setAlarm((was) => ({ n: (was?.n ?? 0) + 1, what }));
  }, []);
  useEffect(() => {
    if (!alarm) return;
    const timer = window.setTimeout(() => setAlarm(null), LASTS);
    return () => window.clearTimeout(timer);
  }, [alarm]);
  return [alarm, raise];
}
