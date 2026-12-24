import type { Aim, Bird, Coming, FlockId, Game, Lob, PathPoint, Point, Raider, RuleId, Shot, Spot, Stats, Up } from "./types";
import { ABILITIES, tickAbilities } from "./abilities";
import { nibble, rollCart, sendCart } from "./cart";
import { baleNear, hayShare, inDark, liftOf, mudShare, DARK } from "./ground";
import { friendStats, makeFriends, shareLunch } from "./friends";
import { FLOCK, PEPPER_FUSE, PLAIN, SCRATCHES, SCRATCH_EVERY, SELL_BACK, SHELLY_DIG, canUpgrade, statsOf } from "./flock";
import { frostShare, isBuried, isSliding, warmNear } from "./frost";
import { SWIFT, halved, isFull, isRule, medalsFor } from "./honours";
import { birdCost, costAgain, deepMud, doorShare, has, hayOf, honeyFlies, isMarketRound, litShare, mendMarket, openMarket, perkPay, perkStats, stepCost } from "./market";
import { eggsOut, flee, grab, heading, litterOf, progress, pushedBack, recover, reekOn } from "./mischief";
import { BRAVE, earlyCorn, isAbout, latestRound, shareLeft, whyNotEarly } from "./overlap";
import { LADEN, carried, everyBird, putBack, snatch } from "./raccoon";
import { BUCKET_HP, RAIDERS } from "./raiders";
import { inRiver, isAfloat, isUp, rainsIn, wadeShare, wetShare } from "./river";
import { canSee, inTree, isClear, stopAt } from "./trees";
import { sitDown, tickKings } from "./ratking";
import { HZ, queueFor, roundPay, toughness } from "./rounds";
import { feetOf, gripsOn, isOutOfBounds, runGoose, runOwl } from "./sorties";
import { moonPace, setPieceOf } from "./setpieces";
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
/** How far a raider can be pushed back in all before each push does less than the last. */
export const HEELS = 500;
/** How far a stone skips to its next raider. */
const SKIP_REACH = 115;
/** Ticks a boot is in the air, and for a boot that bounces, on each bounce, and how far that can take it. */
const LOB_TIME = Math.round(0.6 * HZ);
const BOUNCE_TIME = Math.round(0.4 * HZ);
const BOUNCE_REACH = 170;
/** How far bees go to find somebody else, and for how long the honey holds them. */
const SWARM_REACH = 140;
const SWARM_FOR = 5;
/** Seconds that a burning quill keeps burning. */
const BURN_FOR = 3;
/** What a spooked raider's damage is multiplied by. */
const SPOOKED = 1.5;

/** Filled in by `pointAt`, and read straight away. */
const at: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };

/** `seed` is what makes one game's market days different from the next one's. */
export function newGame(map: number, rules: readonly RuleId[] = [], seed: number = 1): Game {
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
    fallen: [],
    shots: [],
    queue: [],
    nextId: 1,
    seed,
    seenOff: 0,
    sent: 0,
    cart: null,
    rules: [...rules],
    eggsLost: 0,
    goldie: false,
    peak: 0,
    hurried: 0,
    watched: true,
    medals: [],
    perks: [],
    owed: 0,
    offer: [],
    had: [],
    braziers: [],
    events: [],
  };
}

const fill = <T,>(blank: Partial<T>, had: T): T => ({ ...blank, ...had });

/** A bird that was written down. One under a raccoon's arm is as much a bird as the rest. */
const wake = (b: Bird): Bird => fill<Bird>({ lane: 0, rest: 0, power: 0, mark: 0, streak: 0, used: 0, friend: 0, encore: 0, out: null }, b);

