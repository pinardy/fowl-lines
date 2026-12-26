import type { Bird, FlockId, Game, RuleId, Season, Spot, Yard } from "./types";
import { place, spotFor } from "./birds";
import { FLOCK, statsOf } from "./flock";
import { NEW_BIRD, newGame } from "./fresh";
import { halved } from "./honours";
import { EGGS_BACK, LEG, legCorn } from "./legs";
import { dice } from "./market";
import { MAX_EGGS } from "./mischief";
import { restat } from "./restat";
import { withRiders } from "./state";
import { BOUNDS, YARDS } from "./yards";

// The long season: nine yards in a row, easy ones first, ten rounds in each. They are not the same nine every time. Which rounds they are is in legs.ts.
//
// Each leg is a game like any other, with `season` to say which it is. The eggs left at the end of one are the eggs at
// the start of the next, with a few back, and one bird comes along. She waits in `guest` until she is put down.

/** What the bird who has come along goes by until she is put down. No bird in the yard has this number. */
export const GUEST = -1;
/** The most birds to choose from at the end of a leg. */
const CHOICE = 10;

const GRADES: readonly Yard["grade"][] = ["Easy", "Medium", "Hard"];
/** The most yards in a season. */
export const LONG = 9;
/** Yards for a season, easy ones first, and otherwise in the order they are in. It always begins with the easiest there is. A season keeps the ones it began with. */
export function routeOf(seed: number = 1, yards: readonly Yard[] = YARDS): number[] {
  const hard = (i: number) => GRADES.indexOf(yards[i].grade);
  const all = yards.map((_, i) => i).sort((a, b) => hard(a) - hard(b) || a - b);
  const roll = dice(Math.imul(seed, 7919));
  while (all.length > LONG) all.splice(1 + Math.floor(roll() * (all.length - 1)), 1);
  return all;
}

/** The start of a leg. */
function setOut(season: Season, rules: readonly RuleId[], seed: number): Game {
  const map = season.route[season.leg];
  const g = newGame(map, rules, seed);
  g.season = season;
  g.corn += halved(g, legCorn(map, season) - g.corn);
  return g;
}

/** A new season, under these handicaps from beginning to end. */
export const newSeason = (rules: readonly RuleId[] = [], seed: number = 1): Game => setOut({ route: routeOf(seed), leg: 0 }, rules, seed);

/** The yard after this one, or -1 if this is the last, or no season. */
export const nextYard = (g: Game): number => g.season?.route[g.season.leg + 1] ?? -1;
/** Rounds held since the season began. */
export const heldSoFar = (g: Game): number => (g.season ? g.season.leg * LEG : 0) + g.round;
/** Whether a season has been seen through to the end. */
export const isOver = (g: Game): boolean => !!g.season && g.phase === "won" && nextYard(g) < 0;
/** The eggs the next leg starts with. */
export const eggsNext = (g: Game): number => Math.min(MAX_EGGS, g.eggs + EGGS_BACK);

/** Everybody there is, and whoever came along if she was never put down. */
const flockOf = (g: Game): Bird[] => withRiders(g.guest ? [...g.towers, g.guest] : g.towers);

/** The next leg, for one that has been won, with the bird of this number, or nobody. */
export function nextLeg(g: Game, id: number, seed: number): Game {
  const next = setOut({ ...g.season!, leg: g.season!.leg + 1 }, g.rules, seed);
  // The counts at the end are for the whole season.
  Object.assign(next, { eggs: eggsNext(g), eggsLost: g.eggsLost, seenOff: g.seenOff, sat: g.sat, dares: g.dares, golden: g.golden, trophy: g.trophy });
  const b = flockOf(g).find((t) => t.id === id);
  // As good as new, but for what she has learnt. Nothing has been spent on her here, so selling her brings in nothing.
  if (b) next.guest = { ...NEW_BIRD, id: GUEST, kind: b.kind, x: 0, y: 0, up: [...b.up], face: 1, spent: 0, aim: b.aim, tally: b.tally, s: statsOf(b.kind, b.up) };
  return next;
}

const stands = new Map<string, boolean>();
/** Whether there is anywhere at all in a yard for a kind of bird to stand. */
export function canStand(map: number, kind: FlockId): boolean {
  const key = `${map}:${kind}`;
  let any = stands.get(key);
  if (any === undefined) {
    const g = newGame(map);
    // Wren goes wherever there is somebody else.
    any = FLOCK[kind].ground === "back";
    for (let x = BOUNDS.x0; x <= BOUNDS.x1 && !any; x += 12) for (let y = BOUNDS.y0; y <= BOUNDS.y1 && !any; y += 12) any = spotFor(g, kind, x, y).ok;
    stands.set(key, any);
  }
  return any;
}

/** What she and her rosettes cost to begin with, whatever was paid. */
const worth = (b: Bird): number => FLOCK[b.kind].cost + (FLOCK[b.kind].paths ?? []).reduce((sum, path, i) => sum + path.slice(0, b.up[i]).reduce((n, step) => n + step.cost, 0), 0);

/** Whether one bird is the other all over again, only better, or was here first. */
const outdoes = (a: Bird, b: Bird): boolean =>
  a !== b && a.kind === b.kind && a.up[0] >= b.up[0] && a.up[1] >= b.up[1] && a.tally >= b.tally && (a.up.join() !== b.up.join() || a.tally > b.tally || a.id < b.id);

/** Who there is to choose from, the best first, and whether she could stand in the next yard. Nobody would want one who is outdone by another of her kind. */
export function choices(g: Game): { bird: Bird; fits: boolean }[] {
  const map = nextYard(g);
  const all = flockOf(g);
  return all
    .filter((b) => !FLOCK[b.kind].once && !all.some((o) => outdoes(o, b)))
    .map((bird) => ({ bird, fits: map >= 0 && canStand(map, bird.kind) }))
    .sort((a, b) => worth(b.bird) - worth(a.bird) || b.bird.tally - a.bird.tally)
    .slice(0, CHOICE);
}

/** Where the bird who has come along would go if she were put down here. */
export const guestSpot = (g: Game, x: number, y: number): Spot => spotFor({ ...g, guest: null }, g.guest!.kind, x, y);

/** Puts her down, for nothing. */
export function settle(g: Game, x: number, y: number): Bird | null {
  const { guest, corn, gift } = g;
  if (!guest || !guestSpot(g, x, y).ok) return null;
  g.guest = null;
  g.corn = Infinity;
  const b = place(g, guest.kind, x, y);
  // She was not bought, and is not the one who has hatched either.
  Object.assign(g, { corn, gift });
  if (!b) {
    g.guest = guest;
    return null;
  }
  Object.assign(b, { up: guest.up, spent: 0, aim: guest.aim, tally: guest.tally });
  restat(g);
  b.hp = b.s.hp || 1;
  return b;
}

/** Makes sense of what a saved game says about its season. */
export function mendSeason(kept: Season | null | undefined, map: number): Season | null {
  if (!kept || !Array.isArray(kept.route)) return null;
  const { route, leg } = kept;
  return route.every((i) => !!YARDS[i]) && route[leg] === map ? { route: [...route], leg } : null;
}
