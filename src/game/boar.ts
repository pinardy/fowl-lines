import type { Game, Point, Raider } from "./types";
import { HZ } from "./rounds";
import { feetOf } from "./state";
import { YARDS } from "./yards";

// Tusker, the wild boar, who comes last in Old Orchard. He stops, paws the ground, and runs at the nearest apple tree. The
// tree stays where it is, but the apples do not, and any bird they come down on sees stars. Then he trots back to the path
// and goes on. `goal` is the tree he has in mind, and `astray` how much of the way from the path to it he has gone.

/** How long he paws the ground, runs, and takes to trot back, the wait between runs, and the wait if somebody knocks him out of one. */
export const PAWS = Math.round(1.2 * HZ);
export const RUSH = 26;
const TROT = Math.round(0.8 * HZ);
export const RUSH_EVERY = 8 * HZ;
export const SHAKEN = 3 * HZ;
/** How far off he will notice a tree, how far from its trunk the apples come down, and how long they stun for. */
const SIGHT = 135;
export const SHOWER = 115;
export const APPLE_STUN = 4 * HZ;
/** How far his middle is from the trunk when his snout is up against it. */
const BUTT = 56;

/** The nearest tree to him, or -1. */
export function treeFor(g: Game, r: Point): number {
  let best = -1;
  let gap = SIGHT;
  (YARDS[g.map].trees ?? []).forEach((t, i) => {
    const far = Math.hypot(t.x - r.x, t.y - r.y);
    if (far >= gap) return;
    gap = far;
    best = i;
  });
  return best;
}

/** Shakes the apples down on whoever is near. */
function shed(g: Game, r: Raider) {
  const t = YARDS[g.map].trees![r.goal];
  for (const b of g.towers) {
    const { x, y } = feetOf(b);
    if (Math.hypot(x - t.x, y - t.y) <= SHOWER) b.stunUntil = Math.max(b.stunUntil, g.tick + APPLE_STUN);
  }
  g.events.push({ t: "shed", x: t.x, y: t.y, r: SHOWER });
}

export function boar(g: Game, r: Raider) {
  if (r.windup > 0) {
    if (--r.windup > 0) return;
    r.dash = RUSH;
  } else if (r.dash > 0) {
    r.dash--;
    r.astray = 1 - r.dash / RUSH;
    if (r.dash) return;
    shed(g, r);
    r.wait = RUSH_EVERY;
  } else if (r.goal >= 0) {
    r.astray = Math.max(0, r.astray - 1 / TROT);
    r.stride += 0.3;
    if (!r.astray) r.goal = -1;
  } else if (--r.wait <= 0) {
    r.goal = treeFor(g, r);
    if (r.goal < 0) {
      r.wait = 20;
      return;
    }
    r.windup = PAWS;
    // This is how long he has to wait if he is stopped. If he is not, there is longer to go.
    r.wait = SHAKEN;
    g.events.push({ t: "paw", x: r.x, y: r.y });
  }
}

/** Puts him where he has got to, off the path, and has him look at the tree until he has hit it. */
export function charge(g: Game, r: Raider) {
  const t = YARDS[g.map].trees?.[r.goal];
  if (!t) return;
  // Beside the trunk, on the side he comes from. He picks up speed all the way there.
  const side = r.x >= t.x ? 1 : -1;
  const far = r.astray ** 2;
  if (r.windup > 0 || r.dash > 0) r.face = t.x > r.x ? 1 : -1;
  else if (r.astray > 0) r.face = side;
  r.x += (t.x + side * BUTT - r.x) * far;
  r.y += (t.y + 6 - r.y) * far;
}
