import type { Game, Raider } from "./types";
import { bedsOf, besideBeds } from "./beds";
import { heightOf } from "./loft";
import { HZ } from "./rounds";
import { munch } from "./supper";
import { pathOf, pointAt } from "./yards";

// Burdock, an enormous hare, who comes last in the Kitchen Garden. He goes along the path until there is a bed ahead with
// anything left in it. Then he crouches, leaps right into it, sits there until he has eaten the lot, and leaps
// back on to the path, faster than he was. So he is best met with the beds eaten already, or while he is sitting in one.
//
// `goal` is the bed he has in mind, `astray` is 1 from when he leaves the path until he goes back to it, and `fed` is
// how many plants he has had. `d` stays where he left the path while he is in the air, and then it is level with the bed.

/** How far along the path he will leap to a bed, how long he crouches and is in the air, how long each plant takes him, and how soon he thinks of it again if he is put off. */
export const SPIES = 130;
export const CROUCHES = Math.round(1.1 * HZ);
export const LEAPS = Math.round(0.6 * HZ);
export const GULP = Math.round(0.25 * HZ);
const PUT_OFF = 2 * HZ;
/** How much faster he goes for each whole bed he has had. */
export const FASTER = 0.2;
const A_BED = 12;

export const burdockPace = (_: Game, r: Raider): number => 1 + (FASTER * r.fed) / A_BED;

/** The next bed worth his while, or -1. No two of them go for the same one. */
function bedAhead(g: Game, r: Raider): number {
  return besideBeds(g.map).findIndex(({ at }, i) => at > r.d && at - r.d <= SPIES && g.beds[i] > 0 && !g.raiders.some((o) => o !== r && o.goal === i && o.kind === r.kind));
}

/** Off he goes, from where he is. Where he comes down is seen to by whoever says where he is. */
function spring(g: Game, r: Raider) {
  r.leap = { x: r.x, y: r.y, up: heightOf(g, r), long: LEAPS, t: LEAPS };
  g.events.push({ t: "spring", x: r.x, y: r.y });
}

export function burdock(g: Game, r: Raider) {
  if (r.leap) return;
  if (r.goal < 0) {
    if (r.wait > 0) r.wait--;
    if (r.wait > 0) return;
    r.goal = bedAhead(g, r);
    if (r.goal >= 0) r.windup = CROUCHES;
  } else if (r.windup > 0) {
    if (--r.windup > 0) return;
    r.astray = 1;
    r.wait = GULP;
    spring(g, r);
  } else dine(g, r);
}

/** One plant after another, until there are none, and then he is off again. */
function dine(g: Game, r: Raider) {
  // Nobody pushes him out of a bed.
  r.d = besideBeds(g.map)[r.goal].at;
  if (g.beds[r.goal] > 0) {
    if (--r.wait > 0) return;
    r.wait = GULP;
    r.fed++;
    munch(g, r.goal);
    return;
  }
  r.astray = 0;
  r.goal = -1;
  r.wait = 0;
  g.events.push({ t: "gobbled", x: r.x, y: r.y });
  spring(g, r);
}

/** Seeing stars, he thinks better of a leap he has not begun. Once he is sitting in a bed he only stops chewing. */
export function startled(_: Game, r: Raider) {
  if (r.goal < 0 || r.astray) return;
  r.windup = 0;
  r.goal = -1;
  r.wait = PUT_OFF;
}

/** Puts him in the bed he has leapt into. */
export function pounce(g: Game, r: Raider) {
  if (r.kind !== "burdock" || !r.astray) return;
  const { x, y } = bedsOf(g.map)[r.goal];
  r.x = x;
  r.y = y + 6;
  r.bite = r.leap ? -1 : ((GULP - r.wait) * 48) / GULP;
  r.face = pointAt(pathOf(g.map, r.lane), r.d).x > x ? 1 : -1;
}
