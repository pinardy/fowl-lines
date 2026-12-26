import type { Coming, Dare, DareId, FlockId, Game } from "./types";
import { tricksIn } from "./abilities";
import { isBelow } from "./burrows";
import { RUSH, failDare, isTrying, lineOn, murkOf } from "./dared";
import { FLOCK } from "./flock";
import { halved } from "./honours";
import { lastRound, ownRound, payIn } from "./legs";
import { dice, marketAfter } from "./market";
import { RAIDERS } from "./raiders";
import { restat } from "./restat";
import { rainsIn } from "./river";
import { HZ, kindsIn, queueFor } from "./rounds";
import { setPieceOf } from "./setpieces";
import { YARDS, pathsOf, toHenhouse } from "./yards";

// Dares: now and then, before a round, some extra corn for holding it a harder way. Taking one is up to the player, and
// leaving it costs nothing. It goes away by itself when the round is sent.
//
// `g.dare` is the one there is, from when it is offered until its round is held, and it is written down with the game. Which
// rounds have one, and which one it is, hang on the game's seed. While it is on, everything counts until its round is held,
// whoever else has been sent out on top of it in the meantime. What each does to the rules is asked of dared.ts.

interface Def {
  /** What it says on the card. Four words are plenty. */
  says(g: Game, dare: Dare): string;
  /** The share of what the round brings in that it pays. */
  pays: number;
  /** Whether it makes any sense in this yard, before this round. */
  fits(g: Game, round: number): boolean;
}

/** Nobody else is ever left to sleep: the rest do something for the others, or go off for a walk. */
const SLEEPERS: readonly FlockId[] = ["henrietta", "pip", "clover", "puddles", "ziggy", "duke", "turkey"];
/** The share of the flock, by what has been spent on it, that can be spared. Less would not be missed. */
const MISSED = 0.08;
const SPARED = 0.4;
/** Fewer raiders than this are no crowd. */
const CROWD = 8;
/** Kinds with a trick to do, for it to matter that nobody may. */
const TRICKY = 2;
/**
 * The line and the clock go by how the last raiders got on, so that they are never out of the question, nor given away. The
 * line is where the furthest of them got to, and this share of the path further on. Nobody is asked for a line this near the
 * henhouse, or this near the hedge.
 */
const LEEWAY = 0.03;
const NEAR = 0.14;
const HEDGE = 170;
/** The clock allows for as long as they took, within reason, in seconds. */
const LEAST = 10;
const MOST = 45;

const isBoss = (g: Game, round: number): boolean => kindsIn(g.map, ownRound(g, round)).some((kind) => RAIDERS[kind].boss);
const pieceIn = (g: Game, round: number) => setPieceOf(g.map, ownRound(g, round));

/** Whose turn it could be to sleep, and the share of the flock they are. */
function sleepers(g: Game): { kind: FlockId; share: number }[] {
  const all = g.towers.reduce((sum, b) => sum + worthOf(b), 0);
  return SLEEPERS.map((kind) => ({ kind, share: g.towers.reduce((sum, b) => sum + (b.kind === kind ? worthOf(b) : 0), 0) / Math.max(1, all) })).filter(({ share }) => share >= MISSED && share <= SPARED);
}
/** One who came along or was hatched cost nothing, and is worth something all the same. */
const worthOf = (b: Game["towers"][number]): number => Math.max(b.spent, FLOCK[b.kind].cost);

export const DARES: Record<DareId, Def> = {
  tricks: { says: () => "No tricks", pays: 0.2, fits: (g) => tricksIn(g).length >= TRICKY },
  line: { says: () => "Nobody past the line", pays: 0.25, fits: (g) => lineFor(g) > NEAR * shortest(g.map) },
  rush: {
    says: () => "All in a rush",
    pays: 0.2,
    // The cart would have no head start, nor would the chick.
    fits: (g, round) => pieceIn(g, round) !== "cart" && pieceIn(g, round) !== "chick" && queueFor(g.map, ownRound(g, round), 0).length >= CROWD,
  },
  tough: { says: () => "A third tougher", pays: 0.25, fits: () => true },
  clock: { says: (_, dare) => `All gone in ${dare.secs} seconds`, pays: 0.25, fits: (g) => g.lately.took > 0 },
  both: {
    says: () => "Two rounds at once",
    pays: 0.2,
    // Nobody is to be met or flooded without a word.
    fits: (g, round) => round + 1 < lastRound(g) && !isBoss(g, round + 1) && !rainsIn(g.map, ownRound(g, round + 1)),
  },
  sleep: { says: (_, dare) => `Let ${FLOCK[dare.kind!].name} sleep`, pays: 0.25, fits: (g) => sleepers(g).length > 0 },
  murk: {
    says: (g) => (murkOf(g.map) === "fog" ? "In thick fog" : "Lights out"),
    pays: 0.2,
    // It has to be a change, and fog does not lie where there is always a wind.
    fits: (g, round) => pieceIn(g, round) === null && YARDS[g.map].time !== "night" && !YARDS[g.map].winds,
  },
};
const IDS = Object.keys(DARES) as DareId[];

/** The first round there can be one before, and the most chances let go by before the first, and between one and the next. */
const FIRST = 3;
const WAIT = 2;
const APART = 3;

/** Further from the henhouse than any hedge. */
const FAR = 1e5;

/** Whether one is offered before a round. Never for a boss, the last round, or on top of a market. */
export function isDareRound(g: Game, round: number): boolean {
  const roll = dice(Math.imul(g.seed, 104729));
  let wait = Math.floor(roll() * WAIT);
  for (let n = FIRST; n <= round; n++) {
    if (n === lastRound(g) || isBoss(g, n) || marketAfter(g, n - 1)) {
      if (n === round) return false;
    } else if (wait > 0) wait--;
    else if (n === round) return true;
    else wait = 1 + Math.floor(roll() * APART);
  }
  return false;
}

