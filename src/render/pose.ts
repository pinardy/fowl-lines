import type { Bird, FlockId, Game, Raider, RaiderId, Rank } from "../game/types";
import { HANGS, isBroody } from "../game/cuckoo";
import { isAsleep } from "../game/dared";
import { FLOCK, PEPPER_FUSE, PINNED, SHELLY_DIG, STEPS } from "../game/flock";
import { isSitting } from "../game/moth";
import { isGrazing } from "../game/goat";
import { CURLED_FOR, OVER_FOR } from "../game/hedgehog";
import { BUILDS } from "../game/beaver";
import { SPREADS } from "../game/gale";
import { RAIDERS } from "../game/raiders";
import { HZ } from "../game/rounds";
import { MAKING_OFF } from "../game/sea";
import { isOnWing, isUnder } from "../game/state";
import { REST, RIGS, drawChicken, type Pose } from "./chicken";
import { HEAVE, heavePose, strut } from "./pumpkins";
import { awayPose } from "./sorties";
import { percyPose } from "./stare";
import { SIZE, STILL, drawRaider, raiderHeight, type RaiderPose } from "./critters";

// There are no sprite sheets. What a bird or a raider is doing is turned into a pose for
// the rig: a handful of offsets for the body, head, wing and feet.

type Ctx = CanvasRenderingContext2D;

/** How much the rigs are scaled down to fit the yard. */
export const BIRD_SCALE = 0.6;
export const RAIDER_SCALE = 0.55;

/** A bird standing about: breathing, and blinking now and then. `id` sets her out of step with her neighbours. */
export function idlePose(tick: number, id: number): Pose {
  const pose = breathing(breathOf(tick, id));
  if (isBlinking(tick, id)) pose.eye = "closed";
  return pose;
}
/** From -1, breathed out, to 1. */
export const breathOf = (tick: number, id: number): number => Math.sin(tick * 0.11 + id * 2);
export const isBlinking = (tick: number, id: number): boolean => (tick + id * 53) % 210 < 7;
export const breathing = (breath: number): Pose => ({
  ...REST,
  by: breath * 1.2,
  hy: -breath * 0.7,
  rot: 0.05,
  hx: 2,
  wing: -0.4 + breath * 0.06,
  tail: breath * 0.05,
});

/** How some of them hold themselves when they are doing nothing. */
export function bearing(kind: FlockId, pose: Pose): Pose {
  const eye = pose.eye === "closed" ? "closed" : "angry";
  if (kind === "rusty") return { ...pose, eye };
  if (kind === "tom") return { ...pose, rot: 0, wing: -0.5, eye };
  return pose;
}

/** Throwing: the head whips forward, or for Duke, a big overarm swing of the wing. `k` goes from 1 to 0. */
export function throwPose(kind: FlockId, base: Pose, k: number): Pose {
  if (kind === "duke")
    return { ...base, rot: -0.12 + 0.3 * (1 - k), hx: 2 + 5 * (1 - k), wing: 2.6 - 2.2 * (1 - k), wingExt: 1.3, beak: k * 0.6, eye: "angry" };
  return { ...base, rot: 0.25 * k, hx: 2 + 10 * k, hy: k, beak: k, wing: -0.9, wingExt: 1.15, eye: "angry" };
}

/** How many ticks a throw is drawn for, which is less for a quick bird. */
export const throwTicks = (b: Bird): number => (b.kind === "duke" ? 26 : Math.min(16, Math.max(5, HZ / Math.max(0.1, b.s.rate) - 2)));

/** The winners hop about. */
function cheerPose(tick: number, n: number): Pose {
  const hop = Math.abs(Math.sin(tick * 0.17 + n));
  return {
    ...idlePose(tick, n),
    by: hop * 12,
    f1y: hop * 10,
    f2y: hop * 10,
    wing: 1.3 + hop * 0.6,
    wingExt: 1.2,
    beak: hop > 0.6 ? 0.8 : 0,
    eye: "happy",
    hrot: -0.2,
  };
}

