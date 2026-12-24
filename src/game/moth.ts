import type { Bird, Game, Raider } from "./types";
import { restat } from "./restat";
import { HZ } from "./rounds";
import { isFlying } from "./state";
import { AT_LAMP, GOING_BACK, TO_LAMP, isThere, lampOf } from "./strays";

// Luna the moth, who comes last at Short Cut. She walks, like anybody else, until she cannot keep away from a lantern any
// longer. Then she flies at the nearest one and puts it out for a while, flies back to where she was, and has to sit down.
// In the air only some of the flock can reach her. On the path anybody can. A Dot whose flare is up is too bright for her.

/** How long she shivers her wings before she goes, how long she flaps about the lantern, and how long she sits afterwards. */
const SHIVER = Math.round(1.2 * HZ);
const FLAP = Math.round(0.8 * HZ);
const SIT = Math.round(2.2 * HZ);
/** The wait between flights, once she is on her feet again, and how long a lantern is out for. */
const FLY_EVERY = 9 * HZ;
export const OUT_FOR = 8 * HZ;
/** She has to be this far along first, or she would be off before anybody had seen her. */
const CLEAR = 130;
/** How many times faster she flies than she walks. */
const ON_THE_WING = 4;

/** The nearest Dot with her lantern lit, wherever that is. */
function nearestLamp(g: Game, r: Raider): Bird | undefined {
  let near: Bird | undefined;
  let best = Infinity;
  for (const b of g.towers) {
    const gap = Math.hypot(b.x - r.x, b.y - r.y);
    if (b.kind !== "dot" || b.dimUntil > g.tick || b.power > 0 || gap >= best) continue;
    best = gap;
    near = b;
  }
  return near;
}

export function moth(g: Game, r: Raider) {
  switch (r.off) {
    case TO_LAMP: {
      const lamp = lampOf(g, r);
      // Somebody has put it out already, or moved it, or it is as bright as day.
      if (!lamp || lamp.dimUntil > g.tick || lamp.power > 0) r.off = GOING_BACK;
      else if (isThere(g, r)) {
        lamp.dimUntil = g.tick + OUT_FOR;
        restat(g);
        g.events.push({ t: "dim", x: lamp.x, y: lamp.y });
        r.off = AT_LAMP;
        r.windup = FLAP;
      }
      break;
    }
    case AT_LAMP:
      if (r.windup <= 0 || --r.windup <= 0) r.off = GOING_BACK;
      break;
    case GOING_BACK:
      if (!isThere(g, r)) break;
      r.off = r.lamp = 0;
      r.wait = SIT + FLY_EVERY;
      break;
    default: {
      const shivering = r.windup > 0;
      if (shivering ? --r.windup > 0 : --r.wait > 0) return;
      // Asked twice: before she shivers, so that everybody can see who it is to be, and again as she goes, in case that one is no use now.
      const lamp = r.d >= CLEAR ? nearestLamp(g, r) : undefined;
      r.lamp = lamp?.id ?? 0;
      r.wait = lamp ? 0 : 20;
      if (shivering && lamp) {
        r.off = TO_LAMP;
        g.events.push({ t: "flit", x: r.x, y: r.y });
      } else if (lamp) r.windup = SHIVER;
    }
  }
}

/** Whether she is having her sit down. */
export const isSitting = (r: Raider): boolean => r.kind === "moth" && !r.off && r.wait > FLY_EVERY;
/** What her walking pace is multiplied by. If something has brought her down on the grass, she has to walk. */
export const mothPace = (g: Game, r: Raider): number => (isSitting(r) ? 0 : isFlying(g, r) ? ON_THE_WING : 1);

/** Lights the lanterns again that have been out for long enough. */
export function relight(g: Game) {
  const due = g.towers.filter((b) => b.dimUntil > 0 && b.dimUntil <= g.tick);
  for (const b of due) b.dimUntil = 0;
  if (due.length) restat(g);
}
