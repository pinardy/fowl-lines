import type { Bird, Game, RaiderId } from "./types";
import { eggsOf, nightIn, putAway, type Night, type Terms } from "./fox";
import { newGame } from "./fresh";
import { withRiders } from "./state";
import { YARDS } from "./yards";

// Two players and one phone. Each of them has a flock of their own, in the same yard with the same corn, and each is the
// fox who comes for the other's. So a turn is two things: a raid on theirs, and then a look at your own, before the phone
// goes back. Whoever goes first has nobody to raid yet, and has one more raid at the end to make up for it.
//
//   Red:  sets out                  raids, mends               raids, mends               raids
//   Blue:           raids, sets out               raids, mends               raids, mends
//
// A raid is one of a night's as the fox (fox.ts), with its own terms, and nothing is written down: it is over in ten minutes.

/** Red is 0, and Blue is 1. */
export type Side = 0 | 1;
export const SIDES: readonly Side[] = [0, 1];
export const other = (side: Side): Side => (side ? 0 : 1);

export const DUEL_RAIDS = 3;
/** The larder is the same for both, and so is who has turned up. */
const LARDER: Omit<Terms, "corn"> = { raids: DUEL_RAIDS, allowed: [32, 52, 82], like: [1, 3, 4] };
/** Corn to set out with, and to mend with after each raid but the last. */
const CORN: readonly number[] = [500, 250, 300];

/**
 * The yards there are to pick from, and how much of the corn there is in each, as some of them are a good deal harder to
 * hold. They are ones where nothing has to be minded during a raid, as whoever could do it has not got the phone, and all
 * on one page, as nobody wants to wait while somebody else reads a list.
 */
export const DUEL_YARDS: Readonly<Record<string, number>> = {
  "Long Meadow": 1,
  "Mill Pond": 1.25,
  "Two Gaps": 1.25,
  "Old Orchard": 1.05,
  "The Barn": 1.25,
  "The Railway": 1,
};

/** To the nearest 10. */
export const termsIn = (map: number): Terms => ({ ...LARDER, corn: CORN.map((corn) => Math.round((corn * (DUEL_YARDS[YARDS[map].name] ?? 1)) / 10) * 10) });

/** Eggs in each henhouse. That is more than there usually are, so that there is hardly ever a last one. */
export const EGGS = 40;

export type Part = "pass" | "raid" | "guard" | "end";

export interface Duel {
  map: number;
  /** Who set out first. */
  first: Side;
  /** Counted from 0. Every other one is the same player's. */
  turn: number;
  part: Part;
  /** Each player's own flock, and what the other has done to it. */
  yards: [Night, Night];
  /** How the birds were when somebody began to see to them, by number, so that the other can be shown who is new. */
  before: Record<number, string>;
}

function newYard(map: number): Night {
  const terms = termsIn(map);
  const g: Game = { ...newGame(map), way: "duel", eggs: EGGS, corn: terms.corn![0] };
  return nightIn(g, terms);
}

export const newDuel = (map: number, first: Side = 0): Duel => ({ map, first, turn: 0, part: "pass", yards: [newYard(map), newYard(map)], before: {} });

/** Whose turn it is. */
export const holderOf = (d: Duel): Side => (d.turn % 2 ? other(d.first) : d.first);
/** The flock they look after, and the one they raid. */
export const ownOf = (d: Duel): Night => d.yards[holderOf(d)];
export const theirsOf = (d: Duel): Night => d.yards[other(holderOf(d))];
/** The eggs a player has got away with. */
export const hoard = (d: Duel, side: Side): number => eggsOf(d.yards[other(side)]);

/** The last turn there is. */
const LAST = DUEL_RAIDS * 2;

/** What there is to do in this turn. There is nobody to raid in the first, and nothing to mend for in the last, nor in a yard with no eggs left. */
export function partsOf(d: Duel): Part[] {
  const parts: Part[] = [];
  if (d.turn > 0 && !theirsOf(d).over) parts.push("raid");
  if (d.turn < LAST && !ownOf(d).over) parts.push("guard");
  return parts;
}

const marksOf = (b: Bird): string => `${b.up} ${b.x} ${b.y}`;

/** On to whatever comes next. */
export function goOn(d: Duel) {
  if (d.part === "end") return;
  if (d.part === "guard") {
    const { g, news } = ownOf(d);
    putAway(ownOf(d));
    if (news) news.birds = withRiders(g.towers).filter((b) => d.before[b.id] !== marksOf(b)).map(({ id, kind }) => ({ id, kind }));
  }
  const parts = partsOf(d);
  // A raid that is over for good is gone from the list, but then it is still whatever comes first that is next.
  const next = parts[parts.indexOf(d.part) + 1];
  if (next === "guard") d.before = Object.fromEntries(withRiders(ownOf(d).g.towers).map((b) => [b.id, marksOf(b)]));
  if (next) return void (d.part = next);
  do d.turn++;
  while (d.turn <= LAST && !partsOf(d).length);
  d.part = d.turn > LAST ? "end" : "pass";
}

/** Back to the birds, if the phone has not been taken yet. */
export function goBack(d: Duel): boolean {
  if (!canGoBack(d)) return false;
  d.turn--;
  d.part = "guard";
  const n = ownOf(d);
  n.g.corn += n.kept;
  n.kept = 0;
  return true;
}
/** Only straight after somebody has said that their flock was ready. */
export const canGoBack = (d: Duel): boolean => d.part === "pass" && d.turn > 0 && partsOf({ ...d, turn: d.turn - 1 }).includes("guard");

/** Who has the most eggs, or null if it is a draw. */
export function winnerOf(d: Duel): Side | null {
  const [red, blue] = SIDES.map((side) => hoard(d, side));
  return red === blue ? null : red > blue ? 0 : 1;
}

/** Where they are among all the yards. */
export const duelYards = (): number[] => Object.keys(DUEL_YARDS).map((name) => YARDS.findIndex((yard) => yard.name === name)).filter((map) => map >= 0);

/** Those who got to the henhouse in the last raid on a yard, once each, for whoever has to do something about it. */
export const gotIn = ({ gone }: Night): RaiderId[] => [...new Set(gone.filter(({ far }) => far > 0.98).map(({ kind }) => kind))];
