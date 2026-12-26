import type { Bird, FlockId, Game, Raider, Stats } from "./types";
import { inSight, pickTarget } from "./aim";
import { crow, hurt, stick, stun } from "./blows";
import { isBroody } from "./cuckoo";
import { isAsleep } from "./dared";
import { FLOCK, FLOCK_ORDER, isPinned } from "./flock";
import { wouldStop } from "./peacock";
import { honeyFlies } from "./perks";
import { HZ } from "./rounds";
import { whopper } from "./pumpkins";
import { throwAt } from "./shots";
import { nightFlight } from "./sorties";
import { has, isFlying, isUnder, withRiders } from "./state";
import { ringAt } from "./wind";
import { hostOf } from "./wren";

// Tricks: what a bird with a rosette on can do when she is tapped. One to a kind, whichever rosette it is.
//
// A trick is on hand from the moment the rosette is pinned on. Afterwards she rests, and the rest is counted in ticks
// of a round: between rounds it stands still, along with whatever is left of a trick that lasts. Otherwise the thing
// to do would be to sit and wait before every round, and there is no fun in that.

interface Ability {
  name: string;
  blurb: string;
  /** Seconds before she can do it again, and how long it goes on for if it is not over at once. */
  rest: number;
  lasts?: number;
  /** How far from her it matters, which is how the best placed bird of a kind is found. */
  reach(b: Bird): number;
  /** Does it. False if there is nobody to do it to, in which case it is not used up. */
  use(g: Game, b: Bird): boolean;
  /** What it does to her numbers while it lasts. `restat` puts this on top each time, so it goes when the trick does. */
  during?(s: Stats): void;
}

const ALL_OVER = 2000;
export function inReach(g: Game, b: Bird, reach: number): Raider[] {
  const mid = ringAt(g, b, reach);
  return g.raiders.filter((r) => r.hp > 0 && Math.hypot(r.x - mid.x, r.y - mid.y) <= reach);
}
/** Whether there is anybody among them a bird would do a trick for, and not only what looks like a hen. */
const plain = (hits: readonly Raider[]): boolean => hits.some((r) => !r.hen);
/** On its feet, where an egg or a pot of honey can get at them. */
const onFoot = (g: Game, r: Raider): boolean => !isFlying(g, r) && !isUnder(g, r);
const anybody = (g: Game): boolean => g.raiders.length > 0;

/** Duke's, Puddles's and Ziggy's numbers. */
const BIG_BOOT = { splash: 2.2, dmg: 6, stun: 2 };
const RECORD = { skips: 30, dmg: 2, bucket: 1000 };
const PIN = 5;

