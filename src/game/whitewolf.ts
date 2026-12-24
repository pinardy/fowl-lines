import type { Game, Glaze, Mud, Raider } from "./types";
import { isWinter } from "./frost";
import { HZ } from "./rounds";
import { onFoot } from "./state";

// Rime, the white wolf, who comes last in Winter Yard. He howls, and the path freezes behind him, so that whoever is
// following comes on at a slide. What he has frozen is in `g.glaze`, each stretch with the tick it thaws, and frost.ts
// counts it with the rest of the ice.

/** How long he howls, the wait between howls, or after one he was stopped in, and how long the path behind him stays frozen. */
export const HOWLS = Math.round(1.2 * HZ);
export const HOWL_EVERY = 8 * HZ;
export const HUSHED = 3 * HZ;
export const FREEZES = 10 * HZ;
/** How far back along the path it freezes. */
const BEHIND = 360;
/** Anybody nearer than this behind him is worth howling for. */
const FOLLOWING = 600;

/** The stretch of path that a howl from here would freeze. */
export const wake = (r: Raider): Mud => ({ lane: r.lane, from: Math.max(0, r.d - BEHIND), to: r.d });

/** Whether anybody is coming along behind him who would slide. */
const isFollowed = (g: Game, r: Raider): boolean => g.raiders.some((o) => o !== r && o.hp > 0 && o.lane === r.lane && o.d < r.d && o.d > r.d - FOLLOWING && onFoot(g, o));

export function whitewolf(g: Game, r: Raider) {
  if (r.windup > 0) {
    if (--r.windup > 0) return;
    const ice: Glaze = { ...wake(r), until: g.tick + FREEZES };
    g.glaze = [...g.glaze.filter((one) => one.until > g.tick), ice];
    r.wait = HOWL_EVERY;
    g.events.push({ t: "freeze", x: r.x, y: r.y });
  } else if (--r.wait <= 0) {
    if (!isWinter(g.map) || r.d < 90 || !isFollowed(g, r)) {
      r.wait = 20;
      return;
    }
    r.windup = HOWLS;
    r.wait = HUSHED;
    g.events.push({ t: "howl", x: r.x, y: r.y });
  }
}
