import { useEffect, useState, type CSSProperties } from "react";
import type { Game, Point } from "../game/types";
import { canTakeBack, letGo, takeBack, type Sold } from "../game/birds";
import { canRelight, douse, relight, type Doused } from "../game/braziers";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { Icon } from "./Icons";

/** How long there is to think better of a sale, in milliseconds. */
const SECOND_THOUGHTS = 6000;
/** How near the edges of the yard the button's middle can be, to keep clear of the counters along the top and the tricks down both sides. */
const ROOM = { left: 112, right: 908, top: 112, bottom: 650 };

/** Who or what has just gone from the yard, and can still be had back. */
export type Gone = Sold | Doused;

const between = (v: number, least: number, most: number) => Math.max(least, Math.min(most, v));
const canUndo = (g: Game, gone: Gone): boolean => ("bird" in gone ? canTakeBack(g, gone) : canRelight(g, gone));

/** Sells birds and takes up braziers, and keeps the last of them for a moment in case it was a slip. */
export function useUndo(g: Game) {
  const [last, setLast] = useState<Gone | null>(null);
  const gone = last && canUndo(g, last) ? last : null;
  useEffect(() => {
    if (!last) return;
    const timer = window.setTimeout(() => setLast(null), SECOND_THOUGHTS);
    return () => window.clearTimeout(timer);
  }, [last]);
  // Once the corn is spent or her place is taken there is no going back, even if there is corn or room again a moment later.
  useEffect(() => {
    if (last && !gone) setLast(null);
  });
  return {
    gone,
    /** Sells whoever has this number, or takes up the brazier that has. False if neither can be done. */
    sellAny(id: number): boolean {
      const now = letGo(g, id) ?? douse(g, id);
      if (now) setLast(now);
      return !!now;
    },
    /** Has the last one back, and says who it was, or null if it is too late. */
    undo(): (Point & { id: number }) | null {
      if (!last) return null;
      setLast(null);
      if ("bird" in last) return takeBack(g, last) ? last.bird : null;
      return relight(g, last) ? last.fire : null;
    },
  };
}

/** The button over the place somebody has just gone from. The line round it is the time there is left. */
export function UndoButton({ map, gone, onUndo }: { map: number; gone: Gone; onUndo(): void }) {
  const { id, x, y } = "bird" in gone ? gone.bird : gone.fire;
  const up = 20 + ("bird" in gone ? liftOf(map, gone.bird) : 0);
  const who = "bird" in gone ? FLOCK[gone.bird.kind].name : "the brazier";
  const style = { left: between(x, ROOM.left, ROOM.right), top: between(y - up, ROOM.top, ROOM.bottom), "--time": `${SECOND_THOUGHTS}ms` } as CSSProperties;
  return (
    <button className="undo" style={style} onClick={onUndo} aria-label={`Undo: have ${who} back for ${gone.paid} corn`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {/* A new one for each sale, so that it starts again. */}
        <circle key={id} cx="50" cy="50" r="46" pathLength="1" />
      </svg>
      <Icon name="undo" size={34} />
      <b>Undo</b>
    </button>
  );
}
