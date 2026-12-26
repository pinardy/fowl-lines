import type { Bird, Game, Raider } from "./types";
import { FLOCK } from "./flock";
import { carried, isAloft } from "./state";
import { HZ } from "./rounds";
import { flyOff } from "./wren";

// The raccoon, who has no interest in eggs if there is a chicken to be had. While he has her she is not in the flock at
// all: she is kept on him, just as she was, and the flock is worked out without her. So nobody else has to know about it,
// but for whoever wants to know if a place is free, or how many birds there are.

/** How near the middle of the path a bird has to stand for him to reach her. One with a little room to spare is safe. */
export const ARM = 62;
/** He takes nobody this near the start of the path, or there would be no time to catch him. */
export const NO_SNATCH = 380;
/** The share of his speed he keeps with a chicken under his arm. */
export const LADEN = 0.62;
/** How long she sees stars for when she is back in her place. */
const DIZZY = 1.5 * HZ;
/** The share of all the corn spent on her that comes back if he gets away with her. */
export const CONSOLATION = 0.5;

/** Whether she is one he would take: up on the grass, and not about to go off in his face. A goose who is out for blood he leaves well alone, and an owl on the wing he cannot reach. */
const isPrey = (b: Bird): boolean => FLOCK[b.kind].ground === "grass" && !FLOCK[b.kind].once && !b.out;

/** Takes the nearest bird in reach, if there is one. Returns whether the flock is one short. */
export function snatch(g: Game, r: Raider): boolean {
  if (r.kind !== "raccoon" || r.bird || r.gold || r.chick || r.d < NO_SNATCH || r.stunUntil > g.tick || isAloft(g, r)) return false;
  let prey: Bird | null = null;
  let best = ARM;
  for (const b of g.towers) {
    const gap = Math.hypot(b.x - r.x, b.y - r.y);
    if (gap > best || !isPrey(b)) continue;
    best = gap;
    prey = b;
  }
  if (!prey) return false;
  r.bird = prey;
  g.towers = g.towers.filter((b) => b !== prey);
  g.events.push({ t: "snatched", x: prey.x, y: prey.y, kind: prey.kind });
  return true;
}

/** Puts her back in her place, now that he has been seen off. Only done between ticks. Returns whether there was anybody to put back. */
export function putBack(g: Game, r: Raider): boolean {
  const b = r.bird;
  if (!b) return false;
  r.bird = null;
  b.stunUntil = Math.max(b.stunUntil, g.tick + DIZZY);
  // In the order they were bought, as they always are.
  g.towers = [...g.towers, b].sort((a, c) => a.id - c.id);
  g.events.push({ t: "returned", x: b.x, y: b.y, kind: b.kind });
  return true;
}

/** Through the hedge with her. She is gone for good, and some of what was spent on her comes back. */
export function carryOff(g: Game, r: Raider) {
  const b = r.bird;
  if (!b) return;
  r.bird = null;
  // The Wren on her back lets go in time, if there is anybody else for her to sit on.
  const both = b.spent + (b.rider && !flyOff(g, b) ? b.rider.spent : 0);
  const corn = Math.floor(both * CONSOLATION);
  g.corn += corn;
  g.events.push({ t: "taken", x: r.x, y: r.y, kind: b.kind, corn });
}

/** What to tell the player while there is a chicken to be got back, or nothing. */
export function cryFor(g: Game): string {
  const birds = carried(g);
  if (!birds.length) return "";
  if (birds.length === 1) return `A raccoon has ${FLOCK[birds[0].kind].name}! See him off before he gets away.`;
  return `Raccoons have ${birds.length} of your chickens! See them off before they get away.`;
}
