import type { Game, MedalId, RuleId, TrophyId } from "../game/types";
import { newField } from "../game/fencing";
import { newGame } from "../game/fresh";
import { isMedal, isRule } from "../game/honours";
import { revive } from "../game/revive";
import { heldSoFar, isOver, newSeason } from "../game/season";
import { newRush } from "../game/showground";
import { rivalAgain } from "../game/swap";
import { isTrophy, trophiesFrom } from "../game/trophies";
import { newTeam } from "../game/team";
import { ROUNDS, YARDS } from "../game/yards";

// What is kept in the browser between visits.

export interface Store {
  /** For each yard, the furthest round held, and whether it has been won. */
  best: number[];
  won: boolean[];
  /** For each yard, the medals won there, and the handicaps it has been won under. */
  medals: MedalId[][];
  ruled: RuleId[][];
  /** The handicaps picked for the next yard to be started. */
  rules: RuleId[];
  /** The kinds of raider that have turned up before. */
  met: string[];
  muted: boolean;
  music: boolean;
  /** The "How to play" page has been seen. */
  shown: boolean;
  /** The game that was going on, to carry on with. */
  game: Game | null;
  /** The same for a season, which is kept apart, so that either can wait for the other. */
  away: Game | null;
  /** The most rounds held in one season, whether one has been seen through to the end, and the handicaps that was done under. */
  season: { best: number; won: boolean; ruled: RuleId[] };
  /** The puzzles that have been solved, by name. */
  solved: string[];
  /** For each yard, the most eggs got out of it in one go by being the fox. */
  stolen: number[];
  /** What a fox does has been explained. */
  foxed: boolean;
  /** And what the golden egg is for. */
  gilded: boolean;
  /** The open field that was going on, and how far one has ever been held. */
  open: Game | null;
  field: { best: number; won: boolean };
  /** The most bosses ever seen off in one rush, and whether that was all of them. */
  rush: { best: number; won: boolean };
  /** The rush that was going on. */
  parade: Game | null;
  /** The game two players on the same side were in, and how far two have ever held a yard together. */
  pair: Game | null;
  team: { best: number; won: boolean };
  /** The sheepdog has been sent somewhere, so there is no more need to say how. */
  herded: boolean;
  /** The friend's field that was going on (see game/swap.ts). It is no part of how far the player's own have been held. */
  visit: Game | null;
  /** The trophy picked to bring to the next game. Which there are to pick from goes by the yards that have been won. */
  trophy: TrophyId | null;
}

/** Changes some of what is kept, worked out from what is there now. */
export type Change = (change: (store: Store) => Partial<Store>) => void;

const KEY = "fowl-lines:v1";

const blank = (): Store => ({ best: YARDS.map(() => 0), won: YARDS.map(() => false), medals: YARDS.map(() => []), ruled: YARDS.map(() => []), rules: [], met: [], muted: false, music: true, shown: false, game: null, away: null, season: { best: 0, won: false, ruled: [] }, solved: [], stolen: YARDS.map(() => 0), foxed: false, gilded: false, open: null, field: { best: 0, won: false }, rush: { best: 0, won: false }, parade: null, pair: null, team: { best: 0, won: false }, herded: false, visit: null, trophy: null });

/** The things out of `from` that are really one of `is`, once each. */
const only = <T,>(from: unknown, is: (v: unknown) => v is T): T[] => (Array.isArray(from) ? [...new Set(from.filter(is))] : []);

/** Reads what is kept, or anything that ought to look like it, and drops whatever does not make sense. */
export function readStore(from?: unknown): Store {
  const out = blank();
  try {
    const raw = (from ?? JSON.parse(localStorage.getItem(KEY) ?? "null")) as Partial<Store> | null;
    if (!raw || typeof raw != "object") return out;
    if (Array.isArray(raw.best)) raw.best.forEach((v, i) => i < out.best.length && (out.best[i] = Number(v) || 0));
    if (Array.isArray(raw.won)) raw.won.forEach((v, i) => i < out.won.length && (out.won[i] = !!v));
    if (Array.isArray(raw.medals)) raw.medals.forEach((v, i) => i < out.medals.length && (out.medals[i] = only(v, isMedal)));
    if (Array.isArray(raw.ruled)) raw.ruled.forEach((v, i) => i < out.ruled.length && (out.ruled[i] = only(v, isRule)));
    // A yard won before there were medals has earned the first of them.
    out.won.forEach((won, i) => won && !out.medals[i].includes("held") && out.medals[i].unshift("held"));
    out.rules = only(raw.rules, isRule);
    if (Array.isArray(raw.met)) out.met = raw.met.filter((k) => typeof k == "string");
    out.muted = !!raw.muted;
    out.music = raw.music !== false;
    out.shown = !!raw.shown;
    if (raw.season && typeof raw.season == "object") out.season = { best: Number(raw.season.best) || 0, won: !!raw.season.won, ruled: only(raw.season.ruled, isRule) };
    out.solved = only(raw.solved, (id): id is string => typeof id == "string");
    if (Array.isArray(raw.stolen)) raw.stolen.forEach((v, i) => i < out.stolen.length && (out.stolen[i] = Number(v) || 0));
    out.foxed = !!raw.foxed;
    out.gilded = !!raw.gilded;
    if (raw.field && typeof raw.field == "object") out.field = { best: Number(raw.field.best) || 0, won: !!raw.field.won };
    if (raw.rush && typeof raw.rush == "object") out.rush = { best: Number(raw.rush.best) || 0, won: !!raw.rush.won };
    if (raw.team && typeof raw.team == "object") out.team = { best: Number(raw.team.best) || 0, won: !!raw.team.won };
    out.herded = !!raw.herded;
    out.trophy = isTrophy(raw.trophy) && trophiesFrom(out.won).includes(raw.trophy) ? raw.trophy : null;
    for (const slot of SLOTS) {
      const game = raw[slot];
      if (!game || typeof game != "object" || !Array.isArray(game.towers) || !Array.isArray(game.raiders) || !(YARDS[game.map] || game.way === "field")) continue;
      const g = revive(game);
      if (slotOf(g) === slot) out[slot] = g;
    }
  } catch {
    /* no storage, or nonsense in it: start afresh */
  }
  return out;
}