/** A game that was written down, perhaps by an older version, with whatever has been added to games since filled in. */
export function revive(kept: Game): Game {
  const g: Game = { ...newGame(kept.map), ...kept, events: [] };
  // Nobody was keeping count for the medals in an old game, so it cannot say it never lost an egg.
  g.watched = kept.watched === true;
  g.rules = (kept.rules ?? []).filter(isRule);
  const round = g.round + 1;
  g.queue = (kept.queue ?? []).map((c) => fill<Coming>({ round, lane: 0 }, c));
  g.raiders = kept.raiders.map((r) => fill<Raider>({ round, lane: 0, loot: 0, shoved: 0, spookUntil: 0, swarm: 0, burnUntil: 0, burn: 0, bird: null, risen: false }, r));
  for (const r of g.raiders) if (r.bird) r.bird = wake(r.bird);
  g.towers = kept.towers.map(wake);
  g.shots = (kept.shots ?? []).map((shot) => ({ ...shot, s: fill<Stats>(PLAIN, shot.s) }));
  mendMarket(g);
  restat(g);
  openMarket(g);
  g.events = [];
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
    if (!onPond(-16)) {
      if (!isAfloat(g.map, x, y)) return { ...spot, why: `${def.name} only goes on water` };
      if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    }
  } else {
    if (near.gap < PATH_HALF + 13) return { ...spot, why: "Not on the path" };
    if (inTree(g.map, x, y)) return { ...spot, why: "Not in a tree" };
    if (onPond(9) || inRiver(g.map, x, y)) return { ...spot, why: "Only Puddles goes on water" };
  }
  const nest = carried(g).find((b) => Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2);
  if (nest) return { ...spot, why: `That is ${FLOCK[nest.kind].name}'s place` };
  if (g.towers.some((b) => FLOCK[b.kind].ground !== "path" && Math.hypot(b.x - x, b.y - y) < BIRD_ROOM * 2))
    return { ...spot, why: "Somebody is there already" };
  if (warmNear(g, x, y)) return { ...spot, why: "Too near the brazier" };
  return { ...spot, ok: true };
}

/**
 * Works out every bird's numbers again: her own upgrades, the bale she is on, what her friend and the perks do for her, and the
 * trick she is doing, then the best rally, beacon and so on she stands in, then the dark. Lanterns are done first time round,
 * so it does not matter who was put down when.
 */
export function restat(g: Game) {
  makeFriends(g);
  // How far each of them reaches by herself, which is how far she can help.
  const reach = g.towers.map((b) => {
    b.s = statsOf(b.kind, b.up);
    b.s.range *= hayShare(g.map, b, hayOf(g));
    friendStats(g, b);
    perkStats(g, b);
    const { range } = b.s;
    if (b.power > 0) ABILITIES[b.kind]?.during?.(b.s);
    return range;
  });
  for (const b of g.towers) {
    let rally = 0;
    let beacon = 0;
    let feed = 0;
    for (const [i, other] of g.towers.entries()) {
      if (other === b || (!other.s.rally && !other.s.beacon && !other.s.feed && !other.s.brisk) || Math.hypot(other.x - b.x, other.y - b.y) > reach[i]) continue;
      rally = Math.max(rally, other.s.rally);
      beacon = Math.max(beacon, other.s.beacon);
      feed = Math.max(feed, other.s.feed);
      b.s.haste = Math.max(b.s.haste, other.s.brisk);
    }
    if (feed) b.s.dmg *= 1 + feed;
    if (rally) {
      b.s.rate *= 1 + rally;
      if (b.s.every) b.s.every /= 1 + rally;
    }
    if (beacon && b.kind !== "dot") b.s.range *= 1 + beacon;
    if (inDark(g, b)) b.s.range *= 1 - DARK;
  }
}

/** What a bird would be able to do if she were put down at a place, with the ground and her neighbours counted in, and whether it is dark there. */
export function statsAt(g: Game, kind: FlockId, { x, y }: Point, up: Up = [0, 0]): { s: Stats; dark: boolean } {
  const her = { id: 0, kind, x, y, up } as unknown as Bird;
  const then: Game = { ...g, towers: [...g.towers.map((b) => ({ ...b })), her], events: [] };
  restat(then);
  return { s: her.s, dark: inDark(then, her) };
}

/** Puts a bird down, if she can go there and there is corn for her. */
export function place(g: Game, kind: FlockId, x: number, y: number): Bird | null {
  const def = FLOCK[kind];
  const cost = birdCost(g, kind);
  if (g.phase === "lost" || g.corn < cost) return null;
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
    spent: cost,
    stunUntil: 0,
    left: def.once && has(g, "twice") ? 1 : 0,
    rest: 0,
    power: 0,
    mark: 0,
    streak: 0,
    used: 0,
    friend: 0,
    encore: 0,
    out: null,
    s: stats,
    tally: 0,
  };
  // Put down in the middle of a round, she still gets half of it.
  if (kind === "goldie" && g.phase === "wave") {
    bird.left = 2;
    bird.cd = SCRATCH_EVERY * HZ;
  }
  g.corn -= cost;
  if (!g.had.includes(kind)) g.had.push(kind);
  g.towers.push(bird);
  g.peak = Math.max(g.peak, everyBird(g).length);
  if (kind === "goldie") g.goldie = true;
  restat(g);
  return bird;
}

