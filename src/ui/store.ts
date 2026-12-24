import type { Game } from "../game/types";
import { revive } from "../game/engine";
import { YARDS } from "../game/yards";

// What is kept in the browser between visits.

export interface Store {
  /** For each yard, the furthest round held, and whether it has been won. */
  best: number[];
  won: boolean[];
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

const blank = (): Store => ({ best: YARDS.map(() => 0), won: YARDS.map(() => false), met: [], muted: false, music: true, shown: false, game: null });

/** Reads what is kept, or anything that ought to look like it, and drops whatever does not make sense. */
export function readStore(from?: unknown): Store {
  const out = blank();
  try {
    const raw = (from ?? JSON.parse(localStorage.getItem(KEY) ?? "null")) as Partial<Store> | null;
    if (!raw || typeof raw != "object") return out;
    if (Array.isArray(raw.best)) raw.best.forEach((v, i) => i < out.best.length && (out.best[i] = Number(v) || 0));
    if (Array.isArray(raw.won)) raw.won.forEach((v, i) => i < out.won.length && (out.won[i] = !!v));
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

/** The game on the screen, for the page's host to ask after when it reloads the page. */
export const live: { game: (() => Game | null) | null } = { game: null };

/** A copy of a game as it stands, with nothing waiting to be shown. */
export const copyGame = (g: Game): Game => JSON.parse(JSON.stringify({ ...g, events: [] }));
