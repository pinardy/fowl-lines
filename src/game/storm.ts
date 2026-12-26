import type { Game } from "./types";
import { ownRound } from "./legs";
import { isOn, latestRound } from "./overlap";
import { HZ } from "./rounds";
import { setPieceOf } from "./setpieces";

// A storm: when it is on, and when the next bolt of lightning is due. They come on a beat, counted from when the storm
// blew up, so that anybody can look forward to the next one. What one does is in lightning.ts.
//
// All there is to save is `g.storm`, the ticks since it blew up. It is as dark as fog is thick for as long as it lasts
// (see `isDim` in ground.ts), which is what the player has to put up with in return for the lightning.

/** The time from one bolt to the next, and from the start of the storm to the first. */
export const BEAT = 8 * HZ;
/** How long before one there is something to be seen of it. */
export const WARNING = Math.round(1.6 * HZ);
/** How far off the scarecrow it reaches. That is further than he is noticed from, or it would miss whatever goes round him. */
export const RING = 130;
/** How long after a bolt there is still something of it to be seen. The clock goes on for that long after the storm is over. */
export const FADES = Math.round(0.9 * HZ);

/** The sorts of game there is no lightning in: nobody planned a puzzle for it, and the rest are all about something else. */
const CALM: readonly string[] = ["puzzle", "fox", "duel", "rush"];

/** Whether there is a storm now. */
export const isStormy = (g: Game): boolean => !CALM.includes(g.way) && isOn(g, "storm");
/** Whether one will come with the next round to be sent. */
export const stormsNext = (g: Game): boolean => !CALM.includes(g.way) && setPieceOf(g.map, ownRound(g, latestRound(g) + 1)) === "storm";
/** Whether it matters just now what is near the scarecrow: in a storm, or in the quiet before one. */
export const isBrewing = (g: Game): boolean => isStormy(g) || (g.phase === "build" && stormsNext(g));

/** How many bolts there have been, and the ticks since the last of them, or null if there has not been one. */
export const lastBolt = (g: Pick<Game, "storm">): { n: number; ago: number } | null => (g.storm < BEAT ? null : { n: Math.floor(g.storm / BEAT), ago: g.storm % BEAT });

/** How near the next one is once it can be seen coming, from 0 to 1, or 0 if it cannot. */
export const dread = (g: Game): number => (isStormy(g) ? Math.max(0, 1 - (BEAT - (g.storm % BEAT)) / WARNING) : 0);

/** Moves the clock on, and says whether there is a bolt this tick. */
export function tickStorm(g: Game): boolean {
  if (isStormy(g)) return ++g.storm % BEAT === 0;
  // The last of one is still to be seen, though the storm has blown over.
  const bolt = lastBolt(g);
  g.storm = bolt && bolt.ago < FADES ? g.storm + 1 : 0;
  return false;
}
