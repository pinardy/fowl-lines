import type { Bird, FlockId, Game, Spot } from "./types";
import { FLOCK } from "./flock";
import { feetOf } from "./state";

// Wren, who does not stand on the ground but sits on another bird's back. While she does, she is kept on that bird, as
// `rider`, and is not in `towers`. So whatever happens to the one below happens to them both: she goes along when her bird
// is moved, carried off by a raccoon or out after a raider, and nobody who looks for birds to stun, dunk or run off with
// has to know about her. Whoever counts birds or looks for one by number does (see `everyBird` and `birdOf` in state.ts).
//
// She has nothing to throw, and only what she does for her bird matters: `restat` puts that on top of the bird's own numbers.

/** How near a pointer has to be to a bird's back to mean that bird. */
const PERCH = 52;
/** How far above the feet that is. */
const BACK = 26;

/** Whether a kind of bird is one she can help: anybody who does something over and over, for her to have done sooner. */
export const canCarry = (kind: FlockId): boolean => !FLOCK[kind].once && !!(FLOCK[kind].base.rate || FLOCK[kind].base.every);

/** The bird a Wren sits on. */
export const hostOf = (g: Game, wren: Pick<Bird, "id">): Bird | undefined => g.towers.find((b) => b.rider?.id === wren.id);

/** Why a Wren cannot get up on a bird, or nothing if she can. The one she is on already is as good as free. */
function whyNotOn(b: Bird, wren?: Bird): string {
  if (!canCarry(b.kind)) return `${FLOCK[b.kind].name} has no use for her`;
  return b.rider && b.rider.id !== wren?.id ? `${FLOCK[b.kind].name} has one already` : "";
}

/** The nearest bird to a place, of those who will do. */
function nearest(birds: readonly Bird[], x: number, y: number, most: number, will: (b: Bird) => boolean = () => true): Bird | undefined {
  let best = most;
  let found: Bird | undefined;
  for (const b of birds) {
    const gap = Math.hypot(b.x - x, b.y - y);
    if (gap >= best || !will(b)) continue;
    best = gap;
    found = b;
  }
  return found;
}

/** The bird a Wren put down here would get up on. One who can have her comes before one who cannot. `wren` is for one who is there already and is being moved. */
export function perchAt(g: Game, x: number, y: number, wren?: Bird): Bird | undefined {
  // It is a bird's back that is pointed at, and just as often the feet.
  const near = (will: (b: Bird) => boolean) => nearest(g.towers, x, y + BACK / 2, PERCH, will);
  return near((b) => !whyNotOn(b, wren)) ?? near(() => true);
}

/** The same as a place, for whoever puts birds down: right on her bird, or why not. */
export function perchSpot(g: Game, x: number, y: number, wren?: Bird): Spot {
  const b = perchAt(g, x, y, wren);
  if (!b) return { ok: false, x, y, lane: 0, d: 0, why: `${FLOCK.wren.name} rides on another bird` };
  const why = whyNotOn(b, wren);
  return { ok: !why, x: b.x, y: b.y, lane: b.lane, d: b.d, why };
}

/** Sits her where her bird is just now. She has no other place. */
export function perch(b: Bird) {
  if (b.rider) Object.assign(b.rider, feetOf(b), { lane: b.lane, d: b.d, face: b.face });
}

/** Puts a Wren on a bird. */
export function hopOn(g: Game, b: Bird, wren: Bird) {
  b.rider = wren;
  perch(b);
  g.events.push({ t: "hop", x: b.x, y: b.y });
}

/** The bird a Wren would go to if hers went for good: the nearest who can have her, however far that is. */
export const nextFor = (g: Game, b: Bird): Bird | undefined => nearest(g.towers, b.x, b.y, Infinity, (o) => o !== b && !whyNotOn(o));

/** Her bird is going for good, so she flies to the next one. If there is none she goes too. Returns whether she found one. */
export function flyOff(g: Game, b: Bird): boolean {
  const next = b.rider && nextFor(g, b);
  if (!b.rider || !next) return false;
  hopOn(g, next, b.rider);
  b.rider = null;
  return true;
}

/** Takes a Wren off whoever she is on. */
export function hopOff(g: Game, wren: Pick<Bird, "id">) {
  const b = hostOf(g, wren);
  if (b) b.rider = null;
}

/** What she does for her bird's numbers. Asked by `restat`, along with what perks and stars do. */
export function rideStats(b: Bird) {
  if (!b.rider) return;
  const { s } = b;
  const her = b.rider.s;
  s.rate *= 1 + her.rally;
  s.every /= 1 + her.rally;
  // It is no good to those who go themselves to be off sooner, if they are as long about it.
  if (FLOCK[b.kind].goes) s.speed *= 1 + her.rally / 2;
  s.range *= 1 + her.beacon;
  s.dmg *= 1 + her.feed;
  s.haste = Math.max(s.haste, her.brisk);
}
