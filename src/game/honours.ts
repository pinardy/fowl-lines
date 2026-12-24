import type { FlockId, Game, MedalId, RuleId } from "./types";
import { ROUNDS } from "./yards";

// Reasons to come back: the medals a yard can be won with, and the handicaps it can be played under.

/** The most birds at once for "Small flock", and the rounds to send early for "In a hurry". */
export const FEW = 12;
export const HURRIED = 15;

export interface Medal {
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
  { id: "hurry", name: "In a hurry", text: `Send ${HURRIED} rounds early, each with half the last one still about.`, won: (g) => g.hurried >= HURRIED },
];

/** The medals a game has earned, asked once, as the last round is held. One that was begun before anybody was counting only gets the first. */
export const medalsFor = (g: Game): MedalId[] => MEDALS.filter((m) => m.id === "held" || (g.watched && m.won(g))).map((m) => m.id);

export interface Rule {
  id: RuleId;
  name: string;
  text: string;
}

export const RULES: readonly Rule[] = [
  { id: "lean", name: "Lean harvest", text: "Raiders and rounds pay half the corn. Goldie still finds all of hers." },
  { id: "swift", name: "Swift raiders", text: "Every raider is a quarter faster." },
  { id: "keeps", name: "For keeps", text: "No selling. Where you put her is where she stays." },
  { id: "pairs", name: "Two of a kind", text: "Never more than two of the same chicken in the yard." },
];

/** How much faster swift raiders go. */
export const SWIFT = 1.25;
/** The most of any one bird under "Two of a kind". */
export const PAIR = 2;

export const isMedal = (id: unknown): id is MedalId => MEDALS.some((m) => m.id === id);
export const isRule = (id: unknown): id is RuleId => RULES.some((r) => r.id === id);

/** What a raider or a round pays in this yard. */
export const halved = (g: Game, corn: number): number => (g.rules.includes("lean") ? Math.floor(corn / 2) : corn);
/** There are as many of this bird as the handicaps allow. */
export const isFull = (g: Game, kind: FlockId): boolean => g.rules.includes("pairs") && g.towers.filter((b) => b.kind === kind).length >= PAIR;
