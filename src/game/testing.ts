import { expect } from "vitest";
import type { Bird, FlockId, Game, GameEvent, Raider, RaiderId, Up } from "./types";
import { place, spotFor, upgrade } from "./birds";
import { sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { revive } from "./revive";
import { YARDS } from "./yards";

// What the tests all need to set a yard up and see what happens in it. The game itself never uses this.

/** A new game with nobody in the yard to be in the way: no scarecrow and no golden egg, unless a test puts them there. */
export const bare = (map: number = 0, rules: Game["rules"] = []): Game => ({ ...newGame(map, rules), scarecrow: null, golden: false });
/** The same with corn for anything, and whatever else is wanted different about it. */
export const rich = (map: number = 0, change: Partial<Game> = {}): Game => ({ ...bare(map, change.rules), corn: 1e6, ...change });

/** Where a yard is among all of them. */
export const yardOf = (name: string): number => YARDS.findIndex((yard) => yard.name === name);
/** 1, 2, 3 and so on, as far as this. */
export const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);
/** What sort of thing each of them was, in order. */
export const names = (all: readonly GameEvent[]): GameEvent["t"][] => all.map((e) => e.t);

/** The same as it would come out of the browser: a copy with nothing in it that cannot be written down. */
export const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
/** A game written down and read again. */
export const saved = (g: Game): Game => revive(copy(g));

/** Puts a bird down, with these steps of her rosettes. It has to work. */
export function put(g: Game, kind: FlockId, x: number, y: number, up: Up = [0, 0]): Bird {
  const b = place(g, kind, x, y);
  if (!b) throw new Error(`${kind} cannot go at ${x}, ${y}: ${spotFor(g, kind, x, y).why || "no corn"}`);
  for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) expect(upgrade(g, b.id, path)).toBe(true);
  return b;
}

/** Sends a round with nobody in it but a fox who never turns up, so that it does not end. */
export function round(g: Game = bare()): Game {
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
  return g;
}

/** Brings a raider out, `d` along the path, by way of the queue. */
export function bring(g: Game, kind: RaiderId, d: number, { hp = 0, lane = 0 } = {}): Raider {
  const had = new Set(g.raiders.map((r) => r.id));
  g.queue.unshift({ kind, at: g.tick, round: g.sent, lane });
  step(g);
  const r = g.raiders.find((one) => !had.has(one.id))!;
  r.d = d;
  if (hp) r.hp = r.max = hp;
  step(g);
  return r;
}

/** Goes on until something is so, which it has to be before long, and gives back all that happened. */
export function until(g: Game, done: (g: Game) => boolean, most: number = 60 * 200): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < most && !done(g); i++) {
    g.events = [];
    step(g);
    all.push(...g.events);
  }
  expect(done(g)).toBe(true);
  return all;
}

/** Goes on for so many ticks, and gives back all that happened. `each` is done after every one. */
export function run(g: Game, ticks: number, each?: () => void): GameEvent[] {
  const before = g.events.length;
  for (let i = 0; i < ticks; i++) {
    step(g);
    each?.();
  }
  return g.events.slice(before);
}
