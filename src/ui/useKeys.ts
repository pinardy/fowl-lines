import { useEffect } from "react";
import type { FlockId } from "../game/types";
import { useLatest } from "./useLatest";
import { CARD_KEYS, TRICK_KEYS } from "./Tricks";
import { FLOCK_ORDER } from "../game/flock";

/** Listens for the keys. `then` is given each of them in small letters. */
export function useKeyDown(then: (key: string, e: KeyboardEvent) => void) {
  const latest = useLatest(then);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => latest.current(e.key.toLowerCase(), e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [latest]);
}
/** Whether a key is still down from before, or goes with one that is held. */
export const isHeld = (e: KeyboardEvent): boolean => e.repeat || e.metaKey || e.ctrlKey || e.altKey;

/** What the keys do, out of what there is to do on a screen. The ones with a kind of bird to them are laid out like her card in the shop. */
interface Keys {
  /** Whether there is a sheet up, when only Escape does anything. */
  sheet: boolean;
  onEscape(): void;
  /** Space or Enter. */
  onGo?(): void;
  onNext?(): void;
  onFaster?(): void;
  onSell?(): void;
  /** Ctrl or Cmd and Z. */
  onUndo?(): void;
  onBrazier?(): void;
  onGate?(): void;
  onDog?(): void;
  onCard?(kind: FlockId): void;
  onTrick?(kind: FlockId): void;
}

export function useKeys(does: Keys) {
  useKeyDown((key, e) => {
    if (key === "z" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && !e.repeat && !does.sheet) {
      e.preventDefault();
      return does.onUndo?.();
    }
    if (isHeld(e)) return;
    if (key === "escape") return does.onEscape();
    if (does.sheet) return;
    if (key === " " || key === "enter") {
      e.preventDefault();
      does.onGo?.();
    } else if (key === "n") does.onNext?.();
    else if (key === "f") does.onFaster?.();
    else if (key === "b") does.onBrazier?.();
    else if (key === "g") does.onGate?.();
    else if (key === "k") does.onDog?.();
    else if (key === "delete" || key === "backspace") does.onSell?.();
    else {
      const trick = FLOCK_ORDER[TRICK_KEYS.indexOf(key)];
      const card = FLOCK_ORDER[CARD_KEYS.indexOf(key)];
      if (trick) does.onTrick?.(trick);
      else if (card) does.onCard?.(card);
    }
  });
}
