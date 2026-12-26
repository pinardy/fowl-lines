import type { Game, Raider } from "./types";
import { isSliding } from "./frost";
import { isGrazing } from "./goat";
import { isCurled, isOver } from "./hedgehog";
import { isAwed } from "./peacock";
import { isUp, isWading } from "./river";
import { isDiving } from "./sea";
import { isAloft, isUnder, onFoot } from "./state";

/** What has become of a raider just now, for its panel. */
export type Plight = "under" | "stunned" | "honeyed" | "burning" | "wading" | "sliding" | "aloft" | "curled" | "over" | "eating" | "grazing" | "awed";

export function plightOf(g: Game, r: Raider): Plight[] {
  const walks = onFoot(g, r);
  const slides = walks && isSliding(g, r);
  const all: [Plight, boolean][] = [
    ["under", isUnder(g, r) && !isDiving(r)],
    ["stunned", r.stunUntil > g.tick],
    // It has nothing to hold on to on ice, nor on one who is running.
    ["honeyed", r.slowUntil > g.tick && r.dash <= 0 && !slides],
    ["burning", r.burnUntil > g.tick],
    ["wading", (walks && isUp(g) && isWading(g.map, r)) || isDiving(r)],
    ["sliding", slides],
    ["aloft", isAloft(g, r)],
    ["curled", isCurled(g, r)],
    ["over", isOver(g, r)],
    ["eating", r.table >= 0],
    ["grazing", isGrazing(r)],
    ["awed", isAwed(g, r)],
  ];
  return all.filter(([, so]) => so).map(([what]) => what);
}
