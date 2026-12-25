import type { Game, RaiderId, Season } from "./types";
import { hardyIn } from "./plans";
import { puzzleOf } from "./puzzles";
import { RAIDERS } from "./raiders";
import { BOUTS, boutPay, isRush, toughBout } from "./rush";
import { bedPay, queueFor, roundPay, toughness } from "./rounds";
import { ROUNDS, YARDS } from "./yards";

// The rounds of a game. An ordinary one plays all of its yard's own rounds, one after another. In a season (season.ts)
// each yard is a leg of ten, picked from its own thirty, and `g.round` counts those: the first is 1, whichever it is.
// So `n` here is always what the counter says, and whoever wants to know what is in that round, or what the weather is,
// has to ask the tables for `ownRound(g, n)`. Nothing else needs to know that there is such a thing as a season.

/** Rounds in a leg. */
export const LEG = 10;
/** Rounds in an open field. They are all its own (see plans.ts). */
export const FIELD_ROUNDS = 20;
/** Eggs that are given back after each. */
export const EGGS_BACK = 3;
/** The first of a yard's own rounds in the first leg of a season, and in the last. The others are an even step apart, up to the yard's last. */
const FIRST = [1, 6] as const;
/** How much of what the later rounds put on to a raider's health is there in the first leg, and in the last. */
const GROWN = [0.2, 1.2] as const;
/** The share of what the rounds left out would have brought in that is paid all the same, with the one before them. */
const MADE_UP = 0.7;

/** How far through a season a leg is, from 0 to 1. */
const through = ({ leg, route }: Season): number => (route.length > 1 ? leg / (route.length - 1) : 1);
const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;

const picked = new Map<string, readonly number[]>();
/** Which of a yard's own rounds a leg is made of. The last is always the yard's last, whoever comes in that. */
export function legRounds(season: Season): readonly number[] {
  const key = `${season.leg}/${season.route.length}`;
  let rounds = picked.get(key);
  if (!rounds) {
    const first = between(FIRST, through(season));
    picked.set(key, (rounds = Array.from({ length: LEG }, (_, i) => Math.round(between([first, ROUNDS], i / (LEG - 1))))));
  }
  return rounds;
}

/** The yard's own round that is played as the `n`th of this game. */
export const ownRound = (g: Pick<Game, "season"> & Partial<Pick<Game, "puzzle">>, n: number): number => (g.puzzle ? (puzzleOf(g)?.weather ?? 1) : !g.season || n < 1 ? n : n > LEG ? ROUNDS + n - LEG : legRounds(g.season)[n - 1]);
/** How many rounds there are to hold. */
export const lastRound = (g: Pick<Game, "season"> & Partial<Pick<Game, "way" | "puzzle">>): number => (g.puzzle ? 1 : g.season ? LEG : g.way === "rush" ? BOUTS : g.way === "field" ? FIELD_ROUNDS : ROUNDS);

/** The eggs there would be if none had ever been lost, room for them or not. */
export const eggsOnce = (g: Game): number => YARDS[g.map].eggs + (g.season ? g.season.leg * EGGS_BACK : 0);

/** In an open field the raiders get tougher sooner than in a yard, as the way to the henhouse gets longer with every round, and by this much a round from this one on. */
const SOONER = 0.075;
const SOONER_FROM = 5;

/** What the health of the raiders in a round is multiplied by. A leg is hard enough without what the yard would add. In a boss rush it hangs on who it is, as well. */
export function toughIn(g: Game, n: number, kind?: RaiderId): number {
  if (isRush(g)) return toughBout(n, kind);
  if (g.way === "field") return Math.max(toughness(n), 1 + Math.max(0, Math.min(n, FIELD_ROUNDS) - SOONER_FROM) * SOONER);
  const own = ownRound(g, n);
  const tough = toughness(own);
  return g.season ? 1 + (tough - 1) * between(GROWN, through(g.season)) : tough * (1 + hardyIn(g.map, own));
}

/** What a yard's own rounds from one to another would have brought in, near enough. */
function madeUp(map: number, from: number, to: number): number {
  let corn = 0;
  for (let own = from; own <= to; own++) corn += roundPay(own) + queueFor(map, own, 0).reduce((sum, c) => sum + RAIDERS[c.kind].corn, 0);
  return Math.round((corn * MADE_UP) / 5) * 5;
}

const pays = new Map<string, number>();
/** Corn for holding a round. In a leg it makes up for the ones left out before the next. */
export function payIn(g: Game, n: number): number {
  if (isRush(g)) return boutPay(n);
  const own = ownRound(g, n);
  if (!g.season || n >= LEG) return roundPay(own);
  const next = ownRound(g, n + 1);
  const key = `${g.map}:${own}:${next}`;
  let pay = pays.get(key);
  if (pay === undefined) pays.set(key, (pay = roundPay(own) + madeUp(g.map, own + 1, next - 1)));
  return pay;
}

/** The same for one vegetable bed, in a yard that has them. */
export function bedsMadeUp(from: number, to: number): number {
  let corn = 0;
  for (let own = from; own <= to; own++) corn += bedPay(own);
  return Math.round(corn * MADE_UP);
}

/** What a leg begins with: what its yard always does, and something for the rounds before its first. */
export const legCorn = (map: number, season: Season): number =>
  YARDS[map].corn + madeUp(map, 1, legRounds(season)[0] - 1) + (YARDS[map].beds?.length ?? 0) * bedsMadeUp(1, legRounds(season)[0] - 1);
