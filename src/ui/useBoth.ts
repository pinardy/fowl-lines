import { useEffect } from "react";

// Two people tapping one phone. While there is more than one finger on the glass, a browser takes it for a pinch and none
// of them for a tap, so of two players who press a button at the same moment neither gets anything. This sees to those
// taps itself. A finger by itself is left to the browser, as ever.

/** How long after one a click from the browser is taken for the same tap, in milliseconds. */
const SAME = 400;

export function useBoth(on: boolean) {
  useEffect(() => {
    if (!on) return;
    /** The fingers that are down, the button each came down on, and whether there was ever another with it. */
    const down = new Map<number, { at: Element | null; shared: boolean }>();
    const seen = new Map<Element, number>();
    let ours = false;
    const buttonAt = (e: Event) => (e.target instanceof Element ? e.target.closest("button") : null);
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      const at = buttonAt(e);
      down.set(e.pointerId, { at, shared: false });
      // Another tap on the same one is a tap of its own.
      if (at) seen.delete(at);
      if (down.size > 1) for (const finger of down.values()) finger.shared = true;
    };
    const onUp = (e: PointerEvent) => {
      const finger = down.get(e.pointerId);
      down.delete(e.pointerId);
      if (!finger?.shared || !finger.at || e.type === "pointercancel") return;
      if (document.elementFromPoint(e.clientX, e.clientY)?.closest("button") !== finger.at) return;
      seen.set(finger.at, performance.now());
      ours = true;
      (finger.at as HTMLButtonElement).click();
      ours = false;
    };
    // Should the browser have a click for it after all, that is one too many.
    const onClick = (e: MouseEvent) => {
      const at = buttonAt(e);
      if (ours || !at || performance.now() - (seen.get(at) ?? -SAME) >= SAME) return;
      seen.delete(at);
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      window.removeEventListener("click", onClick, true);
    };
  }, [on]);
}
