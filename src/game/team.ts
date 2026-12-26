import type { FlockDef, FlockId, Game, RuleId, Team } from "./types";
import { FLOCK, FLOCK_ORDER } from "./flock";
import { newGame } from "./fresh";
import { dice } from "./market";
import { canStand } from "./season";
import { YARDS } from "./yards";

// Two players on the same side. It is one yard, with one henhouse and one lot of raiders, and it goes like any other. But
// each of them has birds of their own to buy, and corn of their own to buy them with, so neither can hold it alone.
//
// Whose a bird is goes by her kind, and the kinds are dealt out as the game begins. What is done about the corn is in purse.ts.

/** What a kind of bird is good for, in the order they are dealt out: somebody cheap to begin with, who can hold a path by herself; the rest who do harm; those who help; and those who only go off once. */
function sortOf({ once, ground, shot, cost, base }: FlockDef): number {
  if (once) return 3;
  if (!base.dmg) return 2;
  return ground === "grass" && shot && cost <= 160 && base.dmg * (base.rate ?? 0) >= 2 ? 0 : 1;
}

/** Hands of cards dealt before one is picked. */
const DEALS = 3;

/**
 * Shares out the kinds of bird there are, however many that is. They are put in order of what they are good for and then
 * of what they cost, and taken two at a time, one for each player. So each has somebody to begin with, half of the strong
 * ones and half of the helpers, and neither has more than one kind more than the other. Of a few deals, the one kept is
 * where the birds come nearest to costing the same. One who has nowhere to stand in this yard is no use to anybody, and goes last.
 */
export function deal(seed: number, map: number, kinds: readonly FlockId[] = FLOCK_ORDER): Team["flocks"] {
  const place = (kind: FlockId): number => (canStand(map, kind) ? sortOf(FLOCK[kind]) : 4);
  const all = [...kinds].sort((a, b) => place(a) - place(b) || FLOCK[b].cost - FLOCK[a].cost);
  const roll = dice(Math.imul(seed, 9001) + 77);
  let best: Team["flocks"] = [[], []];
  let least = Infinity;
  for (let n = 0; n < DEALS; n++) {
    const flocks: Team["flocks"] = [[], []];
    let gap = 0;
    for (let i = 0; i < all.length; i += 2) {
      const first = roll() < 0.5 ? 0 : 1;
      all.slice(i, i + 2).forEach((kind, j) => {
        const side = j ? 1 - first : first;
        flocks[side].push(kind);
        if (place(kind) < 3) gap += side ? -FLOCK[kind].cost : FLOCK[kind].cost;
      });
    }
    if (Math.abs(gap) >= least) continue;
    least = Math.abs(gap);
    best = flocks;
  }
  // In the order they have in the shop.
  const inOrder = (flock: FlockId[]) => kinds.filter((kind) => flock.includes(kind));
  return [inOrder(best[0]), inOrder(best[1])];
}

/** What each of them has to begin with is half of what the yard gives, but never less than this, or one of them could be left with nobody to put down. */
const LEAST = 200;

/** `rules` are of no use here, but every way to play is handed them. */
export function newTeam(_rules: readonly RuleId[] = [], seed: number = 1, map: number = 0): Game {
  const g = newGame(map, [], seed);
  const corn = Math.max(LEAST, Math.floor(YARDS[map].corn / 2));
  return Object.assign(g, { way: "team", corn, team: { hand: 0, other: corn, odd: 0, flocks: deal(seed, map), off: [0, 0] } } satisfies Partial<Game>);
}

const count = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Makes sense of what a saved game says about its two players. A kind of bird there was not when it began goes to whoever has fewer. */
export function mendTeam(g: Game) {
  if (g.way !== "team") return void (g.team = null);
  const kept: Partial<Team> = g.team && typeof g.team === "object" ? g.team : {};
  const flocks: Team["flocks"] = [[], []];
  if (Array.isArray(kept.flocks)) for (const side of [0, 1]) if (Array.isArray(kept.flocks[side])) flocks[side].push(...FLOCK_ORDER.filter((kind) => kept.flocks![side].includes(kind) && !flocks[0].includes(kind)));
  const missing = FLOCK_ORDER.filter((kind) => !flocks[0].includes(kind) && !flocks[1].includes(kind));
  g.corn = count(g.corn);
  if (missing.length === FLOCK_ORDER.length) {
    // It says nothing at all of them, so they begin again with what there is.
    const other = Math.floor(g.corn / 2);
    g.corn -= other;
    g.team = { hand: 0, other, odd: 0, flocks: deal(g.seed, g.map), off: [0, 0] };
    return;
  }
  for (const kind of missing) flocks[flocks[1].length < flocks[0].length ? 1 : 0].push(kind);
  g.team = { hand: kept.hand === 1 ? 1 : 0, other: count(kept.other), odd: kept.odd === 1 ? 1 : 0, flocks, off: [count(kept.off?.[0]), count(kept.off?.[1])] };
}
