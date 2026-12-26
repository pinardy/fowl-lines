import type { Bird, Game, Lob, Point, Raider, Shot, Stats } from "./types";
import { closest, middleOf, pickTarget } from "./aim";
import { blast, honey, hurt, shove, show, stun } from "./blows";
import { FLOCK } from "./flock";
import { liftOf } from "./ground";
import { knockOff } from "./loft";
import { isAwed } from "./peacock";
import { overHoney } from "./perks";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { placeIn } from "./scarecrow";
import { isFlying, isUnder, isWinged } from "./state";
import { isClear, stopAt } from "./trees";
import { isDouble } from "./trophies";
import { driftOf } from "./wind";
import { HEIGHT, WIDTH } from "./yards";

// Whatever is thrown: how it leaves, how it flies, and what it does when it lands.

/** How far a stone skips to its next raider. */
const SKIP_REACH = 115;
/** Ticks a boot is in the air, and for a boot that bounces, on each bounce, and how far that can take it. */
const LOB_TIME = Math.round(0.6 * HZ);
const BOUNCE_TIME = Math.round(0.4 * HZ);
const BOUNCE_REACH = 170;
/** Seconds that a burning quill keeps burning. */
const BURN_FOR = 3;

/** Where a bird's shots leave from. */
const beakOf = (g: Game, b: Bird) => ({ x: b.x + b.face * 9, y: b.y - liftOf(g.map, b) - 32 * FLOCK[b.kind].size * (FLOCK[b.kind].breed === "chick" ? 0.6 : 1) });

/** Which way to throw to hit a raider by the time the shot gets there, and the same along the ground, where the trees are.
    A throw at what flies goes over them, so for that there is none. */
function aimFrom(g: Game, b: Bird, from: Point, r: Raider, v: number): { angle: number; low: number | null } {
  const up = middleOf(g, r);
  let to: Point = r;
  // Aim at where it will be by then. Twice round is near enough.
  for (let i = 0; i < 2; i++) to = placeIn(g, r, Math.hypot(to.x - from.x, to.y - up - from.y) / v);
  return { angle: Math.atan2(to.y - up - from.y, to.x - from.x), low: isFlying(g, r) ? null : Math.atan2(to.y - b.y, to.x - b.x) };
}

/** Throws at a raider: with her own numbers, or with others for a trick. */
export function throwAt(g: Game, b: Bird, r: Raider, s: Stats = b.s) {
  const def = FLOCK[b.kind];
  if (Math.abs(r.x - b.x) > 6) b.face = r.x > b.x ? 1 : -1;
  const from = beakOf(g, b);
  b.act = 0;
  b.cd = Math.max(2, Math.round(HZ / s.rate));
  g.events.push({ t: "throw", kind: def.shot! });
  if (def.shot === "boot") {
    const to = placeIn(g, r, LOB_TIME);
    g.shots.push({
      id: g.nextId++,
      kind: "boot",
      from: b.id,
      x: from.x,
      y: from.y,
      vx: 0,
      vy: 0,
      life: LOB_TIME,
      dmg: s.dmg,
      pierce: 0,
      hit: [],
      skips: s.skips,
      lob: { sx: from.x, sy: from.y, tx: to.x, ty: to.y, t: 0, T: LOB_TIME },
      s,
    });
    return;
  }
  const v = s.speed / HZ;
  const aims = [aimFrom(g, b, from, r, v)];
  if (s.apart) {
    const picked = [r];
    for (let next = pickTarget(g, b, picked); next && picked.length < s.shots; next = pickTarget(g, b, picked)) {
      picked.push(next);
      aims.push(aimFrom(g, b, from, next, v));
    }
  }
  let { dmg } = s;
  if (s.focus) {
    b.streak = b.mark === r.id ? Math.min(s.focus, b.streak + 1) : 0;
    b.mark = r.id;
    dmg += b.streak;
  }
  const life = Math.ceil((s.range * 1.3 + driftOf(g, b, s.range) + 40) / v);
  for (let i = 0; i < s.shots; i++) {
    // Side by side, or one to each of those picked, and round again close beside if there are not enough of them.
    const { angle, low } = aims[i % aims.length];
    const a = angle + (s.apart ? Math.floor(i / aims.length) * 0.07 : (i - (s.shots - 1) / 2) * s.spread);
    g.shots.push({
      id: g.nextId++,
      kind: def.shot!,
      from: b.id,
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      stop: low === null ? undefined : stopAt(g.map, b, low + a - angle, v, life),
      dmg,
      pierce: s.pierce,
      hit: [],
      skips: s.skips,
      lob: null,
      s,
    });
  }
}

/** How many ticks behind the first the second of a double throw is. */
const BEHIND = 5;
/** Throws again, close behind what she has just thrown, if it is one of those that come out double. */
export function throwAgain(g: Game, b: Bird, r: Raider) {
  if (!isDouble(g)) return;
  const from = g.shots.length;
  throwAt(g, b, r);
  for (const shot of g.shots.slice(from)) {
    if (shot.lob) shot.lob.T += BEHIND;
    else Object.assign(shot, { x: shot.x - shot.vx * BEHIND, y: shot.y - shot.vy * BEHIND, life: shot.life + BEHIND });
  }
}

