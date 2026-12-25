import type { Coming, Game, Raider, RaiderId } from "./types";
import { isTrying, murkOf } from "./dared";
import { halved } from "./honours";
import { lastRound, ownRound } from "./legs";
import { RAIDERS } from "./raiders";
import { type Heads, bossesFirst, kindsIn, queueFor, roundPay } from "./rounds";
import { isRush } from "./rush";
import { type SetPieceId, setPieceOf } from "./setpieces";
import { has } from "./state";

// Sending the next round before the last one is finished: which rounds are out, whether another can join them, and
// what it pays. `g.round` stays what it always was, the rounds held so far, and `g.sent` is the last one called.

/** The most rounds that can be out at once. */
export const MOST_OUT = 3;
/** A round sent early pays this share of its usual corn, for each round it lands on top of that is all still there. */
export const EARLY_SHARE = 0.6;
/** A round sent early counts towards the medal if at least this much of the one before it was still about. */
export const BRAVE = 0.5;

/** The last round to have been sent. Between rounds, that is the last one held. */
export const latestRound = (g: Game): number => (g.phase === "wave" ? Math.max(g.sent, g.round + 1) : g.round);

/** The first and last of the rounds being played. Between rounds both are the last one held, or 1 to begin with. */
export function roundsOut(g: Game): [first: number, last: number] {
  const last = Math.max(1, latestRound(g));
  return [g.phase === "wave" ? g.round + 1 : last, last];
}

/**
 * Whether fog, say, is down now. A set piece is on from when its round is sent until that round is held, whatever else is
 * out by then, so two can be on together.
 */
export function isOn(g: Game, piece: SetPieceId): boolean {
  if (g.phase !== "wave") return false;
  for (let round = g.round + 1; round <= latestRound(g); round++) if (setPieceOf(g.map, ownRound(g, round)) === piece) return true;
  return isTrying(g, "murk") && murkOf(g.map) === piece;
}

/** Whether anybody from this round, or one before it, is still behind the hedge or in the yard. */
export const isAbout = (g: Game, round: number): boolean => g.raiders.some((r) => r.round <= round) || g.queue.some((c) => c.round <= round);

/** Who is still to be seen off in the rounds that are out, and how many of each: any boss, and then the others by round, in the order they turned up. */
export function headsLeft(g: Game): Heads[] {
  const left = new Map<RaiderId, number>();
  for (let round = g.round + 1; round <= latestRound(g); round++) for (const kind of kindsIn(g.map, ownRound(g, round))) left.set(kind, 0);
  for (const r of [...g.raiders, ...g.queue]) left.set(r.kind, (left.get(r.kind) ?? 0) + 1);
  return bossesFirst([...left].filter(([, n]) => n > 0));
}

/** Somebody a rat king has got up is worth nothing, or seeing them off twice would make a round look fuller than it is. */
const worth = (all: readonly (Coming | Raider)[]): number => all.reduce((sum, r) => sum + RAIDERS[r.kind].corn * ("hp" in r ? (r.risen ? 0 : Math.max(0, r.hp / r.max)) : 1), 0);
/** What each round of each yard is worth, once it has been asked. */
const whole = new Map<string, number>();
/** How much of a round is still about, from 0 to 1, going by what its raiders are worth and how hurt they are. */
export function shareLeft(g: Game, round: number): number {
  const own = ownRound(g, round);
  const key = `${g.map}:${own}`;
  let all = whole.get(key);
  if (all === undefined) whole.set(key, (all = worth(queueFor(g.map, own, 0))));
  const mine = (r: Coming | Raider) => r.round === round;
  return all > 0 ? Math.min(1, (worth(g.raiders.filter(mine)) + worth(g.queue.filter(mine))) / all) : 0;
}

/** Why the next round cannot be sent on top of what is out, or nothing if it can. */
export function whyNotEarly(g: Game): string {
  if (g.phase !== "wave") return "Nobody is about";
  if (isRush(g)) return "One at a time";
  const last = latestRound(g);
  if (last >= lastRound(g) && !g.onward) return "The last round";
  if (last - g.round >= MOST_OUT) return `${MOST_OUT} rounds out`;
  return "";
}

/** Corn for sending the next round now, in fives: more, the more of the rounds already out is still to be dealt with. */
export function earlyCorn(g: Game): number {
  const last = latestRound(g);
  let left = 0;
  for (let round = g.round + 1; round <= last; round++) left += shareLeft(g, round);
  return halved(g, Math.max(5, Math.round((roundPay(ownRound(g, last + 1)) * EARLY_SHARE * left) / 5) * 5) * (has(g, "hurry") ? 2 : 1));
}
