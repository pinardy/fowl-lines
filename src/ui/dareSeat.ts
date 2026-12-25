import type { Game, Point } from "../game/types";
import { liftOf } from "../game/ground";
import { POST } from "../game/sorties";
import { waysIn } from "../game/fork";
import { PATH_HALF, YARDS, pathsOf, pointAt } from "../game/yards";
import { doorLift } from "../render/barn";

// Where the card with a dare on it goes. Its picture is on the hedge, where there is never anybody to be tapped and the trick
// buttons are only out during a round. The words stick out over the yard beside it, so the card goes up the hedge until there
// is nobody underneath. If that would take it too far from the Send button only the tag is shown, until it is tapped.

/** The hedge's side of the card. */
export const RIGHT = 1036;
/** The highest it goes: not far from Send by itself, and anywhere below the menu button if somebody has asked to see it. */
export const HIGHEST = { itself: 330, asked: 78 };
const STEP = 6;
/** Half as wide as anybody is, and how far she comes up from her feet and down from them. */
const HALF = 26;
const UP = 56;
const DOWN = 10;

/** How far down the yard its top is, or null if there is no room, if it is `width` by `height` and would otherwise have its top at `lowest`. `keep` is any other place there is something to tap. */
export function dareSeat(g: Game, width: number, height: number, lowest: number, keep: readonly Point[] = [], highest: number = HIGHEST.itself): number | null {
  const { gate } = YARDS[g.map];
  const all: Point[] = [...g.towers.map((b) => ({ x: b.x, y: b.y - liftOf(g.map, b) })), ...g.braziers];
  // Olive is up on a post, and the scarecrow is taller than any of them.
  for (const b of g.towers) if (b.kind === "owl") all.push({ x: b.x, y: b.y - POST });
  if (g.scarecrow) all.push(g.scarecrow, { x: g.scarecrow.x, y: g.scarecrow.y - 28 });
  if (gate) all.push({ x: gate.x, y: gate.y + 24 });
  // A button is as big below its middle as above.
  for (const { x, y } of keep) all.push({ x, y: y - 40 }, { x, y }, { x, y: y + 16 });
  // The boards that say who is behind each gap are right by the hedge.
  if (waysIn(g.map) > 1) pathsOf(g.map).forEach((path, lane) => all.push({ x: RIGHT, y: pointAt(path, 0).y - doorLift(g.map, lane) + PATH_HALF - DOWN }));
  const near = all.filter((p) => p.x + HALF > RIGHT - width);
  for (let top = lowest; top >= highest; top -= STEP) if (!near.some((p) => p.y + DOWN > top && p.y - UP < top + height)) return top;
  return null;
}