/** What a bird is doing now. */
export function poseOf(b: Bird, tick: number, g: Game): Pose {
  const def = FLOCK[b.kind];
  const rig = RIGS[def.breed];
  const base = idlePose(tick, b.id);
  if (g.phase === "won") return b.kind === "peacock" ? { ...cheerPose(tick, b.id), fan: 1 } : cheerPose(tick, b.id);
  if (g.phase === "lost") return { ...base, rot: -0.12, hy: -3, hrot: 0.35, wing: 0.1, eye: "hurt", beak: 0.5 };
  if (b.stunUntil > g.tick) {
    // Seeing stars.
    const sway = Math.sin(tick * 0.3);
    return { ...base, rot: -0.16 + sway * 0.05, hx: -3, hrot: -0.2 + sway * 0.1, wing: 0.5, beak: 0.6, eye: "hurt" };
  }
  // Her chin on her chest.
  if (isAsleep(g, b)) return { ...base, by: base.by - 2, hy: -5, hrot: 0.3, hx: 3, wing: -0.5, eye: "closed" };
  // Very pleased with herself, and not looking at anybody.
  if (isBroody(g, b)) return { ...base, by: base.by - 2, hy: -2, hrot: -0.12, wing: 0.1, wingExt: 1.1, eye: "happy" };
  switch (b.kind) {
    // Swelling up, about to go.
    case "pepper": {
      const k = Math.min(1, b.age / (PEPPER_FUSE * HZ));
      const shake = Math.sin(tick * 1.7) * 1.6 * k;
      return { ...base, sx: 1 + k * 0.42, sy: 1 + k * 0.42, bx: shake, hx: 2 + shake, wing: 0.3 + k, wingExt: 1.1, beak: k, eye: "angry" };
    }
    case "shelly": {
      if (b.age >= SHELLY_DIG * HZ) return { ...base, by: 0, hy: -1, eye: "angry" };
      // Digging: bobbing down into the earth, one wing going.
      const ph = tick * 0.4;
      return { ...base, rot: 0.2, hy: -4 + Math.sin(ph) * 2, wing: 0.4 + Math.sin(ph) * 0.7 };
    }
    case "goldie":
      if (b.act < 34) {
        // Scratching: a hop, wings out, pleased with herself.
        const hop = Math.sin((b.act / 34) * Math.PI);
        return { ...base, by: hop * 9, f1y: hop * 7, f2y: hop * 7, wing: 0.9 + hop * 0.7, wingExt: 1.15, eye: "happy", beak: hop > 0.5 ? 0.6 : 0 };
      }
      if (g.phase === "wave" && b.left > 0 && b.cd < 50) {
        // About to: one foot rakes the ground.
        const ph = tick * 0.5;
        return { ...base, rot: 0.14, hx: 4, hy: -4, f1x: Math.sin(ph) * rig.leg * 0.3, f1y: Math.max(0, Math.cos(ph)) * 4 };
      }
      return base;
    case "rusty":
      if (b.act < 46) {
        // Crowing: chest out, head back, beak wide.
        const k = Math.sin((b.act / 46) * Math.PI);
        return {
          ...base,
          rot: -0.22 * k,
          by: 3 * k,
          hx: 2 - 4 * k,
          hy: 6 * k,
          hrot: -0.75 * k,
          beak: Math.min(1, k * 1.6),
          wing: -0.4 + k * 1.5,
          wingExt: 1 + k * 0.2,
          tail: 0.3 * k,
          eye: "angry",
        };
      }
      return bearing(b.kind, base);
    case "tom":
      if (b.act < 8) {
        // Bitten.
        const k = b.act / 8;
        return { ...base, rot: -0.3 * (1 - k), bx: -3 * (1 - k), hx: -4 * (1 - k), wing: 0.9 * (1 - k), beak: 0.7, eye: "hurt" };
      }
      return bearing(b.kind, base);
    case "goose":
    case "owl":
      return awayPose(b, base);
    case "turkey":
      return b.act < HEAVE ? heavePose(base, b.act) : strut(base, tick, b.id);
    case "peacock":
      return percyPose(base, b, tick);
    default: {
      const long = throwTicks(b);
      return b.act < long ? throwPose(b.kind, base, 1 - b.act / long) : base;
    }
  }
}

/** Which rosette a bird wears, if she has earned one, and whether it is the best of its colour. */
export const rankOf = (b: Bird): Rank => (b.up[0] >= STEPS ? 3 : b.up[1] >= STEPS ? 4 : b.up[0] >= PINNED ? 1 : b.up[1] >= PINNED ? 2 : 0);

/** From 0 to 1 as something begins, and back again as it ends, given the ticks that are left of it. */
const along = (left: number, all: number): number => (left <= 0 ? 0 : Math.min(1, (all - left + 1) / 9, left / 10));

export function raiderPose(g: Game, r: Raider, tick: number): RaiderPose {
  const long = r.kind === "reynard" ? 54 : r.kind === "heron" ? 132 : r.kind === "beaver" ? BUILDS : r.kind === "gale" ? SPREADS : r.kind === "cuckoo" ? HANGS : 72;
  return {
    stride: r.stride,
    bite: r.bite >= 0 ? r.bite / 48 : -1,
    flash: r.flash > 0,
    stuck: false,
    flying: isOnWing(g, r),
    bucket: r.bucketMax ? r.bucket / r.bucketMax : 0,
    tick: tick + r.id * 7,
    under: isUnder(g, r),
    loot: r.loot > 0 || r.beak > 0 || (r.kind === "cuckoo" && !r.sated),
    away: r.face > 0,
    windup: r.windup > 0 ? 1 - r.windup / long : 0,
    dash: r.dash > 0 || !!r.leap || (r.kind === "barnacle" && r.off === MAKING_OFF),
    look: 0,
    bird: r.bird?.kind,
    sits: isSitting(r) || isGrazing(r),
    wild: r.wild,
    curl: along(r.curlUntil - g.tick, CURLED_FOR),
    over: along(r.overUntil - g.tick, OVER_FOR),
  };
}

/** A bird on her own, for the shop and the pages. */
export function drawBirdPicture(ctx: Ctx, kind: FlockId, scale: number, tick: number = 40) {
  const def = FLOCK[kind];
  ctx.save();
  ctx.scale(scale * def.size, scale * def.size);
  drawChicken(ctx, def, { ...idlePose(tick, 3), eye: "open", fan: 1 });
  ctx.restore();
}

/** A raider on its own, the middle of it on the origin. */
export function drawRaiderPicture(ctx: Ctx, kind: RaiderId, scale: number) {
  const { z, nose } = SIZE[kind];
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-nose * z, 0);
  drawRaider(ctx, kind, { ...STILL, flying: !!RAIDERS[kind].flies });
  ctx.restore();
}

/** How much room a raider's picture needs: half its length, and its height with its wings up. */
export const raiderRoom = (kind: RaiderId) => ({
  half: SIZE[kind].z * SIZE[kind].nose * 1.25,
  tall: raiderHeight(kind) + (RAIDERS[kind].flies ? SIZE[kind].z * 34 : 6),
});