export function writeStore(store: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* full, or not allowed */
  }
}

/** Something to play that is written down, to be carried on with another day. */
export interface Play {
  /** Where it is kept. */
  slot: "game" | "away" | "open" | "parade" | "visit" | "pair";
  /** A new one. `map` is only for a yard, as the others have a ground of their own, and `was` is the one it takes the place of, if it is the same again. */
  begin(rules: readonly RuleId[], seed: number, map: number, was?: Game): Game;
  /** The most rounds that have ever been held of one, and of the yard it is in if it is a yard. */
  best(s: Store, map: number): number;
  /** What one adds to what is kept about them. It can be asked any number of times. */
  record(s: Store, g: Game): Partial<Store>;
  /** Whether one that has been won is over for good, and not to be gone on with. */
  ends(g: Game): boolean;
}

/** For those that keep no more than how far one has got, and whether that was all the way. */
const tally = (of: "field" | "rush" | "team"): Pick<Play, "best" | "record"> => ({
  best: (s) => s[of].best,
  record: (s, g) => ({ [of]: { best: Math.max(s[of].best, g.round), won: s[of].won || g.phase === "won" } }),
});

/** All of those there are. A puzzle is not one, nor a night as the fox, nor two players against each other: they are over too soon to be worth it. */
export const PLAYS = {
  yard: {
    slot: "game",
    begin: (rules, seed, map) => newGame(map, rules, seed),
    best: (s, map) => s.best[map] ?? 0,
    record(s, g) {
      const here = <T,>(all: T[], make: (old: T) => T): T[] => all.map((old, map) => (map === g.map ? make(old) : old));
      return {
        best: here(s.best, (n) => Math.max(n, g.round)),
        won: here(s.won, (won) => won || g.round >= ROUNDS),
        medals: here(s.medals, (had) => [...new Set([...had, ...g.medals])]),
        ruled: here(s.ruled, (had) => (g.medals.length ? [...new Set([...had, ...g.rules])] : had)),
      };
    },
    ends: () => false,
  },
  season: {
    slot: "away",
    begin: newSeason,
    best: (s) => s.season.best,
    record({ season: { best, won, ruled } }, g) {
      const over = isOver(g);
      return { season: { best: Math.max(best, heldSoFar(g)), won: won || over, ruled: over ? [...new Set([...ruled, ...g.rules])] : ruled } };
    },
    ends: isOver,
  },
  field: { slot: "open", begin: newField, ...tally("field"), ends: () => false },
  rush: { slot: "parade", begin: newRush, ...tally("rush"), ends: (g) => g.phase === "won" },
  friend: { slot: "visit", begin: (rules, seed, _, was) => (was ? rivalAgain(was, rules, seed) : newField(rules, seed)), best: () => 0, record: () => ({}), ends: () => false },
  team: { slot: "pair", begin: newTeam, ...tally("team"), ends: () => false },
} satisfies Record<string, Play>;

/** Every place that a game is kept. */
export const SLOTS = Object.values(PLAYS).map(({ slot }) => slot);

/** Which of them a game is one of, if any. */
export const playOf = (g: Game): Play | null => (g.season ? PLAYS.season : g.rival ? PLAYS.friend : g.way === "yard" || g.way === "field" || g.way === "rush" || g.way === "team" ? PLAYS[g.way] : null);
export const slotOf = (g: Game): Play["slot"] | null => playOf(g)?.slot ?? null;
/** The most rounds there have been of what a game is one of, or in a friend's field, what they held. */
export const furthest = (s: Store, g: Game): number => g.rival?.round ?? playOf(g)?.best(s, g.map) ?? 0;
export const record = (s: Store, g: Game): Partial<Store> => playOf(g)?.record(s, g) ?? {};

/**
 * Whether a game has held more rounds than its yard ever had. By the end of one the store has its rounds in it already,
 * so `before` is what the store said when the game came on to the screen. If it was being carried on with, that may be
 * its own doing, and then it has to have held another round since: this can miss a record, but never makes one up.
 */
export const isRecord = (before: number, g: Game): boolean => g.round > before;

/** For a new game: what its market days hang on. Any number but the last one will do. */
export const freshSeed = (): number => 1 + Math.floor(Math.random() * 0x7ffffffe);

/** The game on the screen, for the page's host to ask after when it reloads the page. */
export const live: { game: (() => Game | null) | null } = { game: null };

/** One that has been kept, to go on with. It is read again like one that was written down, so that an open field is laid out as its fences say. */
export const carryOn = (g: Game): Game => revive(copyGame(g));

/** A copy of a game as it stands, with nothing waiting to be shown. */
export const copyGame = (g: Game): Game => JSON.parse(JSON.stringify({ ...g, events: [] }));
