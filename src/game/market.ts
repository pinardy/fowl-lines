import type { Bird, FlockId, Game, PerkId } from "./types";
import { FLOCK, FLOCK_ORDER, canUpgrade } from "./flock";
import { isFull } from "./honours";
import { lastRound } from "./legs";
import { MARKET_LATER, PERKS, isPerk, type Perk } from "./perks";
import { cornFor } from "./purse";
import { restat } from "./restat";
import { isRush } from "./rush";
import { everyBird, has } from "./state";
import { ROUNDS } from "./yards";

// Market day. Every few rounds a stall is set out with three things on it, and the player takes one, which is theirs for
// the rest of the game. The things themselves are in perks.ts.
//
// `g.owed` is how many markets there are still to be had, the one on the table counted in, and `g.offer` is what is on the
// table, which is written down with the game. Nothing takes an offer away but picking from it.

/** Rounds between markets, up to the last round. */
const MARKET_EVERY = 5;
/** Things on the stall. */
const ON_OFFER = 3;

/** The share of the price left on for a kind of bird never had before, and for a rosette that is cheap. */
const NEW_FACE = 0.5;
const RIBBON = 0.8;

/** Whether there is a market after this round. */
export const isMarketRound = (round: number): boolean => (round < ROUNDS ? round > 0 && round % MARKET_EVERY === 0 : round > ROUNDS && (round - ROUNDS) % MARKET_LATER === 0);
/** The same for a leg of a season, which is short, so they come sooner. There is none for the last round alone, nor any in a boss rush. */
const LEG_EVERY = 3;
export const marketAfter = (g: Game, round: number): boolean => !isRush(g) && (g.season ? round > 0 && round % LEG_EVERY === 0 && round < lastRound(g) - 1 : isMarketRound(round));

/** Numbers from 0 to 1, always the same ones for the same seed. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** What would be on the stall now: some of what is useful and not taken yet, of different sorts if that can be done. */
export function drawOffer(g: Game): PerkId[] {
  const roll = dice(Math.imul(g.seed, 7919) + Math.imul(g.perks.length + 1, 104729));
  const left = PERKS.filter((p) => !has(g, p.id) && (p.use?.(g) ?? true));
  for (let i = left.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [left[i], left[j]] = [left[j], left[i]];
  }
  const picked: Perk[] = [];
  for (const p of left) if (picked.length < ON_OFFER && !picked.some((q) => q.sort === p.sort)) picked.push(p);
  for (const p of left) if (picked.length < ON_OFFER && !picked.includes(p)) picked.push(p);
  return picked.map((p) => p.id);
}

/** Sets out the stall if one is owed and the yard is quiet, or says that it is still there. Once there is nothing left to sell, nobody comes. */
export function openMarket(g: Game) {
  if (g.owed <= 0 || g.phase !== "build") return;
  if (!g.offer.length) g.offer = drawOffer(g);
  if (g.offer.length) g.events.push({ t: "market" });
  else g.owed = 0;
}

/** Takes something off the stall. If another market is owed, it is set out straight away. */
export function takePerk(g: Game, id: PerkId): boolean {
  if (!g.offer.includes(id)) return false;
  g.perks.push(id);
  g.owed--;
  g.offer = [];
  if (id === "twice") for (const b of g.towers) if (FLOCK[b.kind].once) b.left = 1;
  restat(g);
  openMarket(g);
  return true;
}

/** Makes sense of what a saved game says about its markets. One from before there were any starts from the round it is at. */
export function mendMarket(g: Game) {
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? [...new Set(v as T[])] : []);
  g.perks = list<PerkId>(g.perks).filter(isPerk);
  g.offer = list<PerkId>(g.offer).filter((id) => isPerk(id) && !has(g, id));
  g.owed = Math.max(g.offer.length ? 1 : 0, Math.floor(Number(g.owed)) || 0);
  g.had = list<FlockId>([...list(g.had), ...everyBird(g).map((b) => b.kind), ...(g.goldie ? ["goldie"] : [])]);
}

// What things cost. Every price that is shown or paid is asked here.

/** To the nearest 5. */
const tidy = (corn: number): number => Math.round(corn / 5) * 5;

/** What a bird costs to buy, and what one costs now, which is nothing for whoever has just hatched. */
const fullCost = (g: Game, kind: FlockId): number => (has(g, "faces") && !g.had.includes(kind) ? tidy(FLOCK[kind].cost * NEW_FACE) : FLOCK[kind].cost);
export const birdCost = (g: Game, kind: FlockId): number => (g.gift === kind || g.puzzle?.hand.includes(kind) ? 0 : fullCost(g, kind));

/** Whether there is corn for one more of a kind of bird, and room for her under the handicaps. */
export const canBuy = (g: Game, kind: FlockId): boolean => cornFor(g, kind) >= birdCost(g, kind) && !isFull(g, kind);

/** What a step on one of a bird's paths costs now. */
export function stepCost(g: Game, kind: FlockId, path: number, i: number): number {
  const { cost } = FLOCK[kind].paths![path][i];
  return has(g, path === 0 ? "red" : "blue") ? tidy(cost * RIBBON) : cost;
}

/** Whether a bird has a next step on one of her paths, and there is corn for it now. */
export const canStep = (g: Game, b: Bird, path: number): boolean => !!FLOCK[b.kind].paths && canUpgrade(b.up, path) && cornFor(g, b.kind) >= stepCost(g, b.kind, path, b.up[path]);

/** What it would cost to have a bird like this one again. Nobody sells for more, or a perk would be a way to make corn. */
export function costAgain(g: Game, b: Bird): number {
  let sum = fullCost(g, b.kind);
  for (const path of [0, 1]) for (let i = 0; i < b.up[path]; i++) sum += stepCost(g, b.kind, path, i);
  return sum;
}

/** Every price in the shop, in its order, as one string, so that the shop is only drawn again when one changes. */
export const pricesIn = (g: Game): string => FLOCK_ORDER.map((kind) => birdCost(g, kind)).join();
