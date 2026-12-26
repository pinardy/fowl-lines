import type { FlockId, Game } from "./types";
import { ABILITIES, heldBack, inReach } from "./abilities";
import { failDare } from "./dared";
import { LONG_REST } from "./perks";
import { restat } from "./restat";
import { HZ } from "./rounds";
import { birdOf, feetOf, has, withRiders } from "./state";
import { trickRest } from "./trophies";
import { ringAt } from "./wind";

// Doing the tricks in abilities.ts, and the rest that comes after.

/** Seconds Pip has to sit down for afterwards, and between doing a trick and doing it once more, for those who can. */
const PUFFED = 3;
const ENCORE = 1;

/** Has a bird do her trick. False, and nothing used up, if she cannot or there is nobody to do it to. */
export function useAbility(g: Game, id: number): boolean {
  const b = birdOf(g, id);
  const trick = b && ABILITIES[b.kind];
  if (!b || !trick || heldBack(g, b)) return false;
  const r = Math.min(trick.reach(b), 400);
  const mid = ringAt(g, b, r);
  if (!trick.use(g, b)) return false;
  b.power = (trick.lasts ?? 0) * HZ;
  // A flare lights the lantern again, if it was out.
  b.dimUntil = 0;
  // The second time follows on from the first, once that is over.
  const twice = has(g, "encore");
  b.encore = twice && !b.encore ? 1 : 0;
  b.rest = b.encore ? b.power + ENCORE * HZ : Math.round(trick.rest * HZ * (twice ? LONG_REST : 1) * trickRest(g));
  // Tom would look as if he had been bitten.
  if (b.kind !== "tom") b.act = 0;
  if (trick.during || b.kind === "dot") restat(g);
  failDare(g, "tricks");
  g.events.push({ t: "trick", ...feetOf(b), r, kind: b.kind, ...(mid !== b && { mid }) });
  return true;
}

/** Has the best placed bird of a kind do her trick: the one with the most raiders about her, or the first of them put down. */
export function useKind(g: Game, kind: FlockId): boolean {
  const reach = ABILITIES[kind]?.reach;
  if (!reach) return false;
  return withRiders(g.towers)
    .filter((b) => b.kind === kind && !heldBack(g, b))
    .map((b) => ({ b, near: inReach(g, b, reach(b)).length }))
    .sort((a, b) => b.near - a.near || a.b.id - b.b.id)
    .some(({ b }) => useAbility(g, b.id));
}

/** Counts everybody's rest down by a tick. */
export function tickAbilities(g: Game) {
  let over = false;
  for (const b of withRiders(g.towers)) {
    if (b.rest > 0) b.rest = Math.max(0, b.rest - 1 - b.s.haste);
    if (b.power <= 0 || --b.power > 0) continue;
    if (b.kind === "pip") b.stunUntil = Math.max(b.stunUntil, g.tick + PUFFED * HZ);
    // A flare going out is dark again for everybody.
    if (ABILITIES[b.kind]?.during || b.kind === "dot") over = true;
  }
  if (over) restat(g);
}
