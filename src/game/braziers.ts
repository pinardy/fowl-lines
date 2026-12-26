import type { Brazier, Game, Point, Side } from "./types";
import { spotFor } from "./birds";
import { SELL_BACK } from "./flock";
import { BRAZIER, isWinter, meltedFrom, newIceNear } from "./frost";
import { baleNear } from "./ground";
import { cornOf, payTo } from "./purse";
import { restat } from "./restat";
import { isRush } from "./rush";

// Putting a brazier down, and taking it up again. What it does while it stands is in frost.ts.

/** Whether there is corn for another brazier, and coals. */
export const canLight = (g: Game): boolean => isWinter(g.map) && !isRush(g) && g.corn >= BRAZIER.cost && g.braziers.length < BRAZIER.most;

/** Whether a brazier can be put down at a place, and if not, why. */
export function brazierSpot(g: Game, x: number, y: number): Point & { ok: boolean; why: string } {
  const no = (why: string) => ({ x, y, ok: false, why });
  if (!isWinter(g.map)) return no("Only in winter");
  if (g.braziers.length >= BRAZIER.most) return no(`${BRAZIER.most} braziers is the most`);
  if (baleNear(g.map, x, y)) return no("Too near the hay");
  // Anywhere else that a hen could stand will do, however many hens the handicaps allow.
  const { ok, why } = spotFor({ ...g, rules: [] }, "henrietta", x, y);
  if (!ok) return no(why);
  return meltedFrom(g.map, { x, y }).length || newIceNear(g, x, y) ? { x, y, ok, why } : no("Nothing to melt here");
}

/** Puts a brazier down, if it can go there and there is corn for it. */
export function putBrazier(g: Game, x: number, y: number): Brazier | null {
  if (g.phase === "lost" || g.corn < BRAZIER.cost || !brazierSpot(g, x, y).ok) return null;
  const z: Brazier = { id: g.nextId++, x, y };
  g.corn -= BRAZIER.cost;
  g.braziers.push(z);
  // There is a perk for standing near one.
  restat(g);
  return z;
}

/** What is paid back for taking one up. */
export const EMBERS = Math.floor(BRAZIER.cost * SELL_BACK);

/** A brazier that has just been taken up, what was paid back for it, and the game it was in. Like `Sold`, for undoing it. */
export interface Doused {
  fire: Brazier;
  paid: number;
  /** Whoever was paid, if there are two players on the same side. A brazier is whoever's hand is up's to buy and to take up. */
  side: Side;
  from: Game;
}

/** Takes a brazier up again, and says which it was. The ice is back at once. Under "For keeps" it stays where it is, like everybody else. */
export function douse(g: Game, id: number): Doused | null {
  const fire = g.braziers.find((z) => z.id === id);
  if (!fire || g.rules.includes("keeps")) return null;
  g.braziers = g.braziers.filter((z) => z !== fire);
  g.corn += EMBERS;
  restat(g);
  return { fire, paid: EMBERS, side: g.team?.hand ?? 0, from: g };
}

export const takeUp = (g: Game, id: number): boolean => douse(g, id) !== null;

/** Whether taking a brazier up can still be undone, which goes by the same as a sale does. */
export const canRelight = (g: Game, { fire, paid, side, from }: Doused): boolean =>
  from === g && (g.phase === "build" || g.phase === "wave") && cornOf(g, side) >= paid && !g.braziers.includes(fire) && brazierSpot(g, fire.x, fire.y).ok;

/** Puts it back where it was, for what was paid for it. */
export function relight(g: Game, doused: Doused): boolean {
  if (!canRelight(g, doused)) return false;
  payTo(g, doused.side, -doused.paid);
  g.braziers = [...g.braziers, doused.fire].sort((a, b) => a.id - b.id);
  restat(g);
  return true;
}
