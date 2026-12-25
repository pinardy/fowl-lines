import type { Game } from "./types";
import { place, spotFor, upgrade } from "./birds";
import { newGame } from "./fresh";
import { BRAZIER } from "./frost";
import { NEST, puzzleOf, yardOf, type Puzzle } from "./puzzles";
import { restat } from "./restat";
import { standing } from "./scarecrow";
import { birdOf } from "./state";
import { flyOff, hopOff } from "./wren";

// Setting a puzzle up, and what can be done in one that cannot be done in a yard: before the raiders are sent, whatever
// the player has put down can be taken up again, and it is as if it had never been.

export function newPuzzle(p: Puzzle): Game {
  const g: Game = { ...newGame(yardOf(p)), way: "puzzle", eggs: NEST, corn: Infinity, scarecrow: null };
  for (const [kind, x, y, up = [0, 0]] of p.there ?? []) {
    const b = place(g, kind, x, y);
    if (!b) throw new Error(`${p.id}: ${kind} cannot go at ${x}, ${y}. ${spotFor(g, kind, x, y).why}`);
    for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) upgrade(g, b.id, path);
    b.spent = 0;
  }
  if (p.straw) g.scarecrow = standing(p.straw);
  g.corn = p.corn ?? 0;
  g.puzzle = { id: p.id, hand: [...(p.hand ?? [])], fixed: g.towers.map((b) => b.id) };
  g.events = [];
  return g;
}

/** Whether the player put this bird or brazier down, and can still take it up. */
export const canPickUp = (g: Game, id: number): boolean =>
  !!g.puzzle && g.phase === "build" && !g.puzzle.fixed.includes(id) && (!!birdOf(g, id) || g.braziers.some((z) => z.id === id));

/** Takes a bird or a brazier up again, and gives back all that was spent on it. One who was free is back in hand. */
export function pickUp(g: Game, id: number): boolean {
  if (!canPickUp(g, id)) return false;
  const b = birdOf(g, id);
  if (b) {
    // A Wren goes to somebody else, or is taken up as well.
    if (b.rider && !flyOff(g, b) && !pickUp(g, b.rider.id)) return false;
    hopOff(g, b);
    g.towers = g.towers.filter((t) => t !== b);
    g.corn += b.spent;
    if (!puzzleOf(g)?.shop?.includes(b.kind)) g.puzzle!.hand.push(b.kind);
  } else {
    g.braziers = g.braziers.filter((z) => z.id !== id);
    g.corn += BRAZIER.cost;
  }
  restat(g);
  return true;
}
