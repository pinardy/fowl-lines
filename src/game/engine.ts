import type { Aim, Bird, Coming, FlockId, Game, PathPoint, Point, Raider, RuleId, Shot, Spot, Stats } from "./types";
import { baleNear, hayShare, inDark, liftOf, mudShare, DARK } from "./ground";
import { FLOCK, PEPPER_FUSE, PLAIN, SCRATCHES, SCRATCH_EVERY, SELL_BACK, SHELLY_DIG, canUpgrade, statsOf } from "./flock";
import { SWIFT, halved, isFull, isRule, medalsFor } from "./honours";
import { eggsOut, flee, grab, heading, litterOf, progress, pushedBack, recover, reekOn } from "./mischief";
import { BRAVE, earlyCorn, isAbout, latestRound, shareLeft, whyNotEarly } from "./overlap";
import { BUCKET_HP, RAIDERS } from "./raiders";
import { HZ, queueFor, roundPay, toughness } from "./rounds";
import { BIRD_ROOM, BOUNDS, HEIGHT, PATH_HALF, ROUNDS, WIDTH, YARDS, nearestLane, pathOf, pointAt } from "./yards";

// The rules. A game is plain data that `step` moves on by one tick, so it can be saved as it stands.
// Nothing here draws or makes a sound: what happens goes in `events`, for the screen to pick up.

/** The henhouse holds no more than this. */
const MAX_EGGS = 30;
/** Ticks between a raider's bites. */
const BITE_EVERY = 48;
/** Reynard: how long he crouches, how long he runs, and the wait between runs. */
export const CROUCH = Math.round(0.9 * HZ);
const DASH = Math.round(1.3 * HZ);
const DASH_EVERY = 7 * HZ;
/** Bruin: how long he draws his paw back, the wait between swats, how far one reaches, and how long it stuns for. */
export const WINDUP = Math.round(1.2 * HZ);
const SWAT_EVERY = 8 * HZ;
export const SWAT_REACH = 135;
const SWAT_STUN = 4 * HZ;
/** How far a stone skips to its next raider. */
const SKIP_REACH = 115;
/** Ticks a boot is in the air. */
const LOB_TIME = Math.round(0.6 * HZ);

/** Filled in by `pointAt`, and read straight away. */
const at: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };

export function newGame(map: number, rules: readonly RuleId[] = []): Game {
  const yard = YARDS[map];
  return {
    map,
    tick: 0,
    corn: yard.corn,
    eggs: yard.eggs,
    round: 0,
    phase: "build",
    onward: false,
    towers: [],
    raiders: [],
    shots: [],
    queue: [],
    nextId: 1,
    seed: 1,
    seenOff: 0,
    sent: 0,
    rules: [...rules],
    eggsLost: 0,
    goldie: false,
    peak: 0,
    hurried: 0,
    watched: true,
    medals: [],
    events: [],
  };
}

const fill = <T,>(blank: Partial<T>, had: T): T => ({ ...blank, ...had });

/** A game that was written down, perhaps by an older version, with whatever has been added to games since filled in. */
export function revive(kept: Game): Game {
  const g: Game = { ...newGame(kept.map), ...kept, events: [] };
  // Nobody was keeping count for the medals in an old game, so it cannot say it never lost an egg.
  g.watched = kept.watched === true;
  g.rules = (kept.rules ?? []).filter(isRule);
  const round = g.round + 1;
  g.queue = (kept.queue ?? []).map((c) => fill<Coming>({ round, lane: 0 }, c));
  g.raiders = kept.raiders.map((r) => fill<Raider>({ round, lane: 0, loot: 0 }, r));
  g.towers = kept.towers.map((b) => fill<Bird>({ lane: 0 }, b));
  g.shots = (kept.shots ?? []).map((shot) => ({ ...shot, s: fill<Stats>(PLAIN, shot.s) }));
  restat(g);
  return g;
}