/** What a bird sells for. A hurt one is worth less, and none of them more than another like her would cost in this game. */
export function sellPrice(b: Bird, g?: Game): number {
  if (FLOCK[b.kind].once) return 0;
  const health = b.s.hp ? Math.max(0, Math.min(1, b.hp / b.s.hp)) : 1;
  return Math.floor((g ? Math.min(b.spent * SELL_BACK, costAgain(g, b)) : b.spent * SELL_BACK) * health);
}

export function sell(g: Game, id: number): boolean {
  const b = g.towers.find((t) => t.id === id);
  if (!b || FLOCK[b.kind].once || g.rules.includes("keeps")) return false;
  g.corn += sellPrice(b, g);
  g.towers = g.towers.filter((t) => t !== b);
  restat(g);
  return true;
}

/** Buys the next step on one of a bird's two paths. */
export function upgrade(g: Game, id: number, path: number): boolean {
  const b = g.towers.find((t) => t.id === id);
  const paths = b && FLOCK[b.kind].paths;
  if (!b || !paths || !canUpgrade(b.up, path)) return false;
  const cost = stepCost(g, b.kind, path, b.up[path]);
  if (g.corn < cost) return false;
  g.corn -= cost;
  b.spent += cost;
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
  const dry = !isUp(g);
  g.phase = "wave";
  g.sent = round;
  const fresh = queueFor(g.map, round, g.tick);
  g.queue = quiet ? fresh : [...g.queue, ...fresh].sort((a, b) => a.at - b.at);
  // One under a raccoon's arm misses nothing by it, if she is got back.
  for (const b of everyBird(g)) {
    // Nor does he get another life.
    if (quiet || b.kind !== "tom") b.used = 0;
    if (b.kind === "goldie") {
      // Four scratches for each round, however close together they come: what she has not got to yet is not lost.
      if (quiet || b.left <= 0) b.cd = 2 * HZ;
      b.left = (quiet ? 0 : b.left) + SCRATCHES;
      if (b.s.early && g.towers.includes(b)) {
        g.corn += b.s.early;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: b.s.early });
      }
    }
    // Tom only gets his breath back in the quiet, or calling a round would be a way to heal him in the thick of it.
    if (b.s.mend && quiet) b.hp = b.s.hp;
  }
  const piece = setPieceOf(g.map, round);
  if (piece === "cart") sendCart(g, round);
  // How far everybody sees may have changed with the weather.
  else if (piece) restat(g);
  g.events.push({ t: "round", n: round, boss: fresh.some((r) => RAIDERS[r.kind].boss), ...(early === undefined ? {} : { early }) });
  if (dry && rainsIn(g.map, round)) g.events.push({ t: "rain" });
}

/**
 * Eggs that are gone for good, or would be if no Goldie had some of her own to put in their place. Every egg lost has to
 * come through here, as a medal hangs on it. With `carried`, they had left the henhouse already, in the paws of somebody
 * who has now got away with them. Returns how many were really lost.
 */
export function loseEggs(g: Game, eggs: number, carried = false): number {
  let gone = carried ? eggs : Math.min(g.eggs, eggs);
  for (const b of g.towers) {
    const given = Math.min(gone, b.s.guard - b.used);
    if (b.kind !== "goldie" || given <= 0) continue;
    b.used += given;
    gone -= given;
    if (carried) g.eggs = Math.min(MAX_EGGS, g.eggs + given);
    g.events.push({ t: "spared", x: b.x, y: b.y, n: given });
  }
  if (!carried) g.eggs -= gone;
  g.eggsLost += gone;
  return gone;
}

/** Carries on past the last round. */
export function playOn(g: Game) {
  if (g.phase === "won") {
    g.onward = true;
    g.phase = "build";
    openMarket(g);
  }
}

/** In a lantern's light, or frightened up by a crow. */
const isShown = (g: Game, r: Raider): boolean => r.lit || r.shownUntil > g.tick;
/** Underground, where nothing can aim at it. */
export const isUnder = (g: Game, r: Raider): boolean => !!RAIDERS[r.kind].digs && !isShown(g, r);
export const isFlying = (g: Game, r: Raider): boolean => !!RAIDERS[r.kind].flies && r.shownUntil <= g.tick;
/** How high up to aim. */
const middleOf = (g: Game, r: Raider): number => RAIDERS[r.kind].girth * 0.6 + (isFlying(g, r) ? 30 : 0);

