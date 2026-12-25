import type { Game, RuleId } from "./types";
import { freshBeds } from "./beds";
import { newGame } from "./fresh";
import { restat } from "./restat";
import { groundFor, isPlanted, isRush } from "./rush";

// Getting the Show Ground ready for whoever is next in a boss rush. What there is to it, and who comes, is in rush.ts.

/** Brings on the weather for the next boss, as soon as the last one has gone, so that there is time to see it. Everybody stays where she is. */
export function dress(g: Game) {
  if (!isRush(g)) return;
  const next = g.round + 1;
  g.map = groundFor(next);
  g.beds = isPlanted(next) ? freshBeds(g.map) : g.beds.map(() => 0);
  g.glaze = [];
  g.dam = 0;
  restat(g);
}

export function newRush(rules: readonly RuleId[] = [], seed: number = 1): Game {
  const g: Game = { ...newGame(groundFor(1), rules, seed), way: "rush" };
  dress(g);
  return g;
}