/** Whether a bird can be put down at a place, and if not, why. A bird for the path is moved to the middle of it, and one near a bale on to that. */
export function spotFor(g: Game, kind: FlockId, x: number, y: number): Spot {
  const def = FLOCK[kind];
  const bale = def.ground === "grass" && baleNear(g.map, x, y);
  if (bale) ({ x, y } = bale);
  const yard = YARDS[g.map];
  const near = nearestLane(g.map, x, y);
  const path = pathOf(g.map, near.lane);
  const spot = { ok: false, x, y, lane: near.lane, d: 0, why: "" };
  if (isFull(g, kind)) return { ...spot, why: `Two of ${def.name} is the most` };
  const onPond = (edge: number) => yard.ponds.some((pond) => ((x - pond.x) / (pond.rx + edge)) ** 2 + ((y - pond.y) / (pond.ry + edge * 0.8)) ** 2 <= 1);
  if (def.ground === "path") {
    if (near.gap > PATH_HALF + 26) return { ...spot, why: `${def.name} goes on the path` };
    if (near.d < 150 || near.d > path.length - 110) return { ...spot, why: "Too near the end of the path" };
    const mid: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };
    pointAt(path, near.d, mid);
    spot.x = mid.x;
    spot.y = mid.y;
    spot.d = near.d;
    if (g.towers.some((b) => FLOCK[b.kind].ground === "path" && Math.hypot(b.x - mid.x, b.y - mid.y) < 40))
      return { ...spot, why: "Somebody is there already" };
    return { ...spot, ok: true };
  }
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || y < BOUNDS.y0 || y > BOUNDS.y1) return { ...spot, why: "Out of the yard" };
  if (def.ground === "water") {
    if (!onPond(-16)) return { ...spot, why: `${def.name} only goes on water` };
  } else {
    if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    if (onPond(9)) return { ...spot, why: "Only Puddles goes on water" };
  }
  if (g.towers.some((b) => FLOCK[b.kind].ground !== "path" && Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2))
    return { ...spot, why: "Somebody is there already" };
  return { ...spot, ok: true };
}

/**
 * Works out every bird's numbers again: her own upgrades and the bale she is on, then the best rally and the best beacon
 * she stands in, then the dark. Lanterns are done first time round, so it does not matter who was put down when.
 */
function restat(g: Game) {
  for (const b of g.towers) {
    b.s = statsOf(b.kind, b.up);
    b.s.range *= hayShare(g.map, b);
  }
  for (const b of g.towers) {
    let rally = 0;
    let beacon = 0;
    for (const other of g.towers) {
      if (other === b || (!other.s.rally && !other.s.beacon) || Math.hypot(other.x - b.x, other.y - b.y) > statsOf(other.kind, other.up).range * hayShare(g.map, other)) continue;
      rally = Math.max(rally, other.s.rally);
      beacon = Math.max(beacon, other.s.beacon);
    }
    if (rally) {
      b.s.rate *= 1 + rally;
      if (b.s.every) b.s.every /= 1 + rally;
    }
    if (beacon && b.kind !== "dot") b.s.range *= 1 + beacon;
    if (inDark(g, b)) b.s.range *= 1 - DARK;
  }
}

/** What a bird would be able to do if she were put down at a place, with the ground and her neighbours counted in, and whether it is dark there. */
export function statsAt(g: Game, kind: FlockId, { x, y }: Point): { s: Stats; dark: boolean } {
  const her = { id: 0, kind, x, y, up: [0, 0] } as unknown as Bird;
  const then: Game = { ...g, towers: [...g.towers.map((b) => ({ ...b })), her] };
  restat(then);
  return { s: her.s, dark: inDark(then, her) };
}