export function spawn(g: Game, { kind, round, lane }: Omit<Coming, "at">, d: number = 0) {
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
    spookUntil: 0,
    swarm: 0,
    burnUntil: 0,
    burn: 0,
    lit: false,
    flash: 0,
    bite: -1,
    wait: kind === "reynard" ? 5 * HZ : 3 * HZ,
    windup: 0,
    dash: 0,
    stride: (g.nextId * 1.7) % 6,
    v: 0,
    loot: 0,
    shoved: 0,
    bird: null,
    risen: false,
  };
  const start: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };
  pointAt(pathOf(g.map, lane), d, start);
  r.x = start.x;
  r.y = start.y;
  g.raiders.push(r);
  return r;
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

export function hurt(g: Game, r: Raider, dmg: number, how: Blow = {}) {
  if (r.hp <= 0 || dmg <= 0) return;
  if (r.spookUntil > g.tick) dmg *= SPOOKED;
  dmg *= litShare(g, r);
  if (r.bucket > 0 && !how.through) {
    r.bucket = Math.max(0, r.bucket - dmg * (how.bucket ?? 1));
    r.flash = 3;
    g.events.push({ t: "clang", x: r.x, y: r.y - 26 });
    return;
  }
  r.hp -= dmg;
  r.flash = 5;
  if (r.hp <= 0) {
    // Double, while a Goldie has the harvest in. Nobody is paid for twice.
    const corn = r.risen ? 0 : halved(g, RAIDERS[r.kind].corn * (g.towers.some((b) => b.kind === "goldie" && b.power > 0) ? 2 : 1) * doorShare(g, r));
    g.corn += corn;
    if (!r.risen) g.seenOff++;
    const by = how.from ? everyBird(g).find((b) => b.id === how.from) : undefined;
    if (by) by.tally++;
    recover(g, r, MAX_EGGS);
    sitDown(g, r);
    g.events.push({ t: "off", x: r.x, y: r.y, kind: r.kind, corn });
    if (r.swarm && r.slowUntil > g.tick) swarmOn(g, r);
  }
}

/** The bees on a raider that has gone move to the nearest one that has none. */
function swarmOn(g: Game, from: Raider) {
  let next: Raider | null = null;
  let best = SWARM_REACH;
  for (const r of g.raiders) {
    if (r.hp <= 0 || overHoney(g, r) || isUnder(g, r) || (r.swarm && r.slowUntil > g.tick)) continue;
    const dist = Math.hypot(r.x - from.x, r.y - from.y);
    if (dist < best) {
      best = dist;
      next = r;
    }
  }
  if (next) stick(g, next, { slow: from.slow, slowFor: SWARM_FOR, sting: from.sting, swarm: 1 });
}

/** How much of a push or a crow a raider still minds. Past a certain point it digs its heels in, or a yard full of Rustys could keep it there for ever. */
const heels = (r: Raider): number => Math.min(1, HEELS / Math.max(1, r.shoved));

/** Pushes a raider back the way it came. A boss hardly notices, and one who is running not at all. */
export function shove(g: Game, r: Raider, by: number) {
  if (r.dash > 0) return;
  by *= (RAIDERS[r.kind].boss ? 0.25 : 1) * heels(r);
  r.d = pushedBack(g, r, by);
  r.shoved += by;
}

/** Keeps a raider in view, or on the ground, for so many seconds. */
export function show(g: Game, r: Raider, secs: number) {
  r.shownUntil = Math.max(r.shownUntil, g.tick + Math.round(secs * HZ));
}

/** Rusty lets everything within `range` have it. Returns whether anything was there to hear him. */
export function crow(g: Game, b: Bird, range: number, knock: number): boolean {
  const near = g.raiders.filter((r) => r.hp > 0 && Math.hypot(r.x - b.x, r.y - b.y) <= range);
  for (const r of near) {
    shove(g, r, knock);
    stun(g, r, b.s.stun * heels(r));
    show(g, r, b.s.ground);
    if (b.s.dmg) hurt(g, r, b.s.dmg, { through: true, from: b.id });
    if (b.s.spook) r.spookUntil = g.tick + Math.round(b.s.spook * HZ);
  }
  return near.length > 0;
}

export function stun(g: Game, r: Raider, secs: number) {
  if (secs <= 0) return;
  const share = RAIDERS[r.kind].boss ? 0.4 : 1;
  r.stunUntil = Math.max(r.stunUntil, g.tick + Math.round(secs * share * HZ));
}

/** Whether honey cannot get at a raider, for its being up in the air. */
const overHoney = (g: Game, r: Raider): boolean => isFlying(g, r) && !honeyFlies(g);

