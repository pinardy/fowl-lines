import type { Game, Raider } from "./types";
import { leapTo } from "./loft";
import { DUE, EVERY, WAITING, type Crossing, alongLine, crossingsOf, fromLine, frontOf, lineOf } from "./railway";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { isThere } from "./strays";
import { pathOf } from "./yards";

// Stoker, the sooty old badger, who comes last at The Railway. He does not come through the hedge with the rest, but down
// the line on a handcar, once there is no train to mind. He jumps off at the middle crossing, and has only the rest of the
// path to go. Anything that holds him up on the line will do the birds a good turn: if a train finds him there, that is the
// end of the handcar, and he has to walk from the last crossing he went over.

/** What `off` says while he is on his way down the line. Before that it says he is waiting in the tunnel. */
export const RIDING = 2;
/** How fast the handcar goes, in units a second, how far up the tunnel it starts, and the time he likes to have in hand. */
const RIDE = 105;
const IN_TUNNEL = -60;
const IN_HAND = 2.5 * HZ;
/** Nobody can get at him in the tunnel. */
const FAR_OFF = -900;
/** How far on from the crossing he lands, and the ticks he is in the air. */
const LANDS = 62;
const JUMP = 26;

/** The crossing he jumps off at, where there is a railway. */
export const stopOf = (map: number): Crossing | undefined => crossingsOf(map)[crossingsOf(map).length >> 1];

export const isRiding = (r: Raider): boolean => r.kind === "stoker" && r.off === RIDING;

/** Whether there is time to get to his crossing before the next train comes out. */
function isClear(g: Game, stop: Crossing): boolean {
  if (frontOf(g) !== null) return false;
  const next = g.train < DUE ? DUE - g.train : DUE + EVERY - g.train;
  return next > ((stop.s - IN_TUNNEL) / RIDE) * HZ + IN_HAND;
}

export function stoker(g: Game, r: Raider) {
  const line = lineOf(g.map);
  const stop = stopOf(g.map);
  if (!line || !stop) return;
  if (!r.off) {
    if (r.d > 0) return;
    r.off = WAITING;
    Object.assign(r, alongLine(line, FAR_OFF));
  }
  // He counts as being where he will get off, and however he is pushed about he stays on the rails.
  r.d = stop.d;
  if (r.off === WAITING) {
    if (!isClear(g, stop)) return;
    r.off = RIDING;
    Object.assign(r, alongLine(line, IN_TUNNEL));
    g.events.push({ t: "dash" });
  } else if (isThere(g, r)) {
    r.off = 0;
    leapTo(g, r, { ...stop, d: Math.min(pathOf(g.map, stop.lane).length, stop.d + LANDS) }, JUMP);
    g.events.push({ t: "spring", x: r.x, y: r.y });
  }
}

/** What his walking pace is multiplied by. */
export const stokerPace = (_: Game, r: Raider): number => (r.off === WAITING ? 0 : r.off === RIDING ? RIDE / RAIDERS.stoker.speed : 1);

/** The train has caught him on his handcar. Returns whether it has: he is back at the last crossing he went over, or at the first if he had not got to that. */
export function unseat(g: Game, r: Raider): boolean {
  if (!isRiding(r)) return false;
  const all = crossingsOf(g.map);
  const { s } = fromLine(lineOf(g.map)!, r);
  const at = all.filter((c) => c.s <= s).pop() ?? all[0];
  Object.assign(r, { off: 0, lane: at.lane, d: at.d });
  return true;
}
