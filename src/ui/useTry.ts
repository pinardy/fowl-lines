import { useEffect, useRef, type FocusEvent, type MouseEvent, type PointerEvent } from "react";
import type { Bird, Game } from "../game/types";
import { reachWith } from "../game/restat";

/** How long a finger is held on a step before it is thinking about it and not buying it, in milliseconds. */
const HELD = 450;

/** What a rosette's card listens for, to show in the yard how far she would reach with the next step: a mouse over it, the
    keyboard on its button, or a finger held down. A finger that has been shown something does not buy on the way up, but one
    that is only slow still does. */
export function useTry(g: Game, b: Bird, onTry: (path: number | null) => void) {
  const timer = useRef(0);
  const shown = useRef(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    onTry(null);
  };
  // Whoever is picked next starts with neither, and so does the yard once the panel has gone.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      onTry(null);
    },
    [b.id, onTry],
  );
  return (path: number) => ({
    onPointerEnter: (e: PointerEvent) => e.pointerType === "mouse" && onTry(path),
    onPointerLeave: stop,
    onPointerDown(e: PointerEvent) {
      shown.current = false;
      if (e.pointerType === "mouse") return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (!reachWith(g, b, path)) return;
        shown.current = true;
        onTry(path);
      }, HELD);
    },
    onPointerUp: (e: PointerEvent) => e.pointerType !== "mouse" && stop(),
    onPointerCancel: stop,
    onFocus: (e: FocusEvent) => e.target.matches(":focus-visible") && onTry(path),
    onBlur: stop,
    onClickCapture(e: MouseEvent) {
      if (shown.current) e.stopPropagation();
      shown.current = false;
    },
    // Or a phone takes the finger away after a while, to put up a menu.
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  });
}
