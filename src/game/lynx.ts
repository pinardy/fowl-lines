import type { Game, Raider } from "./types";
import { HZ } from "./rounds";

// The twin lynxes, who come last at Two Gaps, one down each path at the same time. They are half a boss each. Once one has
// been seen off, the other stops, howls, and comes on a good deal faster, so it is best to wear them both down together.

/** How long the other one howls for before she comes on, and how many times faster she goes. */
export const HOWL = Math.round(1.2 * HZ);
export const FURY = 1.8;

/** Tells a lynx who has just come out which other one is hers: the last to come out of the same round who has nobody yet. */
export function findTwin(g: Game, r: Raider) {
  if (r.kind !== "lynx") return;
  const other = g.raiders.find((o) => o !== r && o.kind === "lynx" && o.round === r.round && !o.twin && o.hp > 0);
  if (!other) return;
  other.twin = r.id;
  r.twin = other.id;
}

/** One of them has been seen off, and the other has noticed. */
export function enrage(g: Game, gone: Raider) {
  const other = gone.twin ? g.raiders.find((r) => r.id === gone.twin && r.hp > 0) : undefined;
  if (!other || other.wild) return;
  other.wild = true;
  other.windup = HOWL;
  g.events.push({ t: "howl", x: other.x, y: other.y });
}

/** All there is for her to do is finish howling. */
export function lynx(_: Game, r: Raider) {
  if (r.windup > 0) r.windup--;
}

export const lynxPace = (_: Game, r: Raider): number => (r.wild ? FURY : 1);