export const ABILITIES: Partial<Record<FlockId, Ability>> = {
  henrietta: {
    name: "Spilt eggs",
    blurb: "Trips up every raider on foot near her for 2 seconds.",
    rest: 40,
    reach: (b) => b.s.range,
    use(g, b) {
      const hits = inReach(g, b, b.s.range).filter((r) => onFoot(g, r));
      if (!plain(hits)) return false;
      for (const r of hits) {
        stun(g, r, 2);
        g.events.push({ t: "hit", kind: "egg", x: r.x, y: r.y });
      }
      return true;
    },
  },
  pip: {
    name: "Sugar rush",
    blurb: "Throws 2.5 times as fast, and further, for 5 seconds. Then she sits down for 3.",
    rest: 35,
    lasts: 5,
    reach: (b) => b.s.range * 1.5,
    use: (g, b) => inReach(g, b, b.s.range * 1.5).some((r) => inSight(g, b, r)),
    during(s) {
      s.rate *= 2.5;
      s.range *= 1.5;
    },
  },
  dot: {
    name: "Flare",
    blurb: "Lights the whole yard for 8 seconds. Moles show, and flyers come down.",
    rest: 45,
    lasts: 8,
    reach: () => ALL_OVER,
    use: anybody,
  },
  clover: {
    name: "Honey flood",
    blurb: "Slows everything on foot around her by 75% for 8 seconds.",
    rest: 45,
    reach: (b) => b.s.range * 1.25,
    use(g, b) {
      const hits = inReach(g, b, b.s.range * 1.25).filter((r) => onFoot(g, r) || (isFlying(g, r) && honeyFlies(g)));
      if (!plain(hits)) return false;
      for (const r of hits) {
        stick(g, r, { ...b.s, slow: Math.max(0.75, b.s.slow), slowFor: 8 });
        g.events.push({ t: "hit", kind: "honey", x: r.x, y: r.y });
      }
      return true;
    },
  },
  goldie: {
    name: "Harvest",
    blurb: "Every raider seen off pays double for 10 seconds.",
    rest: 60,
    lasts: 10,
    reach: () => ALL_OVER,
    use: anybody,
  },
  puddles: {
    name: "Record skim",
    blurb: "One stone skips 30 times, for double damage. Buckets come off.",
    rest: 35,
    reach: (b) => b.s.range,
    use(g, b) {
      const r = pickTarget(g, b);
      if (r) throwAt(g, b, r, { ...b.s, shots: 1, skips: RECORD.skips, dmg: b.s.dmg * RECORD.dmg, bucket: RECORD.bucket });
      return !!r;
    },
  },
  ziggy: {
    name: "Pinned",
    blurb: "Pins the toughest raider for 5 seconds. Bosses too.",
    rest: 50,
    reach: () => ALL_OVER,
    use(g, b) {
      let best: Raider | null = null;
      // One that is pinned already can wait.
      for (const r of g.raiders) if (inSight(g, b, r) && r.stunUntil < g.tick + HZ && (!best || r.hp + r.bucket > best.hp + best.bucket)) best = r;
      if (!best) return false;
      best.stunUntil = g.tick + PIN * HZ;
      best.shownUntil = Math.max(best.shownUntil, best.stunUntil);
      best.dash = best.windup = 0;
      if (Math.abs(best.x - b.x) > 6) b.face = best.x > b.x ? 1 : -1;
      g.events.push({ t: "hit", kind: "quill", x: best.x, y: best.y });
      hurt(g, best, b.s.dmg * 2, { through: true, from: b.id });
      return true;
    },
  },
  rusty: {
    name: "Reveille",
    blurb: "One huge crow that sends raiders back twice as far.",
    rest: 45,
    reach: (b) => b.s.range * 2.2,
    use: (g, b) => crow(g, b, b.s.range * 2.2, b.s.knock * 2),
  },
  duke: {
    name: "The big boot",
    blurb: "One enormous boot: 6 times the damage, and a 2-second stun.",
    rest: 45,
    reach: (b) => b.s.range,
    use(g, b) {
      const r = pickTarget(g, b);
      if (r) throwAt(g, b, r, { ...b.s, splash: b.s.splash * BIG_BOOT.splash, dmg: b.s.dmg * BIG_BOOT.dmg, stun: BIG_BOOT.stun, skips: 0 });
      return !!r;
    },
  },
  tom: {
    name: "Digs in",
    blurb: "Nothing hurts him or gets past him for 8 seconds.",
    rest: 40,
    lasts: 8,
    reach: () => 70,
    use: () => true,
  },
  goose: {
    name: "Sees red",
    blurb: "Pecks 3 times as fast for 8 seconds, and stops even a boss.",
    rest: 45,
    lasts: 8,
    reach: (b) => b.s.range,
    use: (g, b) => plain(inReach(g, b, b.s.range).filter((r) => onFoot(g, r))),
    during(s) {
      s.rate *= 3;
      s.speed *= 1.5;
      s.grip = 1;
    },
  },
  owl: {
    name: "Night flight",
    blurb: "Flies the whole path, and hits everybody on it once.",
    rest: 60,
    reach: () => ALL_OVER,
    use: nightFlight,
  },
  turkey: {
    name: "The whopper",
    blurb: "One huge pumpkin rolls all the way to the hedge. 4 times the damage, and a 2-second stun.",
    rest: 50,
    reach: () => ALL_OVER,
    use: whopper,
  },
  wren: {
    name: "Full tilt",
    blurb: "Shakes her bird awake, and doubles its speed for 6 seconds.",
    rest: 45,
    lasts: 6,
    reach: () => ALL_OVER,
    use(g, b) {
      const bird = hostOf(g, b);
      if (!bird || isAsleep(g, bird) || !plain(inReach(g, bird, bird.s.range))) return false;
      bird.stunUntil = Math.min(bird.stunUntil, g.tick);
      return true;
    },
    // Twice whatever she makes of it already.
    during(s) {
      s.rally = 1 + 2 * s.rally;
    },
  },
  peacock: {
    name: "The full show",
    blurb: "Stops every raider but a boss for 3 seconds, once each.",
    rest: 60,
    lasts: 4,
    reach: () => ALL_OVER,
    use: (g) => g.raiders.some((r) => wouldStop(g, r)),
  },
};

/** Why a bird cannot do her trick now, or null if she can. */
export function heldBack(g: Game, b: Bird): "unearned" | "between" | "dizzy" | "resting" | "asleep" | "broody" | null {
  if (!ABILITIES[b.kind] || !isPinned(b.up) || g.rules.includes("notricks")) return "unearned";
  if (isAsleep(g, b)) return "asleep";
  if (g.phase !== "wave") return "between";
  if (b.stunUntil > g.tick) return "dizzy";
  if (isBroody(g, b)) return "broody";
  return b.rest > 0 ? "resting" : null;
}

/** The tricks of one kind of bird, for the button that does them. */
export interface TrickState {
  kind: FlockId;
  /** How many times it could be done now, and whether one is at it. */
  ready: number;
  on: boolean;
  /** Seconds until the next is ready, and what share of her rest that is. Both 0 if one is. */
  wait: number;
  share: number;
}

/** Every kind with a trick to do, in the order of the shop. */
export function tricksIn(g: Game): TrickState[] {
  const all: TrickState[] = [];
  if (g.rules.includes("notricks")) return all;
  for (const kind of FLOCK_ORDER) {
    const trick = ABILITIES[kind];
    const birds = trick ? withRiders(g.towers).filter((b) => b.kind === kind && isPinned(b.up) && !isAsleep(g, b)) : [];
    if (!trick || !birds.length) continue;
    const turns = has(g, "encore") ? 2 : 1;
    const ready = birds.reduce((n, b) => n + (b.rest <= 0 && b.stunUntil <= g.tick && !isBroody(g, b) ? turns - b.encore : 0), 0);
    const wait = ready ? 0 : Math.ceil(Math.min(...birds.map((b) => restLeft(g, b))) / HZ);
    all.push({ kind, ready, on: birds.some((b) => b.power > 0), wait, share: Math.min(1, wait / trick.rest) });
  }
  return all;
}

/** Ticks until she could do it again, with a stun counted in, and a cuckoo's egg. */
export const restLeft = (g: Game, b: Bird): number => Math.max(b.rest / (1 + b.s.haste), b.stunUntil - g.tick, b.broody - g.tick, 0);

/** "Dot: Flare", for a label. */
export const trickName = (kind: FlockId): string => `${FLOCK[kind].name}: ${ABILITIES[kind]?.name ?? ""}`;
