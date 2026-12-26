import { useEffect } from "react";
import { useLatest } from "./useLatest";

/** Does something `ms` after `on` comes to be something, unless it changes first. */
export function useAfter(on: unknown, ms: number, then: () => void) {
  const latest = useLatest(then);
  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(() => latest.current(), ms);
    return () => window.clearTimeout(timer);
  }, [on, ms, latest]);
}