/** Honey on its feet. A boss is slowed half as much, and not at all while he is running. */
export function stick(g: Game, r: Raider, s: Pick<Stats, "slow" | "slowFor" | "sting" | "swarm">) {
  if (r.dash > 0 || overHoney(g, r)) return;
  r.slow = Math.max(r.slowUntil > g.tick ? r.slow : 0, RAIDERS[r.kind].boss ? s.slow * 0.5 : s.slow);
  r.slowUntil = g.tick + Math.round(s.slowFor * HZ);
  r.sting = Math.max(r.sting, s.sting);
  r.swarm = Math.max(r.swarm, s.swarm);
}

/** Honey landing on a raider, which stops it dead if there was none on it and Clover knows how. */
function honey(g: Game, r: Raider, s: Stats) {
  if (s.stun && r.slowUntil <= g.tick && r.dash <= 0 && !overHoney(g, r)) stun(g, r, s.stun);
  stick(g, r, s);
}

/** Hurts everything near a place. */
function blast(g: Game, x: number, y: number, radius: number, dmg: number, how: Blow & { air: boolean; under: boolean; stun?: number; ground?: number; honey?: Stats }) {
  for (const r of g.raiders) {
    if (r.hp <= 0 || (!how.air && isFlying(g, r)) || (!how.under && isUnder(g, r)) || Math.hypot(r.x - x, r.y - y) > radius + RAIDERS[r.kind].girth * 0.5)
      continue;
    hurt(g, r, dmg, { bucket: how.bucket, from: how.from });
    if (how.stun) stun(g, r, how.stun);
    if (how.honey?.slow) honey(g, r, how.honey);
    if (how.ground && RAIDERS[r.kind].flies) show(g, r, how.ground);
  }
}