/** Puts a bird down, if she can go there and there is corn for her. */
export function place(g: Game, kind: FlockId, x: number, y: number): Bird | null {
  const def = FLOCK[kind];
  if (g.phase === "lost" || g.corn < def.cost) return null;
  const spot = spotFor(g, kind, x, y);
  if (!spot.ok) return null;
  const stats = statsOf(kind, [0, 0]);
  pointAt(pathOf(g.map, spot.lane), def.ground === "path" ? spot.d : nearestLane(g.map, spot.x, spot.y).d, at);
  // She looks towards the path, or up it if she stands on it.
  const face = def.ground === "path" ? (at.dx > 0.35 ? -1 : 1) : at.x >= spot.x ? 1 : -1;
  const bird: Bird = {
    id: g.nextId++,
    kind,
    x: spot.x,
    y: spot.y,
    lane: spot.lane,
    d: spot.d,
    up: [0, 0],
    aim: "first",
    cd: 20,
    act: 999,
    age: 0,
    face,
    hp: stats.hp || 1,
    spent: def.cost,
    stunUntil: 0,
    left: 0,
    s: stats,
    tally: 0,
  };
  // Put down in the middle of a round, she still gets half of it.
  if (kind === "goldie" && g.phase === "wave") {
    bird.left = 2;
    bird.cd = SCRATCH_EVERY * HZ;
  }
  g.corn -= def.cost;
  g.towers.push(bird);
  g.peak = Math.max(g.peak, g.towers.length);
  if (kind === "goldie") g.goldie = true;
  restat(g);
  return bird;
}

/** What a bird sells for. A hurt one is worth less. */
export function sellPrice(b: Bird): number {
  if (FLOCK[b.kind].once) return 0;
  const health = b.s.hp ? Math.max(0, Math.min(1, b.hp / b.s.hp)) : 1;
  return Math.floor(b.spent * SELL_BACK * health);
}

export function sell(g: Game, id: number): boolean {
  const b = g.towers.find((t) => t.id === id);
  if (!b || FLOCK[b.kind].once || g.rules.includes("keeps")) return false;
  g.corn += sellPrice(b);
  g.towers = g.towers.filter((t) => t !== b);
  restat(g);
  return true;
}

/** Buys the next step on one of a bird's two paths. */
export function upgrade(g: Game, id: number, path: number): boolean {
  const b = g.towers.find((t) => t.id === id);
  const paths = b && FLOCK[b.kind].paths;
  if (!b || !paths || !canUpgrade(b.up, path)) return false;
  const next = paths[path][b.up[path]];
  if (g.corn < next.cost) return false;
  g.corn -= next.cost;
  b.spent += next.cost;
  const before = b.s.hp;
  b.up[path]++;
  restat(g);
  // More health to have is health she has.
  if (b.s.hp > before) b.hp += b.s.hp - before;
  g.events.push({ t: "up", x: b.x, y: b.y });
  return true;
}

export function setAim(g: Game, id: number, aim: Aim) {
  const b = g.towers.find((t) => t.id === id);
  if (b) b.aim = aim;
}

/** Starts the next round, when the last one is over. */
export function sendRound(g: Game): boolean {
  if (g.phase !== "build") return false;
  callRound(g, g.round + 1);
  return true;
}

/** Sends the next round on top of the ones still out, for extra corn. */
export function sendEarly(g: Game): boolean {
  if (whyNotEarly(g)) return false;
  const last = latestRound(g);
  const bonus = earlyCorn(g);
  if (shareLeft(g, last) >= BRAVE) g.hurried++;
  g.corn += bonus;
  callRound(g, last + 1, bonus);
  return true;
}

function callRound(g: Game, round: number, early?: number) {
  const quiet = g.phase === "build";
  g.phase = "wave";
  g.sent = round;
  const fresh = queueFor(round, g.tick, YARDS[g.map].lanes.length);
  g.queue = quiet ? fresh : [...g.queue, ...fresh].sort((a, b) => a.at - b.at);
  for (const b of g.towers) {
    if (b.kind === "goldie") {
      // Four scratches for each round, however close together they come: what she has not got to yet is not lost.
      if (quiet || b.left <= 0) b.cd = 2 * HZ;
      b.left = (quiet ? 0 : b.left) + SCRATCHES;
      if (b.s.early) {
        g.corn += b.s.early;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: b.s.early });
      }
    }
    // Tom only gets his breath back in the quiet, or calling a round would be a way to heal him in the thick of it.
    if (b.s.mend && quiet) b.hp = b.s.hp;
  }
  g.events.push({ t: "round", n: round, boss: fresh.some((r) => RAIDERS[r.kind].boss), ...(early === undefined ? {} : { early }) });
}