/** A shot has reached a raider. Returns whether it carries on. */
function strike(g: Game, shot: Shot, r: Raider): boolean {
  const s = shot.s;
  shot.hit.push(r.id);
  g.events.push({ t: "hit", kind: shot.kind, x: shot.x, y: shot.y });
  if (shot.kind === "honey") {
    if (s.splash)
      for (const other of g.raiders) {
        if (other.hp > 0 && !isUnder(g, other) && Math.hypot(other.x - r.x, other.y - r.y) <= s.splash) honey(g, other, s);
      }
    else honey(g, r, s);
    return false;
  }
  const winged = isWinged(r);
  hurt(g, r, shot.dmg * (winged ? s.flyer : 1) * (r.hp >= r.max ? s.fresh : 1) * (isAwed(g, r) ? s.steady : 1), { bucket: s.bucket, through: shot.kind === "quill", from: shot.from });
  stun(g, r, s.stun);
  if (s.burn) {
    r.burn = Math.max(r.burnUntil > g.tick ? r.burn : 0, s.burn);
    r.burnUntil = g.tick + BURN_FOR * HZ;
  }
  if (s.ground && winged) show(g, r, s.ground);
  if (shot.kind === "clod") knockOff(g, r);
  if (s.knock) shove(g, r, s.knock);
  // An egg or a clod that bursts does the same to whoever is standing by.
  if (s.splash)
    for (const other of g.raiders) {
      if (other === r || other.hp <= 0 || isUnder(g, other) || Math.hypot(other.x - r.x, other.y - r.y) > s.splash) continue;
      const flies = isWinged(other);
      hurt(g, other, shot.dmg * (flies ? s.flyer : 1), { bucket: s.bucket, from: shot.from });
      if (s.ground && flies) show(g, other, s.ground);
      if (shot.kind === "clod") knockOff(g, other);
    }
  return skip(g, shot, r) || --shot.pierce > 0;
}

/** Sends a stone on from a raider to the nearest one it has not hit yet. It does not skip through a tree, but it goes over one to or from what flies. */
function skip(g: Game, shot: Shot, r: Raider): boolean {
  if (shot.skips <= 0) return false;
  const next = closest(g, SKIP_REACH, (other) =>
    other.hp <= 0 || other.hen || isUnder(g, other) || shot.hit.includes(other.id) || !(isFlying(g, r) || isFlying(g, other) || isClear(g.map, r, other))
      ? Infinity
      : Math.hypot(other.x - r.x, other.y - r.y),
  );
  if (!next) return false;
  shot.skips--;
  shot.dmg += shot.s.gather;
  const v = Math.hypot(shot.vx, shot.vy);
  const a = Math.atan2(next.y - middleOf(g, next) - shot.y, next.x - shot.x);
  shot.vx = Math.cos(a) * v;
  shot.vy = Math.sin(a) * v;
  shot.life = Math.ceil(SKIP_REACH / v) + 8;
  shot.stop = isFlying(g, r) || isFlying(g, next) ? undefined : stopAt(g.map, r, Math.atan2(next.y - r.y, next.x - r.x), v, shot.life);
  return true;
}

/** Sends a boot that has landed on to the nearest raider it has not just landed on, or failing that one that it has. */
function bounce(g: Game, shot: Shot, { tx, ty }: Lob): boolean {
  if (shot.skips <= 0) return false;
  const next = closest(g, BOUNCE_REACH * 2, (r) => {
    if (r.hp <= 0 || r.hen || isUnder(g, r) || (!shot.s.high && isFlying(g, r))) return Infinity;
    const dist = Math.hypot(r.x - tx, r.y - ty);
    return dist > BOUNCE_REACH ? Infinity : dist > shot.s.splash ? dist : dist + BOUNCE_REACH;
  });
  if (!next) return false;
  shot.skips--;
  const to = placeIn(g, next, BOUNCE_TIME);
  shot.lob = { sx: tx, sy: ty - 12, tx: to.x, ty: to.y, t: 0, T: BOUNCE_TIME };
  return true;
}

export function moveShots(g: Game) {
  let keep = 0;
  for (const shot of g.shots) {
    let flying = true;
    if (shot.lob) {
      const lob = shot.lob;
      lob.t++;
      const t = lob.t / lob.T;
      shot.x = lob.sx + (lob.tx - lob.sx) * t;
      shot.y = lob.sy + (lob.ty - lob.sy) * t - Math.sin(t * Math.PI) * 70;
      if (lob.t >= lob.T) {
        blast(g, lob.tx, lob.ty, shot.s.splash, shot.dmg, { air: !!shot.s.high, under: false, stun: shot.s.stun, ground: shot.s.ground, bucket: shot.s.bucket, from: shot.from });
        g.events.push({ t: "land", x: lob.tx, y: lob.ty, r: shot.s.splash });
        flying = bounce(g, shot, lob);
      }
    } else {
      shot.x += shot.vx;
      shot.y += shot.vy;
      if (--shot.life === shot.stop) {
        g.events.push({ t: "leaves", x: shot.x, y: shot.y });
        flying = false;
      } else if (shot.life <= 0 || shot.x < -20 || shot.x > WIDTH + 20 || shot.y < -20 || shot.y > HEIGHT + 20) flying = false;
      else
        for (const r of g.raiders) {
          const reach = RAIDERS[r.kind].girth + 5;
          const dx = r.x - shot.x;
          if (dx > reach || dx < -reach || r.hp <= 0 || r.hen || isUnder(g, r) || shot.hit.includes(r.id) || (shot.kind === "honey" && overHoney(g, r))) continue;
          const dy = r.y - middleOf(g, r) - shot.y;
          if (!(dx * dx + dy * dy > reach * reach) && !strike(g, shot, r)) {
            flying = false;
            break;
          }
        }
    }
    if (flying) g.shots[keep++] = shot;
  }
  g.shots.length = keep;
}