function moveRaiders(g: Game) {
  const toms = g.towers.filter((b) => b.kind === "tom");
  const pace = g.rules.includes("swift") ? SWIFT : 1;
  const up = isUp(g);
  const grips = gripsOn(g);
  const thieves = rollCart(g, (r) => !isFlying(g, r) && !isUnder(g, r));
  const crawl = g.cart?.v ?? 0;
  for (const r of g.raiders) {
    if (r.hp <= 0) continue;
    const def = RAIDERS[r.kind];
    const path = pathOf(g.map, r.lane);
    const way = heading(r);
    if (r.flash > 0) r.flash--;
    if (r.sting > 0 && r.slowUntil > g.tick && (g.tick + r.id) % HZ === 0) hurt(g, r, r.sting, { through: true });
    if (r.burnUntil > g.tick && (g.tick + r.id) % HZ === 0) hurt(g, r, r.burn, { through: true });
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
            const feet = feetOf(b);
            if (Math.hypot(feet.x - r.x, feet.y - r.y) > SWAT_REACH) continue;
            b.stunUntil = g.tick + SWAT_STUN;
            if (b.kind === "tom" && b.power <= 0) b.hp -= def.bite;
          }
          g.events.push({ t: "swat", x: r.x, y: r.y, r: SWAT_REACH });
        }
      } else if (--r.wait <= 0) {
        if (g.towers.some((b) => Math.hypot(feetOf(b).x - r.x, feetOf(b).y - r.y) <= SWAT_REACH)) {
          r.windup = WINDUP;
          r.wait = SWAT_EVERY;
        } else r.wait = 20;
      }
    }
    // How far it gets this tick.
    const onFoot = r.dash <= 0 && !isFlying(g, r) && !isUnder(g, r);
    let v = (def.speed / HZ) * pace * moonPace(g.map, r);
    if (r.dash > 0) v *= 4;
    else if (r.slowUntil > g.tick && !(onFoot && isSliding(g, r))) v *= 1 - r.slow;
    if (def.flies && r.shownUntil > g.tick) v *= 0.6;
    // Mud, ice and flood water are only for those on foot, and do no more to a run than honey does.
    if (onFoot) v *= deepMud(g, r, mudShare(g.map, r)) * frostShare(g, r) * (up ? wadeShare(g.map, r) : 1);
    if (r.bird) v *= LADEN;
    // With a goose on its leg it goes nowhere, or not as fast.
    if (r.dash <= 0) v *= 1 - (grips.get(r.id) ?? 0);
    if (dizzy || r.windup > 0) v = 0;
    // A Tom just ahead stops it, unless it is going underneath him and he has not dug in.
    let inWay: Bird | null = null;
    const under = isUnder(g, r);
    for (const b of toms) {
      const gap = (b.d - r.d) * way;
      if (b.hp > 0 && (!under || b.power > 0) && b.lane === r.lane && gap >= -6 && gap <= 16 + def.girth * 0.4) inWay = b;
    }
    if (inWay) {
      v = 0;
      if (under) show(g, r, 1);
      if (!dizzy && r.windup === 0) {
        r.bite = r.bite < 0 ? 0 : r.bite + 1;
        if (r.bite >= BITE_EVERY) {
          r.bite = 0;
          if (inWay.power > 0) g.events.push({ t: "clang", x: inWay.x, y: inWay.y - 30 });
          else {
            inWay.hp -= def.bite;
            inWay.act = 0;
            g.events.push({ t: "bite", x: inWay.x, y: inWay.y - 30 });
          }
          if (inWay.s.thorns) hurt(g, r, inWay.s.thorns, { through: true, from: inWay.id });
          if (inWay.s.knock) shove(g, r, inWay.s.knock);
        }
      }
    } else if (g.cart && v > 0 && thieves.includes(r)) {
      v = Math.min(v, crawl);
      nibble(g, r);
    } else r.bite = -1;
    r.v = v * way;
    r.d += r.v;
    r.stride += v * 0.3;
    pointAt(path, r.d, at);
    r.x = at.x;
    r.y = at.y;
    if (Math.abs(at.dx) > 0.35) r.face = at.dx * way > 0 ? 1 : -1;
    if (snatch(g, r)) restat(g);
    else if (way < 0) {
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

/** Whether a raider is one this bird could do anything to, never mind whether there is a tree in the way. */
export function canHit(g: Game, b: Bird, r: Raider): boolean {
  if (r.hp <= 0 || isUnder(g, r) || (!!FLOCK[b.kind].goes && isOutOfBounds(r))) return false;
  if (b.kind === "clover") return !overHoney(g, r);
  return !(((b.kind === "duke" && !b.s.high) || b.kind === "goose") && isFlying(g, r));
}

export const canAim = (g: Game, b: Bird, r: Raider): boolean => canHit(g, b, r) && (isFlying(g, r) || canSee(g.map, b, r));

/** The raider a bird would throw at now, leaving out any in `not`. */
export function pickTarget(g: Game, b: Bird, not: Raider[] = []): Raider | null {
  let best: Raider | null = null;
  let top = -1 / 0;
  const range = b.s.range;
  for (const r of g.raiders) {
    const dx = r.x - b.x;
    const dy = r.y - b.y;
    if (dx > range || dx < -range || dy > range || dy < -range || !canAim(g, b, r) || not.includes(r)) continue;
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

/** Which way to throw to hit a raider by the time the shot gets there. */
function aimFrom(g: Game, from: Point, r: Raider, v: number): number {
  const path = pathOf(g.map, r.lane);
  let tx = r.x;
  let ty = r.y - middleOf(g, r);
  // Aim at where it will be by then. Twice round is near enough.
  for (let i = 0; i < 2; i++) {
    const time = Math.hypot(tx - from.x, ty - from.y) / v;
    pointAt(path, r.d + r.v * time, at);
    tx = at.x;
    ty = at.y - middleOf(g, r);
  }
  return Math.atan2(ty - from.y, tx - from.x);
}

/** Throws at a raider: with her own numbers, or with others for a trick. */
export function throwAt(g: Game, b: Bird, r: Raider, s: Stats = b.s) {
  const def = FLOCK[b.kind];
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
      skips: s.skips,
      lob: { sx: from.x, sy: from.y, tx: at.x, ty: at.y, t: 0, T: LOB_TIME },
      s,
    });
    return;
  }
  const v = s.speed / HZ;
  const aims = [aimFrom(g, from, r, v)];
  // The same along the ground, where the trees are. A throw at what flies goes over them.
  const track = (target: Raider) => (isFlying(g, target) ? null : Math.atan2(at.y - b.y, at.x - b.x));
  const tracks = [track(r)];
  if (s.apart) {
    const picked = [r];
    for (let next = pickTarget(g, b, picked); next && picked.length < s.shots; next = pickTarget(g, b, picked)) {
      picked.push(next);
      aims.push(aimFrom(g, from, next, v));
      tracks.push(track(next));
    }
  }
  let { dmg } = s;
  if (s.focus) {
    b.streak = b.mark === r.id ? Math.min(s.focus, b.streak + 1) : 0;
    b.mark = r.id;
    dmg += b.streak;
  }
  const life = Math.ceil((s.range * 1.3 + 40) / v);
  for (let i = 0; i < s.shots; i++) {
    // Side by side, or one to each of those picked, and round again close beside if there are not enough of them.
    const a = s.apart ? aims[i % aims.length] + Math.floor(i / aims.length) * 0.07 : aims[0] + (i - (s.shots - 1) / 2) * s.spread;
    const low = tracks[i % aims.length];
    g.shots.push({
      id: g.nextId++,
      kind: def.shot!,
      from: b.id,
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      stop: low === null ? undefined : stopAt(g.map, b, low + a - aims[i % aims.length], v, life),
      dmg,
      pierce: s.pierce,
      hit: [],
      skips: s.skips,
      lob: null,
      s,
    });
  }
}

