import type { Bird, Breeze, Game, Point, Raider } from "./types";
import { FLOCK } from "./flock";
import { ownRound } from "./legs";
import { latestRound } from "./overlap";
import { heading } from "./state";
import { YARDS, pathOf, pointAt } from "./yards";

// The wind, in a yard that has any. It blows one of four ways, a different one each round, and always the same one for the
// same round. It carries whatever is in the air. A throw goes further with it and less far against it, so the ring of a
// bird who throws is as big as ever but has its middle downwind of her. Raiders on the wing are quicker with it behind them.
//
// There is one wind for everybody, and it is that of the last round to be sent. Between rounds it has turned already, so
// what is seen then is what the next round will have. Nothing about it is written down with the game.
//
// Only what is thrown is carried. A crow, a lantern's light and Goldie's lunch go as far every way as they always did,
// and Mabel and Olive go themselves.

/** How far downwind the middle of a thrower's ring is, as a share of how far she reaches. */
export const LEAN = 0.35;
/** The share of its speed a flyer gains with the wind behind it, and loses with the wind in its face. */
export const GUST = 0.25;
/** Anybody who reaches this far reaches the whole yard, and goes on doing so. */
const ALL_OVER = 1000;

/** Which way each of them goes, in a yard with y going down it. */
export const WAYS: Readonly<Record<Breeze, Readonly<Point>>> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

/** The wind in one of a yard's own rounds, or null if there is none to speak of. After the last of them it starts again from the first. */
export function windIn(map: number, round: number): Breeze | null {
  const { winds } = YARDS[map];
  return winds ? winds[(Math.max(1, round) - 1) % winds.length] : null;
}

/** The wind there is now, or for the next round if none is out. Once it is all over it stays as it was. */
export function windOf(g: Game): Breeze | null {
  if (!YARDS[g.map].winds) return null;
  const round = g.phase === "build" ? g.round + 1 : g.phase === "lost" ? Math.max(g.sent, g.round + 1) : latestRound(g);
  return windIn(g.map, ownRound(g, round));
}

type Stands = Pick<Bird, "kind" | "x" | "y">;

/** How far the wind pushes the middle of a ring this big away from the bird it is for. Nothing, if she does not throw. */
export const driftOf = (g: Game, b: Pick<Bird, "kind">, range: number): number =>
  YARDS[g.map].winds && FLOCK[b.kind].shot && range < ALL_OVER ? range * LEAN : 0;

/**
 * The middle of all that a bird can reach, if she reaches `range` with no wind. Everybody asks this: who she aims at, whom
 * her trick works on, and the rings that are drawn. In a yard with no wind it is only where she stands.
 */
export function ringAt(g: Game, b: Stands, range: number): Point {
  const drift = driftOf(g, b, range);
  if (!drift) return b;
  const way = WAYS[windOf(g)!];
  return { x: b.x + way.x * drift, y: b.y + way.y * drift };
}

/** How much the wind is behind a raider where it is on its path: 1 if it is right behind it, and -1 if it is in its face. */
export function windBehind(g: Game, r: Pick<Raider, "lane" | "d" | "loot" | "bird" | "beak">): number {
  const wind = windOf(g);
  if (!wind) return 0;
  const { dx, dy } = pointAt(pathOf(g.map, r.lane), r.d);
  return (dx * WAYS[wind].x + dy * WAYS[wind].y) * heading(r as Raider);
}

/** What the pace of somebody on the wing is multiplied by. */
export const gustOn = (g: Game, r: Raider): number => (YARDS[g.map].winds ? 1 + GUST * windBehind(g, r) : 1);