/** Eggs that are gone for good. Every egg lost has to come through here, as a medal hangs on it.
    With `carried`, they had left the henhouse already, in the paws of somebody who has now got away with them. */
export function loseEggs(g: Game, eggs: number, carried = false): number {
  const gone = carried ? eggs : Math.min(g.eggs, eggs);
  if (!carried) g.eggs -= gone;
  g.eggsLost += gone;
  return gone;
}

/** Carries on past the last round. */
export function playOn(g: Game) {
  if (g.phase === "won") {
    g.onward = true;
    g.phase = "build";
  }
}

/** In a lantern's light, or frightened up by a crow. */
const isShown = (g: Game, r: Raider): boolean => r.lit || r.shownUntil > g.tick;
/** Underground, where nothing can aim at it. */
export const isUnder = (g: Game, r: Raider): boolean => !!RAIDERS[r.kind].digs && !isShown(g, r);
export const isFlying = (g: Game, r: Raider): boolean => !!RAIDERS[r.kind].flies && r.shownUntil <= g.tick;
/** How high up to aim. */
const middleOf = (g: Game, r: Raider): number => RAIDERS[r.kind].girth * 0.6 + (isFlying(g, r) ? 30 : 0);

function spawn(g: Game, { kind, round, lane }: Omit<Coming, "at">, d: number = 0) {
  const def = RAIDERS[kind];
  const tough = toughness(round);
  const hp = Math.round(def.hp * tough);
  const bucket = kind === "bucket" ? Math.round(BUCKET_HP * tough) : 0;
  const r: Raider = {
    id: g.nextId++,
    kind,
    round,
    lane,
    d,
    x: 0,
    y: 0,
    face: -1,
    hp,
    max: hp,
    bucket,
    bucketMax: bucket,
    slow: 0,
    slowUntil: 0,
    sting: 0,
    stunUntil: 0,
    shownUntil: 0,
    lit: false,
    flash: 0,
    bite: -1,
    wait: kind === "reynard" ? 5 * HZ : 3 * HZ,
    windup: 0,
    dash: 0,
    stride: (g.nextId * 1.7) % 6,
    v: 0,
    loot: 0,
  };
  const start: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };
  pointAt(pathOf(g.map, lane), d, start);
  r.x = start.x;
  r.y = start.y;
  g.raiders.push(r);
}

/** Lets a sow's piglets out where she stood. Only done between ticks, when nothing is going through the raiders. */
function bringLitter(g: Game, r: Raider) {
  const spots = litterOf(g, r);
  if (!spots.length) return;
  for (const d of spots) spawn(g, { kind: RAIDERS[r.kind].litter!.kind, round: r.round, lane: r.lane }, d);
  g.events.push({ t: "burst", x: r.x, y: r.y });
}

interface Blow {
  /** Goes past a bucket as if it were not there. */
  through?: boolean;
  /** Damage to a bucket is multiplied by this. */
  bucket?: number;
  /** The bird who gets the credit. */
  from?: number;
}

function hurt(g: Game, r: Raider, dmg: number, how: Blow = {}) {
  if (r.hp <= 0 || dmg <= 0) return;
  if (r.bucket > 0 && !how.through) {
    r.bucket = Math.max(0, r.bucket - dmg * (how.bucket ?? 1));
    r.flash = 3;
    g.events.push({ t: "clang", x: r.x, y: r.y - 26 });
    return;
  }
  r.hp -= dmg;
  r.flash = 5;
  if (r.hp <= 0) {
    const def = RAIDERS[r.kind];
    const corn = halved(g, def.corn);
    g.corn += corn;
    g.seenOff++;
    const by = how.from ? g.towers.find((b) => b.id === how.from) : undefined;
    if (by) by.tally++;
    recover(g, r, MAX_EGGS);
    g.events.push({ t: "off", x: r.x, y: r.y, kind: r.kind, corn });
  }
}