/** What becomes of a chick who has gone off: that is the end of her, unless there is a second helping. */
function goesAgain(b: Bird): boolean {
  if (b.left > 0) {
    b.left--;
    b.age = 0;
    return true;
  }
  b.hp = -1;
  return false;
}

function runBirds(g: Game) {
  let gone = false;
  const up = isUp(g);
  for (const b of g.towers) {
    b.age++;
    b.act++;
    const s = b.s;
    if (b.kind === "tom") {
      if (b.hp <= 0 && b.used < s.lives) {
        // Not this time.
        b.used++;
        b.hp = s.hp;
        g.events.push({ t: "up", x: b.x, y: b.y });
      } else if (b.hp <= 0) {
        g.events.push({ t: "gone", x: b.x, y: b.y, kind: "tom" });
        gone = true;
      }
      continue;
    }
    // How much of a tick it is to her, with a skunk about or the river up.
    const pace = (1 - reekOn(g, b)) * (up ? wetShare(g.map, b) : 1);
    // Dizzy or not, she comes down where she went up.
    if (b.kind === "owl") runOwl(g, b, pace);
    if (b.stunUntil > g.tick) continue;
    switch (b.kind) {
      case "shelly":
        if (b.age < SHELLY_DIG * HZ || isBuried(g, b)) break;
        if (g.raiders.some((r) => r.hp > 0 && !isFlying(g, r) && r.lane === b.lane && Math.abs(r.d - b.d) < 15)) {
          blast(g, b.x, b.y, s.splash, s.dmg, { air: false, under: true, from: b.id, honey: s });
          g.events.push({ t: "boom", x: b.x, y: b.y, r: s.splash, big: false });
          gone = !goesAgain(b) || gone;
        }
        break;
      case "pepper":
        if (b.age < PEPPER_FUSE * HZ) break;
        blast(g, b.x, b.y, s.splash, s.dmg, { air: true, under: true, bucket: 3, from: b.id, honey: s });
        g.events.push({ t: "boom", x: b.x, y: b.y - 10, r: s.splash, big: true });
        gone = !goesAgain(b) || gone;
        break;
      case "goldie":
        if (g.phase !== "wave" || b.left <= 0 || (b.cd -= pace) > 0) break;
        b.left--;
        b.cd = SCRATCH_EVERY * HZ;
        b.act = 0;
        g.corn += s.corn;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: s.corn });
        shareLunch(g, b);
        break;
      case "rusty": {
        if ((b.cd -= pace) > 0) break;
        b.cd = 0;
        if (!crow(g, b, s.range, s.knock)) break;
        b.cd = Math.round(s.every * HZ);
        b.act = 0;
        g.events.push({ t: "crow", x: b.x, y: b.y - 40, r: s.range });
        break;
      }
      case "goose":
        runGoose(g, b, pace);
        break;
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
        if (other.hp > 0 && !isUnder(g, other) && Math.hypot(other.x - r.x, other.y - r.y) <= s.splash) honey(g, other, s);
      }
    else honey(g, r, s);
    return false;
  }
  const def = RAIDERS[r.kind];
  hurt(g, r, shot.dmg * (def.flies ? s.flyer : 1) * (r.hp >= r.max ? s.fresh : 1), { bucket: s.bucket, through: shot.kind === "quill", from: shot.from });
  stun(g, r, s.stun);
  if (s.burn) {
    r.burn = Math.max(r.burnUntil > g.tick ? r.burn : 0, s.burn);
    r.burnUntil = g.tick + BURN_FOR * HZ;
  }
  if (s.ground && def.flies) show(g, r, s.ground);
  if (s.knock) shove(g, r, s.knock);
  // An egg or a clod that bursts does the same to whoever is standing by.
  if (s.splash)
    for (const other of g.raiders) {
      if (other === r || other.hp <= 0 || isUnder(g, other) || Math.hypot(other.x - r.x, other.y - r.y) > s.splash) continue;
      const flies = RAIDERS[other.kind].flies;
      hurt(g, other, shot.dmg * (flies ? s.flyer : 1), { bucket: s.bucket, from: shot.from });
      if (s.ground && flies) show(g, other, s.ground);
    }
  if (shot.skips > 0) {
    let next: Raider | null = null;
    let best = SKIP_REACH;
    for (const other of g.raiders) {
      if (other.hp <= 0 || isUnder(g, other) || shot.hit.includes(other.id)) continue;
      const dist = Math.hypot(other.x - r.x, other.y - r.y);
      // It does not skip through a tree, but it goes over one to or from what flies.
      if (dist < best && (isFlying(g, r) || isFlying(g, other) || isClear(g.map, r, other))) {
        best = dist;
        next = other;
      }
    }
    if (next) {
      shot.skips--;
      shot.dmg += s.gather;
      const v = Math.hypot(shot.vx, shot.vy);
      const a = Math.atan2(next.y - middleOf(g, next) - shot.y, next.x - shot.x);
      shot.vx = Math.cos(a) * v;
      shot.vy = Math.sin(a) * v;
      shot.life = Math.ceil(SKIP_REACH / v) + 8;
      shot.stop = isFlying(g, r) || isFlying(g, next) ? undefined : stopAt(g.map, r, Math.atan2(next.y - r.y, next.x - r.x), v, shot.life);
      return true;
    }
  }
  return --shot.pierce > 0;
}

