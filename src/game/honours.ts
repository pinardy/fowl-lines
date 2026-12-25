import type { Bird, FlockId, Game, MedalId, RuleId } from "./types";
import { everyBird } from "./state";
import { ROUNDS } from "./yards";

// Reasons to come back: the medals a yard can be won with, and the handicaps it can be played under.

/** The most birds at once for "Small flock", and the rounds to send early for "In a hurry". */
export const FEW = 15;
export const HURRIED = 15;

interface Medal {
  id: MedalId;
  name: string;
  /** What it is for. */
  text: string;
  won(g: Game): boolean;
}

/** In the order they are pinned up. All of them are for holding every round; most want something else besides. */
export const MEDALS: readonly Medal[] = [
  { id: "held", name: "Yard held", text: `Hold all ${ROUNDS} rounds.`, won: () => true },
  { id: "eggs", name: "Every egg", text: "Never lose an egg.", won: (g) => g.eggsLost === 0 },
  { id: "goldie", name: "No Goldie", text: "Never put Goldie down.", won: (g) => !g.goldie },
  { id: "few", name: "Small flock", text: `Never have more than ${FEW} chickens at once.`, won: (g) => g.peak <= FEW },
  { id: "hurry", name: "In a hurry", text: `Send ${HURRIED} rounds early, with half the last one left.`, won: (g) => g.hurried >= HURRIED },
  { id: "golden", name: "Golden egg", text: "Keep the golden egg to the end.", won: (g) => g.golden },
];

/** The medals a game has earned, asked once, as the last round is held. One that was begun before anybody was counting only gets the first, and a leg of a season gets none. */
export const medalsFor = (g: Game): MedalId[] => g.season || g.way !== "yard" ? [] : MEDALS.filter((m) => m.id === "held" || (g.watched && m.won(g))).map((m) => m.id);

/** The bird who has seen off the most of those with a place in the yard, or nobody if none of them has. Of two as good as each other, it is whoever was there first. */
export const bestBird = (g: Game): Bird | undefined => everyBird(g).reduce<Bird | undefined>((best, b) => (b.tally > (best?.tally ?? 0) || (b.tally > 0 && b.tally === best?.tally && b.id < best.id) ? b : best), undefined);

interface Rule {
  id: RuleId;
  name: string;
  text: string;
}

export const RULES: readonly Rule[] = [
  { id: "lean", name: "Lean harvest", text: "Raiders and rounds pay half the corn." },
  { id: "swift", name: "Swift raiders", text: "Every raider is a quarter faster." },
  { id: "keeps", name: "For keeps", text: "No selling." },
  { id: "pairs", name: "Two of a kind", text: "No more than two of any chicken." },
  { id: "notricks", name: "No tricks", text: "Chickens can't do their tricks." },
  { id: "nostop", name: "No stopping", text: "The yard can't be paused." },
];

/** How much faster swift raiders go. */
export const SWIFT = 1.25;
/** The most of any one bird under "Two of a kind". */
export const PAIR = 2;

export const isMedal = (id: unknown): id is MedalId => MEDALS.some((m) => m.id === id);
export const isRule = (id: unknown): id is RuleId => RULES.some((r) => r.id === id);

/** What a raider or a round pays in this yard, which is nothing in a puzzle: what there is to spend is all there is. */
export const halved = (g: Game, corn: number): number => (g.puzzle ? 0 : g.rules.includes("lean") ? Math.floor(corn / 2) : corn);
/** There are as many of this bird as the handicaps allow, one who has come along and is still waiting counted in. */
export const isFull = (g: Game, kind: FlockId): boolean => g.rules.includes("pairs") && everyBird(g).filter((b) => b.kind === kind).length + Number(g.guest?.kind === kind) >= PAIR;
