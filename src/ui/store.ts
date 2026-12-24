import type { Game, MedalId, RuleId } from "../game/types";
import { isMedal, isRule } from "../game/honours";
import { revive } from "../game/revive";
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
}

/** Changes some of what is kept, worked out from what is there now. */
export type Change = (change: (store: Store) => Partial<Store>) => void;

const KEY = "fowl-lines:v1";

const blank = (): Store => ({ best: YARDS.map(() => 0), won: YARDS.map(() => false), medals: YARDS.map(() => []), ruled: YARDS.map(() => []), rules: [], met: [], muted: false, music: true, shown: false, game: null });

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
    const game = raw.game;
    if (game && typeof game == "object" && Array.isArray(game.towers) && Array.isArray(game.raiders) && YARDS[game.map]) out.game = revive(game);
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

/** What a game adds to what is kept about its yard. It can be asked any number of times. */
export function record(s: Store, g: Game): Pick<Store, "best" | "won" | "medals" | "ruled"> {
  const here = <T,>(all: T[], make: (old: T) => T): T[] => all.map((old, map) => (map === g.map ? make(old) : old));
  return {
    best: here(s.best, (n) => Math.max(n, g.round)),
    won: here(s.won, (won) => won || g.round >= ROUNDS),
    medals: here(s.medals, (had) => [...new Set([...had, ...g.medals])]),
    ruled: here(s.ruled, (had) => (g.medals.length ? [...new Set([...had, ...g.rules])] : had)),
  };
}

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

/** A copy of a game as it stands, with nothing waiting to be shown. */
export const copyGame = (g: Game): Game => JSON.parse(JSON.stringify({ ...g, events: [] }));
