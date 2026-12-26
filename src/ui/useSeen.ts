import { useEffect, useState, type CSSProperties } from "react";
import { toStage, useFit } from "./stage";

/** Less of the stage than this, down or across, and there is a keyboard over the rest. */
const CRAMPED = 460;
const NARROW = 1000;

/** The part of the stage that nothing is on top of, such as a phone's keyboard, for what has to be seen while somebody types. */
export function useSeen(): { style: CSSProperties; cramped: boolean; narrow: boolean } {
  const fit = useFit();
  const look = () => {
    const seen = window.visualViewport;
    if (!seen) return { left: 0, top: 0, right: Infinity, bottom: Infinity };
    const [a, b] = [toStage(fit.current, seen.offsetLeft, seen.offsetTop), toStage(fit.current, seen.offsetLeft + seen.width, seen.offsetTop + seen.height)];
    const round = (n: number) => Math.max(0, Math.round(n));
    return { left: round(Math.min(a.x, b.x)), top: round(Math.min(a.y, b.y)), right: round(Math.max(a.x, b.x)), bottom: round(Math.max(a.y, b.y)) };
  };
  const [part, setPart] = useState(look);
  useEffect(() => {
    const again = () => setPart(look());
    const seen = window.visualViewport;
    seen?.addEventListener("resize", again);
    seen?.addEventListener("scroll", again);
    window.addEventListener("stagefit", again);
    return () => {
      seen?.removeEventListener("resize", again);
      seen?.removeEventListener("scroll", again);
      window.removeEventListener("stagefit", again);
    };
  }, []);
  const { left, top, right, bottom } = part;
  const ends = (from: number, to: number, all: string) => (to === Infinity ? all : `min(${to - from}px, ${all} - ${from}px)`);
  return { style: { inset: "auto", left, top, width: `calc(${ends(left, right, "100%")})`, height: `calc(${ends(top, bottom, "100%")})` }, cramped: bottom - top < CRAMPED, narrow: right - left < NARROW };
}