/** What a round brings in, near enough: for holding it, and for everybody in it. */
const takings = (g: Game, round: number): number => halved(g, payIn(g, round)) + queueFor(g.map, ownRound(g, round), 0).reduce((sum, c) => sum + halved(g, RAIDERS[c.kind].corn), 0);

/** Seconds to see a round off in. */
function timeFor(g: Game, round: number): number {
  const last = Math.max(...queueFor(g.map, ownRound(g, round), 0).map((c) => c.at)) / HZ;
  return Math.ceil((last + Math.max(LEAST, Math.min(MOST, g.lately.took / HZ))) / 5) * 5;
}

/** The shortest way there is through a yard, and how far from the henhouse to draw a line. */
const shortest = (map: number): number => Math.min(...pathsOf(map).map((_, lane) => toHenhouse(map, lane, 0)));
const lineFor = (g: Game): number => Math.min(shortest(g.map) - HEDGE, g.lately.left - LEEWAY * shortest(g.map));

/** Offers one before the next round, if it is one of those. Each of them has its turn before any comes round again. */
export function offerDare(g: Game) {
  g.dare = null;
  const round = g.round + 1;
  if (g.way !== "yard" || g.phase !== "build" || !isDareRound(g, round)) return;
  const roll = dice(Math.imul(g.seed, 15485863) + round);
  const fit = IDS.filter((id) => DARES[id].fits(g, round));
  let left = fit.filter((id) => !g.dared.includes(id));
  if (!left.length) {
    g.dared = g.dared.slice(-1);
    left = fit.filter((id) => !g.dared.includes(id));
  }
  if (!left.length) return;
  const id = left[Math.floor(roll() * left.length)];
  g.dared.push(id);
  const nap = id === "sleep" ? sleepers(g) : [];
  const last = id === "both" ? round + 1 : round;
  let brings = 0;
  for (let n = round; n <= last; n++) brings += takings(g, n);
  g.dare = {
    id,
    round,
    last,
    pay: Math.max(5, Math.round((brings * DARES[id].pays) / 5) * 5),
    state: "open",
    kind: nap.length ? nap[Math.floor(roll() * nap.length)].kind : null,
    line: id === "line" ? Math.round(lineFor(g)) : 0,
    secs: id === "clock" ? timeFor(g, round) : 0,
    by: 0,
  };
}

/** Takes the one on offer, or puts it back. Only before its round is sent. */
export function takeDare(g: Game): boolean {
  if (!g.dare || g.phase !== "build") return false;
  g.dare.state = g.dare.state === "taken" ? "open" : "taken";
  return true;
}

/** Once a round has been called in the quiet: one that was not taken is gone, and one that was is on. */
export function beginDare(g: Game) {
  const { dare } = g;
  g.lately = { left: FAR, out: g.tick, took: 0 };
  if (dare?.state !== "taken") {
    g.dare = null;
    return;
  }
  dare.by = g.tick + dare.secs * HZ;
  if (dare.id === "murk") restat(g);
}

/** Who comes when, if they are in a rush. */
export function rushed(g: Game, coming: Coming[]): Coming[] {
  return isTrying(g, "rush") ? coming.map((c) => (c.round > g.dare!.last ? c : { ...c, at: g.tick + Math.ceil((c.at - g.tick) * RUSH) })) : coming;
}

/** Keeps an eye on the raiders, and sees whether the one that is on is still good. */
export function tickDare(g: Game) {
  if (g.phase !== "wave") return;
  const { lately } = g;
  let left = FAR;
  for (const r of g.raiders) if (!RAIDERS[r.kind].boss) left = Math.min(left, toHenhouse(g.map, r.lane, r.d));
  lately.left = Math.min(lately.left, left);
  if (g.queue.length) lately.out = g.tick;
  lately.took = g.tick - lately.out;
  if (isTrying(g, "line") && g.raiders.some((r) => !isBelow(r) && r.d > lineOn(g.map, r.lane, g.dare!.line))) failDare(g, "line");
  if (isTrying(g, "clock") && g.tick > g.dare!.by) failDare(g, "clock");
}

/** Pays for it, if it is still good when the last of its rounds is held. */
export function endDare(g: Game) {
  const { dare } = g;
  if (!dare || g.round < dare.last) return;
  g.dare = null;
  if (dare.id === "murk") restat(g);
  if (dare.state !== "taken") return;
  g.corn += dare.pay;
  g.dares++;
  g.events.push({ t: "dared", won: true, n: dare.pay });
}

/** Seconds left on the clock, if there is one. */
export const secondsLeft = (g: Game): number => (isTrying(g, "clock") ? Math.max(0, Math.ceil((g.dare!.by - g.tick) / HZ)) : 0);

/** Makes sense of what a saved game says about one. */
export function mendDare(g: Game) {
  g.dared = Array.isArray(g.dared) ? g.dared.filter((id) => IDS.includes(id)) : [];
  g.dares = Math.max(0, Math.floor(Number(g.dares)) || 0);
  const { left, out, took } = g.lately ?? {};
  g.lately = { left: Number(left) || 0, out: Number(out) || 0, took: Number(took) || 0 };
  const { dare } = g;
  const there = g.phase === "build" ? dare?.round === g.round + 1 : g.phase === "wave" && !!dare && dare.last > g.round && dare.state !== "open";
  if (!dare || !IDS.includes(dare.id) || !Number.isFinite(dare.pay) || !there || (dare.id === "sleep" && !FLOCK[dare.kind!])) g.dare = null;
}
