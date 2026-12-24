import type { Game, Raider } from "./types";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";

// The hedgehog. When something hurts him he rolls up into a ball, and stays where he is until he feels better about it.
// What is thrown at a ball mostly bounces off. The birds leave him be if there is anybody else to throw at, and take him
// up again when he looks out. Whatever pushes him or goes off beside him knocks him over instead, and he lies there on
// his back with his belly showing. He only rolls up so many times, or he could keep a round going for as long as he liked.

/** How long he stays rolled up, how long he lies on his back, and the least time between getting over one and rolling up again. */
export const CURLED_FOR = Math.round(2.2 * HZ);
export const OVER_FOR = 2 * HZ;
export const PEEKS_FOR = 3 * HZ;
/** The most times he will roll up. */
export const MOST_CURLS = 3;
/** What damage is multiplied by while he is a ball, and while he is on his back. */
export const SPINES = 0.15;
export const BELLY = 2;

export const isCurled = (g: Game, r: Raider): boolean => r.curlUntil > g.tick;
export const isOver = (g: Game, r: Raider): boolean => r.overUntil > g.tick;
/** One or the other, and either way he is going nowhere. */
export const isHuddled = (g: Game, r: Raider): boolean => isCurled(g, r) || isOver(g, r);

/** What a blow is multiplied by for how he is lying. `under` is for what gets in between the spines. */
export const prickly = (g: Game, r: Raider, under: boolean = false): number => (isOver(g, r) ? BELLY : isCurled(g, r) && !under ? SPINES : 1);

/** That hurt. He rolls up, if he is the sort who does and has not only just stopped. One who is seeing stars does not think of it. */
export function curlUp(g: Game, r: Raider) {
  if (!RAIDERS[r.kind].curls || r.curls >= MOST_CURLS || r.stunUntil > g.tick) return;
  if (r.curls && g.tick < Math.max(r.curlUntil, r.overUntil) + PEEKS_FOR) return;
  r.curls++;
  r.curlUntil = g.tick + CURLED_FOR;
  g.events.push({ t: "curled", x: r.x, y: r.y });
}

/** Over he goes, if he was rolled up. The blow that made him do it does not count. */
export function tipOver(g: Game, r: Raider) {
  if (!isCurled(g, r) || r.curlUntil - g.tick >= CURLED_FOR) return;
  r.curlUntil = g.tick;
  r.overUntil = g.tick + OVER_FOR;
  g.events.push({ t: "tipped", x: r.x, y: r.y });
}