function stun(g: Game, r: Raider, secs: number) {
  if (secs <= 0) return;
  const share = RAIDERS[r.kind].boss ? 0.4 : 1;
  r.stunUntil = Math.max(r.stunUntil, g.tick + Math.round(secs * share * HZ));
}

/** Honey on its feet. A boss is slowed half as much, and not at all while he is running. */
function stick(g: Game, r: Raider, s: Stats) {
  if (r.dash > 0 || isFlying(g, r)) return;
  r.slow = Math.max(r.slowUntil > g.tick ? r.slow : 0, RAIDERS[r.kind].boss ? s.slow * 0.5 : s.slow);
  r.slowUntil = g.tick + Math.round(s.slowFor * HZ);
  r.sting = Math.max(r.sting, s.sting);
}

/** Hurts everything near a place. */
function blast(g: Game, x: number, y: number, radius: number, dmg: number, how: Blow & { air: boolean; under: boolean; stun?: number }) {
  for (const r of g.raiders) {
    if (r.hp <= 0 || (!how.air && isFlying(g, r)) || (!how.under && isUnder(g, r)) || Math.hypot(r.x - x, r.y - y) > radius + RAIDERS[r.kind].girth * 0.5)
      continue;
    hurt(g, r, dmg, { bucket: how.bucket, from: how.from });
    if (how.stun) stun(g, r, how.stun);
  }
}

function moveRaiders(g: Game) {
  const toms = g.towers.filter((b) => b.kind === "tom");
  const pace = g.rules.includes("swift") ? SWIFT : 1;
  for (const r of g.raiders) {
    if (r.hp <= 0) continue;
    const def = RAIDERS[r.kind];
    const path = pathOf(g.map, r.lane);
    const way = heading(r);
    if (r.flash > 0) r.flash--;
    if (r.sting > 0 && r.slowUntil > g.tick && (g.tick + r.id) % HZ === 0) hurt(g, r, r.sting, { through: true });
    if (r.hp <= 0) continue;
    const dizzy = r.stunUntil > g.tick;
    // Reynard crouches, then runs.
    if (r.kind === "reynard" && !dizzy) {
      if (r.dash > 0) r.dash--;
      else if (r.windup > 0) {
        if (--r.windup === 0) {
          r.dash = DASH;
          g.events.push({ t: "dash" });
        }
      } else if (--r.wait <= 0) {
        r.windup = CROUCH;
        r.wait = DASH_EVERY;
      }
    } else if (r.kind === "bruin" && !dizzy) {
      if (r.windup > 0) {
        if (--r.windup === 0) {
          for (const b of g.towers) {
            if (Math.hypot(b.x - r.x, b.y - r.y) > SWAT_REACH) continue;
            b.stunUntil = g.tick + SWAT_STUN;
            if (b.kind === "tom") b.hp -= def.bite;
          }
          g.events.push({ t: "swat", x: r.x, y: r.y, r: SWAT_REACH });
        }
      } else if (--r.wait <= 0) {
        if (g.towers.some((b) => Math.hypot(b.x - r.x, b.y - r.y) <= SWAT_REACH)) {
          r.windup = WINDUP;
          r.wait = SWAT_EVERY;
        } else r.wait = 20;
      }
    }
    // How far it gets this tick.
    let v = (def.speed / HZ) * pace;
    if (r.dash > 0) v *= 4;
    else if (r.slowUntil > g.tick) v *= 1 - r.slow;
    if (def.flies && r.shownUntil > g.tick) v *= 0.6;
    // Mud is only for those on foot, and does no more to a run than honey does.
    if (r.dash <= 0 && !isFlying(g, r) && !isUnder(g, r)) v *= mudShare(g.map, r);
    if (dizzy || r.windup > 0) v = 0;
    // A Tom just ahead stops it, unless it is going underneath him.
    let inWay: Bird | null = null;
    if (!isUnder(g, r))
      for (const b of toms) {
        const gap = (b.d - r.d) * way;
        if (b.hp > 0 && b.lane === r.lane && gap >= -6 && gap <= 16 + def.girth * 0.4) inWay = b;
      }
    if (inWay) {
      v = 0;
      if (!dizzy && r.windup === 0) {
        r.bite = r.bite < 0 ? 0 : r.bite + 1;
        if (r.bite >= BITE_EVERY) {
          r.bite = 0;
          inWay.hp -= def.bite;
          inWay.act = 0;
          g.events.push({ t: "bite", x: inWay.x, y: inWay.y - 30 });
          if (inWay.s.thorns) hurt(g, r, inWay.s.thorns, { through: true, from: inWay.id });
        }
      }
    } else r.bite = -1;
    r.v = v * way;
    r.d += r.v;
    r.stride += v * 0.3;
    pointAt(path, r.d, at);
    r.x = at.x;
    r.y = at.y;
    if (Math.abs(at.dx) > 0.35) r.face = at.dx * way > 0 ? 1 : -1;
    if (way < 0) {
      if (r.d <= 0) {
        loseEggs(g, r.loot, true);
        flee(g, r);
      }
    } else if (r.d >= path.length && !grab(g, r)) {
      r.hp = 0;
      const eggs = loseEggs(g, def.eggs);
      g.events.push({ t: "in", kind: r.kind, eggs });
    }
  }
}

