import type { Game, Point, Raider } from "./types";
import { MOUTHFULS, hayLeft } from "./hay";
import { restat } from "./restat";
import { HZ } from "./rounds";
import { heading, onFoot } from "./state";
import { YARDS, pathOf, pointAt } from "./yards";

// The goat, who has come for the hay. She walks down the path like anybody until she is level with a bale, and then she goes
// over to it and eats, a mouthful at a time. Seen off before the last of them, she leaves it standing. One bale does for one
// goat, and there is only room for one goat at a bale. What a bird loses by it is in hay.ts.
//
// Seeing stars, or with a goose on her leg, she stops chewing. A crow or anything else that gives her a push has her off
// the hay for good. A Tom in the path just short of a bale keeps her from ever getting there.
//
// `goal` is the bale she is at, `astray` how much of the way from the path to it she has gone, and `sated` that she has done.

/** How long a mouthful takes. */
export const CHEW = Math.round(1.3 * HZ);
/** How long she is at a whole bale, in seconds. */
export const MEAL = (CHEW * MOUTHFULS) / HZ;
/** How far from the path she will go for one, how fast she gets there, and how far from the middle of it she stands. */
const REACH = 118;
const TROT = 75;
const STANDS = 33;
/** How far on she looks to see whether she is as near as she is going to be. */
const AHEAD = 6;

/** The bale she could turn aside for from where she is: level with it, with some hay left, and nobody else at it. Or -1. */
function baleFor(g: Game, r: Raider): number {
  const path = pathOf(g.map, r.lane);
  const next = pointAt(path, r.d + AHEAD);
  return YARDS[g.map].bales.findIndex((bale, i) => {
    const gap = Math.hypot(bale.x - r.x, bale.y - r.y);
    return gap <= REACH && Math.hypot(bale.x - next.x, bale.y - next.y) >= gap && hayLeft(g, i) > 0 && !g.raiders.some((o) => o !== r && o.kind === "goat" && o.goal === i && o.hp > 0);
  });
}

/** Where she stands to eat from a bale: on the side of it that she came from, clear of whoever is on it. */
const besideIt = (bale: Point, from: Point): Point => {
  const side = Math.abs(from.x - bale.x) > 8 ? Math.sign(from.x - bale.x) : 1;
  return { x: bale.x + side * STANDS, y: bale.y + 9 };
};

/** Whether she has her head down in the hay just now. */
export const isGrazing = (r: Pick<Raider, "kind" | "goal" | "astray">): boolean => r.kind === "goat" && r.goal >= 0 && r.astray >= 1;

/** The goat's turn. `grip` is the share of her speed that a goose has had off her. It comes once she has been walked along the path as far as she gets: `r.x` and `r.y` are there, and this puts her where she really is. */
export function graze(g: Game, r: Raider, grip: number = 0) {
  if (r.kind !== "goat" || r.hp <= 0) return;
  const dazed = r.stunUntil > g.tick || grip >= 1;
  if (r.goal < 0) {
    if (r.sated || dazed || heading(r) < 0 || !onFoot(g, r) || r.balk > g.tick || r.v <= 0) return;
    r.goal = baleFor(g, r);
    if (r.goal < 0) return;
    r.wait = CHEW;
  }
  const bale = YARDS[g.map].bales[r.goal];
  // An old game's yard, or a field that has been laid out again.
  if (!bale) {
    r.goal = -1;
    r.astray = 0;
    return;
  }
  const from = { x: r.x, y: r.y };
  const to = besideIt(bale, from);
  const step = TROT / HZ / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
  if (!dazed) {
    if (r.sated) {
      r.astray = Math.max(0, r.astray - step);
      r.stride += 0.3;
      if (!r.astray) r.goal = -1;
    } else if (r.astray < 1) {
      r.astray = Math.min(1, r.astray + step);
      r.stride += 0.3;
    } else if (hayLeft(g, r.goal) <= 0) r.sated = true;
    else if (--r.wait <= 0) {
      r.wait = CHEW;
      chew(g, r.goal);
      if (hayLeft(g, r.goal) <= 0) r.sated = true;
    }
  }
  r.x += (to.x - from.x) * r.astray;
  r.y += (to.y - from.y) * r.astray;
  if (r.astray > 0) r.face = (r.sated ? from.x > r.x : bale.x > r.x) ? 1 : -1;
}

/** One mouthful out of a bale. With the last of it goes whatever good it did. */
function chew(g: Game, i: number) {
  const { x, y } = YARDS[g.map].bales[i];
  while (g.hay.length <= i) g.hay.push(0);
  g.hay[i]++;
  const gone = hayLeft(g, i) <= 0;
  g.events.push({ t: gone ? "eaten" : "chewed", x, y });
  if (gone) restat(g);
}

/** Fresh hay all round, once the yard is quiet. */
export function freshHay(g: Game) {
  if (!g.hay.length) return;
  g.hay = [];
  restat(g);
}
