import type { Game, Leap, Raider } from "./types";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { isAloft } from "./state";
import { STEP, YARDS, footOf, pathOf, toHenhouse } from "./yards";

// The beams over the barn, which are the short way to the henhouse for whoever can climb. Up there is out of reach of
// boots, honey, Mabel and whatever is on the floor. A clod, a crow, an owl or seeing stars knocks a raider off, and then it
// has the long way round to go like everybody else. The beams end in a ramp down to the floor.
//
// Where a raider is on a beam is where it would be on the floor right beneath, and `heightOf` says how far up from there.

/** How high the beams are, and how much of the end of them is ramp. */
export const LIFT = 50;
export const RAMP = 96;
/** Ticks it takes to fall off, and seconds to see straight again afterwards. */
const FALL = 26;
const DAZED = 1.2;
/** How far up a spring goes above both of its ends. */
const HOP = 34;

/** How far off the floor a raider is, wings not counted. */
export function heightOf(g: Game, r: Raider): number {
  const rests = isAloft(g, r) ? LIFT * Math.min(1, Math.max(0, pathOf(g.map, r.lane).length - r.d) / RAMP) : 0;
  if (!r.leap) return rests;
  const part = 1 - r.leap.t / r.leap.long;
  // Down like a stone, or over in a curve.
  return r.leap.long === FALL ? r.leap.up * (1 - part * part) : r.leap.up + (rests - r.leap.up) * part + Math.sin(part * Math.PI) * HOP;
}

/** A place on a path, to come down at or spring to. */
export interface Landing {
  lane: number;
  d: number;
  x: number;
  y: number;
}

/** The nearest place to a raider on some path, out of those with at least `left` still to go, and no more than `most`. Null if there is none within `reach`. */
export function nearestTo(g: Game, r: Raider, lane: number, left: number, most: number, reach: number = Infinity): Landing | null {
  const { xs, ys, n } = pathOf(g.map, lane);
  let best = reach;
  let at = -1;
  for (let i = 0; i < n; i++) {
    const togo = toHenhouse(g.map, lane, i * STEP);
    const gap = togo < left || togo > most ? Infinity : Math.hypot(xs[i] - r.x, ys[i] - r.y);
    if (gap >= best) continue;
    best = gap;
    at = i;
  }
  return at < 0 ? null : { lane, d: at * STEP, x: xs[at], y: ys[at] };
}

/** Where somebody comes down off a beam: the nearest bit of the path, and never any nearer the henhouse than they were. */
export const landing = (g: Game, r: Raider): Landing => nearestTo(g, r, 0, toHenhouse(g.map, r.lane, r.d), Infinity) ?? { lane: 0, d: 0, x: r.x, y: r.y };

/** Sends somebody through the air to another path. */
export function leapTo(g: Game, r: Raider, to: Landing, long: number) {
  const leap: Leap = { x: r.x, y: r.y, up: heightOf(g, r), long, t: long };
  Object.assign(r, { lane: to.lane, d: to.d, leap, windup: 0, bite: -1 });
}

function fall(g: Game, r: Raider) {
  leapTo(g, r, landing(g, r), FALL);
  g.events.push({ t: "tumble", x: r.x, y: r.y - r.leap!.up });
  // Cats land on their feet.
  if (!RAIDERS[r.kind].boss) r.stunUntil = Math.max(r.stunUntil, g.tick + FALL + Math.round(DAZED * HZ));
}

/** Knocks somebody off a beam, if they are on one. A boss only comes down for being stunned. */
export function knockOff(g: Game, r: Raider) {
  if (r.hp > 0 && isAloft(g, r) && !RAIDERS[r.kind].boss) fall(g, r);
}

/** Nobody who is seeing stars stays up on a beam, nor anything with wings that has been brought down. */
export function holdOn(g: Game, r: Raider) {
  if (isAloft(g, r) && (r.stunUntil > g.tick || (RAIDERS[r.kind].flies && r.shownUntil > g.tick))) fall(g, r);
}

/** Sees somebody through the air, and off the end of the beams on to the floor. Asked once they have been walked on. */
export function comeDown(g: Game, r: Raider) {
  const { leap } = r;
  if (leap) {
    leap.t--;
    const part = 1 - leap.t / leap.long;
    r.x = leap.x + (r.x - leap.x) * part;
    r.y = leap.y + (r.y - leap.y) * part;
    if (Math.abs(leap.x - r.x) > 2) r.face = r.x > leap.x ? 1 : -1;
    if (leap.t > 0) return;
    r.leap = null;
    g.events.push({ t: "thud", x: r.x, y: r.y - heightOf(g, r) });
  } else if (isAloft(g, r) && r.d >= pathOf(g.map, r.lane).length) {
    r.lane = 0;
    r.d = footOf(g.map);
  }
}

/** Whether there are any beams here. */
export const hasLoft = (map: number): boolean => YARDS[map].loft !== undefined;