function canAim(g: Game, kind: FlockId, r: Raider): boolean {
  return !(r.hp <= 0 || isUnder(g, r) || ((kind === "duke" || kind === "clover") && isFlying(g, r)));
}

/** The raider a bird would throw at now. */
function pickTarget(g: Game, b: Bird): Raider | null {
  let best: Raider | null = null;
  let top = -1 / 0;
  const range = b.s.range;
  for (const r of g.raiders) {
    const dx = r.x - b.x;
    const dy = r.y - b.y;
    if (dx > range || dx < -range || dy > range || dy < -range || !canAim(g, b.kind, r)) continue;
    const dist = Math.hypot(dx, dy);
    if (dist > range) continue;
    const far = progress(g, r);
    let score = b.aim === "first" ? far : b.aim === "last" ? -far : b.aim === "close" ? -dist : (r.hp + r.bucket) * 10000 + r.d;
    // Clover would sooner have one with no honey on it yet.
    if (b.kind === "clover" && r.slowUntil - g.tick < 30) score += 1000000000;
    if (score > top) {
      top = score;
      best = r;
    }
  }
  return best;
}

/** Where a bird's shots leave from. */
const beakOf = (g: Game, b: Bird) => ({ x: b.x + b.face * 9, y: b.y - liftOf(g.map, b) - 32 * FLOCK[b.kind].size * (FLOCK[b.kind].breed === "chick" ? 0.6 : 1) });

function throwAt(g: Game, b: Bird, r: Raider) {
  const def = FLOCK[b.kind];
  const s = b.s;
  const path = pathOf(g.map, r.lane);
  if (Math.abs(r.x - b.x) > 6) b.face = r.x > b.x ? 1 : -1;
  const from = beakOf(g, b);
  b.act = 0;
  b.cd = Math.max(2, Math.round(HZ / s.rate));
  g.events.push({ t: "throw", kind: def.shot! });
  if (def.shot === "boot") {
    pointAt(path, r.d + r.v * LOB_TIME, at);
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
      skips: 0,
      lob: { sx: from.x, sy: from.y, tx: at.x, ty: at.y, t: 0, T: LOB_TIME },
      s,
    });
    return;
  }
  const v = s.speed / HZ;
  let tx = r.x;
  let ty = r.y - middleOf(g, r);
  // Aim at where it will be by the time the shot gets there. Twice round is near enough.
  for (let i = 0; i < 2; i++) {
    const time = Math.hypot(tx - from.x, ty - from.y) / v;
    pointAt(path, r.d + r.v * time, at);
    tx = at.x;
    ty = at.y - middleOf(g, r);
  }
  const aim = Math.atan2(ty - from.y, tx - from.x);
  const life = Math.ceil((s.range * 1.3 + 40) / v);
  for (let i = 0; i < s.shots; i++) {
    const a = aim + (i - (s.shots - 1) / 2) * s.spread;
    g.shots.push({
      id: g.nextId++,
      kind: def.shot!,
      from: b.id,
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      dmg: s.dmg,
      pierce: s.pierce,
      hit: [],
      skips: s.skips,
      lob: null,
      s,
    });
  }
}

