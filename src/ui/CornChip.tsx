import { useCallback, useEffect, useRef, useState } from "react";
import type { GameEvent } from "../game/types";
import { APART } from "./alarm";
import { Corn } from "./Icons";

// The corn counter, which jumps when a rook has been at the store. It is only corn, so there is none of the shaking and
// the red edges there are for an egg (see alarm.ts). Styles are in robbed.css.

/** Milliseconds it stays lit. */
const LASTS = 800;

/** A number that goes up each time corn is taken, or 0 while all is quiet, and what to tell of everything that happens. */
export function useRobbed(): [robbed: number, tell: (e: GameEvent) => void] {
  const [robbed, setRobbed] = useState(0);
  const times = useRef(0);
  const last = useRef(-APART);
  const tell = useCallback((e: GameEvent) => {
    const now = performance.now();
    if (e.t !== "pinched" || now - last.current < APART) return;
    last.current = now;
    setRobbed(++times.current);
  }, []);
  useEffect(() => {
    if (!robbed) return;
    const timer = window.setTimeout(() => setRobbed(0), LASTS);
    return () => window.clearTimeout(timer);
  }, [robbed]);
  return [robbed, tell];
}

export const CornChip = ({ corn, robbed }: { corn: number; robbed: number }) => (
  <div key={robbed} className={`chip corn${robbed ? " robbed" : ""}`} title="Corn to spend">
    <Corn /> <b>{corn}</b>
  </div>
);