/** Sends a boot that has landed on to the nearest raider it has not just landed on, or failing that one that it has. */
function bounce(g: Game, shot: Shot, { tx, ty }: Lob): boolean {
  if (shot.skips <= 0) return false;
  let next: Raider | null = null;
  let best = BOUNCE_REACH * 2;
  for (const r of g.raiders) {
    if (r.hp <= 0 || isUnder(g, r) || (!shot.s.high && isFlying(g, r))) continue;
    const dist = Math.hypot(r.x - tx, r.y - ty);
    if (dist > BOUNCE_REACH) continue;
    const far = dist > shot.s.splash ? dist : dist + BOUNCE_REACH;
    if (far < best) {
      best = far;
      next = r;
    }
  }
  if (!next) return false;
  shot.skips--;
  pointAt(pathOf(g.map, next.lane), next.d + next.v * BOUNCE_TIME, at);
  shot.lob = { sx: tx, sy: ty - 12, tx: at.x, ty: at.y, t: 0, T: BOUNCE_TIME };
  return true;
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
          if (dx > reach || dx < -reach || r.hp <= 0 || isUnder(g, r) || shot.hit.includes(r.id) || (shot.kind === "honey" && overHoney(g, r))) continue;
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
  if (g.phase === "wave") tickAbilities(g);
  // Lanterns first, so that everybody sees the same moles this tick.
  for (const r of g.raiders) r.lit = false;
  for (const b of g.towers) {
    if (b.kind !== "dot" || b.stunUntil > g.tick) continue;
    for (const r of g.raiders) {
      // A flare reaches everywhere, and dazzles what flies.
      if (b.power > 0 && RAIDERS[r.kind].flies) r.shownUntil = Math.max(r.shownUntil, g.tick + 1);
      if (b.power > 0 || Math.hypot(r.x - b.x, r.y - b.y) <= b.s.range) r.lit = true;
    }
  }
  tickKings(g);
  moveRaiders(g);
  runBirds(g);
  moveShots(g);
  if (g.raiders.some((r) => r.hp <= 0)) {
    const done = g.raiders.filter((r) => r.hp <= 0);
    g.raiders = g.raiders.filter((r) => r.hp > 0);
    for (const r of done) bringLitter(g, r);
    if (done.filter((r) => putBack(g, r)).length) restat(g);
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
  const from = g.round;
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
    perkPay(g);
    if (isMarketRound(g.round)) g.owed++;
    g.events.push({ t: "held", n: g.round, bonus });
  }
  if (clear) {
    g.shots.length = 0;
    g.fallen.length = 0;
    if (g.round === ROUNDS && !g.onward) {
      g.phase = "won";
      g.medals = medalsFor(g);
      g.events.push({ t: "won" });
    } else {
      g.phase = "build";
      openMarket(g);
    }
  }
  // The fog lifts with the round it came with.
  for (let round = from + 1; round <= g.round; round++)
    if (setPieceOf(g.map, round)) {
      restat(g);
      break;
    }
}