function runBirds(g: Game) {
  let gone = false;
  for (const b of g.towers) {
    b.age++;
    b.act++;
    const s = b.s;
    if (b.kind === "tom") {
      if (b.hp <= 0) {
        g.events.push({ t: "gone", x: b.x, y: b.y, kind: "tom" });
        gone = true;
      }
      continue;
    }
    if (b.stunUntil > g.tick) continue;
    // How much of a tick it is to her, with a skunk about.
    const pace = 1 - reekOn(g, b);
    switch (b.kind) {
      case "shelly":
        if (b.age < SHELLY_DIG * HZ) break;
        if (g.raiders.some((r) => r.hp > 0 && !isFlying(g, r) && r.lane === b.lane && Math.abs(r.d - b.d) < 15)) {
          blast(g, b.x, b.y, s.splash, s.dmg, { air: false, under: true, from: b.id });
          g.events.push({ t: "boom", x: b.x, y: b.y, r: s.splash, big: false });
          b.hp = -1;
          gone = true;
        }
        break;
      case "pepper":
        if (b.age < PEPPER_FUSE * HZ) break;
        blast(g, b.x, b.y, s.splash, s.dmg, { air: true, under: true, bucket: 3, from: b.id });
        g.events.push({ t: "boom", x: b.x, y: b.y - 10, r: s.splash, big: true });
        b.hp = -1;
        gone = true;
        break;
      case "goldie":
        if (g.phase !== "wave" || b.left <= 0 || --b.cd > 0) break;
        b.left--;
        b.cd = SCRATCH_EVERY * HZ;
        b.act = 0;
        g.corn += s.corn;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: s.corn });
        break;
      case "rusty": {
        if ((b.cd -= pace) > 0) break;
        b.cd = 0;
        const near = g.raiders.filter((r) => r.hp > 0 && Math.hypot(r.x - b.x, r.y - b.y) <= s.range);
        if (!near.length) break;
        for (const r of near) {
          const boss = RAIDERS[r.kind].boss;
          if (r.dash <= 0) r.d = pushedBack(g, r, s.knock * (boss ? 0.25 : 1));
          stun(g, r, s.stun);
          r.shownUntil = Math.max(r.shownUntil, g.tick + Math.round(s.ground * HZ));
          if (s.dmg) hurt(g, r, s.dmg, { through: true, from: b.id });
        }
        b.cd = Math.round(s.every * HZ);
        b.act = 0;
        g.events.push({ t: "crow", x: b.x, y: b.y - 40, r: s.range });
        break;
      }
      default: {
        if (!FLOCK[b.kind].shot || (b.cd -= pace) > 0) break;
        b.cd = 0;
        const target = pickTarget(g, b);
        if (target) throwAt(g, b, target);
      }
    }
  }
  if (gone) {
    g.towers = g.towers.filter((b) => !(b.hp <= 0 && (b.kind === "tom" || FLOCK[b.kind].once)));
    restat(g);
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
        if (other.hp > 0 && !isUnder(g, other) && Math.hypot(other.x - r.x, other.y - r.y) <= s.splash) stick(g, other, s);
      }
    else stick(g, r, s);
    return false;
  }
  const def = RAIDERS[r.kind];
  hurt(g, r, shot.dmg * (def.flies ? s.flyer : 1), { bucket: s.bucket, through: shot.kind === "quill", from: shot.from });
  stun(g, r, s.stun);
  if (s.ground && def.flies) r.shownUntil = Math.max(r.shownUntil, g.tick + Math.round(s.ground * HZ));
  if (shot.skips > 0) {
    let next: Raider | null = null;
    let best = SKIP_REACH;
    for (const other of g.raiders) {
      if (other.hp <= 0 || isUnder(g, other) || shot.hit.includes(other.id)) continue;
      const dist = Math.hypot(other.x - r.x, other.y - r.y);
      if (dist < best) {
        best = dist;
        next = other;
      }
    }
    if (next) {
      shot.skips--;
      const v = Math.hypot(shot.vx, shot.vy);
      const a = Math.atan2(next.y - middleOf(g, next) - shot.y, next.x - shot.x);
      shot.vx = Math.cos(a) * v;
      shot.vy = Math.sin(a) * v;
      shot.life = Math.ceil(SKIP_REACH / v) + 8;
      return true;
    }
  }
  return --shot.pierce > 0;
}

