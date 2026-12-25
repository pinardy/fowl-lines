import type { Bird, DareId, Game } from "./types";
import { forkOf } from "./fork";
import { YARDS, toHenhouse } from "./yards";

// What a dare does while it is being tried, for the rules it touches to ask about. How one comes to be offered, taken and
// paid for is in dares.ts, which stands above most of those rules, while this stands below them.

/** Raiders have this many times their health under "A third tougher", and come this share of the time apart in a rush. */
export const TOUGHER = 4 / 3;
export const RUSH = 0.5;

/** Whether this dare is on and still good. */
export const isTrying = (g: Game, id: DareId): boolean => g.phase === "wave" && g.dare?.id === id && g.dare.state === "taken";

/** That is the end of it, though the round goes on. Nothing is lost by it but the corn there would have been. */
export function failDare(g: Game, id: DareId) {
  if (!isTrying(g, id)) return;
  g.dare!.state = "lost";
  g.events.push({ t: "dared", won: false, n: 0 });
}

/** Whether a bird is one of those who are being left to sleep. She nods off as soon as the dare is taken. */
export const isAsleep = (g: Game, b: Pick<Bird, "kind">): boolean => g.dare?.id === "sleep" && g.dare.state === "taken" && g.dare.kind === b.kind;

/** How much tougher the raiders of a round are for it. */
export const daredTough = (g: Game, round: number): number => (isTrying(g, "tough") && round <= g.dare!.last ? TOUGHER : 1);

/** What fog is called where there is a roof on. */
export const murkOf = (map: number): "fog" | "lamps" => (YARDS[map].loft === undefined ? "fog" : "lamps");

/** How far past a fork the line has to be, for it to be plain which way it is across. */
const PAST_FORK = 60;
/** The line across the path, as a place along one of them. It is as far from the henhouse on them all, but never across the way in to two of them, where it could only be right for one. */
export const lineOn = (map: number, lane: number, line: number): number => Math.max(toHenhouse(map, lane, 0) - line, (forkOf(map)?.at ?? -PAST_FORK) + PAST_FORK);