function moveShots(g: Game) {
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
        blast(g, lob.tx, lob.ty, shot.s.splash, shot.dmg, { air: false, under: false, stun: shot.s.stun, bucket: shot.s.bucket, from: shot.from });
        g.events.push({ t: "land", x: lob.tx, y: lob.ty, r: shot.s.splash });
        flying = false;
      }
    } else {
      shot.x += shot.vx;
      shot.y += shot.vy;
      if (--shot.life <= 0 || shot.x < -20 || shot.x > WIDTH + 20 || shot.y < -20 || shot.y > HEIGHT + 20) flying = false;
      else
        for (const r of g.raiders) {
          const reach = RAIDERS[r.kind].girth + 5;
          const dx = r.x - shot.x;
          if (dx > reach || dx < -reach || r.hp <= 0 || isUnder(g, r) || shot.hit.includes(r.id) || (shot.kind === "honey" && isFlying(g, r))) continue;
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

/** Moves the game on by one tick. */
export function step(g: Game) {
  if (g.phase === "lost" || g.phase === "won") return;
  g.tick++;
  while (g.queue.length && g.queue[0].at <= g.tick) spawn(g, g.queue.shift()!);
  // Lanterns first, so that everybody sees the same moles this tick.
  for (const r of g.raiders) r.lit = false;
  for (const b of g.towers) {
    if (b.kind !== "dot" || b.stunUntil > g.tick) continue;
    for (const r of g.raiders) {
      if (Math.hypot(r.x - b.x, r.y - b.y) <= b.s.range) r.lit = true;
    }
  }
  moveRaiders(g);
  runBirds(g);
  moveShots(g);
  if (g.raiders.some((r) => r.hp <= 0)) {
    const done = g.raiders.filter((r) => r.hp <= 0);
    g.raiders = g.raiders.filter((r) => r.hp > 0);
    for (const r of done) bringLitter(g, r);
  }
  // The last egg is not lost while the thief who has it can still be caught.
  if (g.eggs <= 0 && !eggsOut(g)) {
    g.phase = "lost";
    g.events.push({ t: "lost" });
    return;
  }
  if (g.phase === "wave") settle(g);
}

/** Counts the rounds that are over. One is held once none of its raiders are left, nor any from the rounds before it, so
    a round that is cleared ahead of an older one waits its turn, and each is paid for once. */
function settle(g: Game) {
  const last = latestRound(g);
  const clear = !g.queue.length && !g.raiders.length;
  // Anybody at all holds up the last round out, whichever they came with.
  while (g.round < last && (clear || (g.round + 1 < last && !isAbout(g, g.round + 1)))) {
    g.round++;
    const bonus = halved(g, roundPay(g.round));
    g.corn += bonus;
    for (const b of g.towers) {
      if (!b.s.lay || g.eggs >= MAX_EGGS) continue;
      g.eggs = Math.min(MAX_EGGS, g.eggs + b.s.lay);
      g.events.push({ t: "lay", x: b.x, y: b.y });
    }
    g.events.push({ t: "held", n: g.round, bonus });
  }
  if (!clear) return;
  g.shots.length = 0;
  if (g.round === ROUNDS && !g.onward) {
    g.phase = "won";
    g.medals = medalsFor(g);
    g.events.push({ t: "won" });
  } else g.phase = "build";
}
