import type { Game, Point, Raider, Sheepdog, Way, Yard } from "./types";
import { shoo } from "./hay";
import { isHuddled, tipOver } from "./hedgehog";
import { LAMPS, besideCrossing, dueAt, fromLine, lineOf } from "./railway";
import { RAIDERS } from "./raiders";
import { inFlood, inRiver, isUp } from "./river";
import { HZ } from "./rounds";
import { isGrass, strawNear } from "./scarecrow";
import { inSea } from "./sea";
import { heading, onFoot } from "./state";
import { inPond } from "./strays";
import { dogRest } from "./trophies";
import { shutBehind } from "./wicket";
import { BIRD_ROOM, YARDS, nearestLane, pathOf, pointAt } from "./yards";

// Bramble the sheepdog, who is part of the yard, costs nothing, and lies by the henhouse until she is wanted. The player
// sends her to a place on the path in the middle of a round. She runs there, and everybody on foot who is near her turns
// round and goes back a little way. Then she trots home for a breather.
//
// Back is away from what they are after: a thief with an egg is herded home to the henhouse with it. She cannot do
// anything about whoever is in the air, up on a beam or under the ground. Somebody big only gives her a little room, and a
// boss does no more than slow down to look at her. Nobody can be herded for ever, any more than they can be crowed at.

/** The sorts of game she is in. In the rest she is as good as not there. */
const HERS: readonly Way[] = ["yard", "field", "rush", "team"];
export const dogOf = (g: Game): Sheepdog | null => (HERS.includes(g.way) ? g.dog : null);

/** How near her somebody has to be to be herded. */
export const HERDS = 95;
/** How far she sends somebody back, in all, and the ticks it takes. */
export const BACK = 130;
export const DRIVE = Math.round(1.5 * HZ);
/** The seconds she has to lie down for after that. */
export const BREATHER = 24;
/** The seconds she waits at a place for somebody to come, and how long she lies down for if nobody did. */
export const WAITS = 5;
const SHORT_BREATHER = 6;
/** The share of the way back that big ones go, and how big that is. */
export const HEAVY = 0.4;
const BIG = 20;
/** The share of his pace a boss keeps while he looks at her. */
const LOOKS = 0.5;
/** How far anybody can be herded before each time does less than the last. */
const TIRED_OF_IT = 260;

/** How far she goes in a second, on her way out and on her way home, and the share of that when she has to swim. */
const RUN = 470;
const TROT = 230;
const SWIM = 0.6;

/** How far from a raider a tap can be and still mean that one, and how far from the path it can be and mean the path. */
const MEANT = 62;
const OFF_PATH = 120;
/** How far in front of a raider she makes for, when she has been sent after it. */
const HEADS_OFF = 40;
/** Nobody can see her behind the hedge. */
const SEEN = 930;

/** Where she could lie, the best places first: beside the henhouse door, below the path or else above it. Each yard has them once, and an open field again for each lot of fences. */
const beds = new WeakMap<Yard, Point[]>();
const HIGHEST = 215;
const LOWEST = 640;
const BESIDE_WALL = [98, 132];
const ACROSS_FROM = [178, 220];
const ENOUGH = 60;
function bedsOf(map: number): Point[] {
  const yard = YARDS[map];
  let all = beds.get(yard);
  if (all) return all;
  all = [];
  const path = pathOf(map);
  const door = path.ys[path.n - 1];
  const look = (from: number, xs: readonly number[]) => {
    for (let far = from; far < 440 && all.length < ENOUGH; far += 9)
      for (const at of [door + far, door - far + 16]) for (const x of xs) if (at >= HIGHEST && at <= LOWEST && isGrass(map, { x, y: at })) all.push({ x, y: Math.round(at) });
  };
  look(62, BESIDE_WALL);
  // Where a path runs all the way down the wall, it is over on the other side of that.
  look(8, ACROSS_FROM);
  if (!all.length) all.push({ x: BESIDE_WALL[0], y: Math.round(door + 62) });
  beds.set(yard, all);
  return all;
}

/** How near her bed a bird can stand before it is no place to lie: far enough for a thumb to tell the two of them apart, or in a full yard only so that she is not lying on anybody. */
const ROOMS = [74, BIRD_ROOM * 2 + 4];

/** Where she lies: the best place with nobody in it. If a bird is put down on top of her she gets up and finds another, so she is never in the way. */
export function homeOf(g: Game): Point {
  const all = bedsOf(g.map);
  for (const room of ROOMS) {
    const isNear = (at: Point) => (o: Point) => Math.hypot(at.x - o.x, at.y - o.y) < room;
    const bed = all.find((at) => !g.towers.some(isNear(at)) && !g.braziers.some(isNear(at)) && !strawNear(g, at.x, at.y));
    if (bed) return bed;
  }
  return all[0];
}

export const newDog = (map: number): Sheepdog => ({ ...bedsOf(map)[0], doing: "home", t: 0, face: 1, rest: 0, lane: 0, d: 0, after: 0, trips: 0 });

/** Whether she can be sent somewhere just now. */
export const isReady = (g: Game): boolean => {
  const dog = dogOf(g);
  return !!dog && g.phase === "wave" && dog.rest <= 0 && dog.doing === "home";
};

/** Whether somebody could be herded, if she were there. A boss could be looked at, which will do. */
export const minds = (g: Game, r: Raider): boolean => r.hp > 0 && !r.leap && onFoot(g, r);

/** Where she would go for a tap: after the raider it is on, or to the nearest place on the path. */
export interface Errand extends Point {
  lane: number;
  d: number;
  after: number;
}

/** A place on a path where she can be seen, and is not lying on a railway line. */
function stand(g: Game, lane: number, d: number): Pick<Errand, "lane" | "d"> & Point {
  const path = pathOf(g.map, lane);
  d = Math.max(30, Math.min(path.length - 20, besideCrossing(g.map, lane, d)));
  while (d < path.length / 2 && pointAt(path, d).x > SEEN) d += 4;
  const { x, y } = pointAt(path, d);
  return { lane, d, x, y };
}

const inFrontOf = (g: Game, r: Raider): Errand => ({ ...stand(g, r.lane, r.d + heading(r) * HEADS_OFF), after: r.id });

/** Where a tap would send her, or null if it is nowhere near the path. */
export function errandAt(g: Game, { x, y }: Point): Errand | null {
  let best = MEANT;
  let meant: Raider | null = null;
  for (const r of g.raiders) {
    const gap = Math.hypot(r.x - x, r.y - 12 - y);
    if (gap > best || !minds(g, r)) continue;
    best = gap;
    meant = r;
  }
  if (meant) return inFrontOf(g, meant);
  const near = nearestLane(g.map, x, y);
  return near.gap > OFF_PATH ? null : { ...stand(g, near.lane, near.d), after: 0 };
}

/** Whoever on foot is nearest to getting away with something, for a player with no pointer to show her with. */
export function mostWanted(g: Game): Raider | undefined {
  const left = (r: Raider) => (heading(r) < 0 ? r.d : pathOf(g.map, r.lane).length - r.d);
  return g.raiders.filter((r) => minds(g, r)).sort((a, b) => left(a) - left(b))[0];
}

/** Sends her to a place, if she has her breath and it is near the path. */
export function sendDog(g: Game, at: Point): boolean {
  const dog = dogOf(g);
  const errand = isReady(g) && errandAt(g, at);
  if (!dog || !errand) return false;
  Object.assign(dog, { doing: "out", t: 0, lane: errand.lane, d: errand.d, after: errand.after, trips: dog.trips + 1 });
  return true;
}

/** Where she is making for. Whoever she was sent after goes on walking, so that moves. */
export function boundFor(g: Game, dog: Sheepdog): Point {
  const r = dog.after ? g.raiders.find((o) => o.id === dog.after) : undefined;
  if (r && minds(g, r)) {
    const { lane, d } = inFrontOf(g, r);
    Object.assign(dog, { lane, d });
  }
  return stand(g, dog.lane, dog.d);
}

/** Whether she has to swim just here. */
export const isSwimming = (g: Game, { x, y }: Point): boolean => inPond(g.map, { x, y }) || inSea(g.map, x, y) || (isUp(g) ? inFlood(g.map, x, y) : !!YARDS[g.map].river && inRiver(g.map, x, y) && nearestLane(g.map, x, y).gap > 30);

/** How far either side of a railway line she stops for a train. */
const KERB = 52;
/** Whether a train is on its way over the place she is about to step on, and there is time to stop. */
function mindsTrain(g: Game, from: Point, to: Point): boolean {
  const line = lineOf(g.map);
  if (!line) return false;
  const next = fromLine(line, to);
  if (Math.abs(next.off) >= KERB || Math.abs(fromLine(line, from).off) < KERB || next.s < 0) return false;
  return g.train > 0 && dueAt(g, next.s) < LAMPS / 4;
}

/** Takes her towards a place. Returns whether she is there. */
function run(g: Game, dog: Sheepdog, to: Point, pace: number): boolean {
  const left = Math.hypot(to.x - dog.x, to.y - dog.y);
  const far = Math.min(left, (pace / HZ) * (isSwimming(g, dog) ? SWIM : 1));
  if (left > 0) {
    const next = { x: dog.x + ((to.x - dog.x) / left) * far, y: dog.y + ((to.y - dog.y) / left) * far };
    // She sits at the crossing until it has gone by.
    if (mindsTrain(g, dog, next)) {
      dog.t = 0;
      return false;
    }
    if (Math.abs(to.x - dog.x) > 4) dog.face = to.x > dog.x ? 1 : -1;
    Object.assign(dog, next);
  }
  return left - far < 0.5;
}

const goHome = (dog: Sheepdog, rest: number) => Object.assign(dog, { doing: "back", t: 0, after: 0, rest: Math.round(rest * HZ) });

/** Everybody near her who has not been turned round yet is. Returns whether there was anybody. */
function herd(g: Game, dog: Sheepdog): boolean {
  let any = false;
  for (const r of g.raiders) {
    if (r.herd > 0 || !minds(g, r) || Math.hypot(r.x - dog.x, r.y - dog.y) > HERDS) continue;
    // One who has rolled up is rolled over with a paw.
    tipOver(g, r);
    r.herd = DRIVE;
    if (!any) dog.face = r.x >= dog.x ? 1 : -1;
    any = true;
  }
  return any;
}

/** Her turn. */
export function tickDog(g: Game) {
  const dog = dogOf(g);
  if (!dog) return;
  dog.t++;
  const quiet = g.phase !== "wave";
  // Between rounds there is all the time in the world.
  dog.rest = quiet ? 0 : Math.max(0, dog.rest - 1);
  if (dog.doing === "home") {
    const home = homeOf(g);
    if (Math.hypot(home.x - dog.x, home.y - dog.y) > 1) goHome(dog, 0);
  } else if (dog.doing === "back") {
    if (run(g, dog, homeOf(g), TROT)) Object.assign(dog, { doing: "home", t: 0, face: 1 });
  } else if (quiet) goHome(dog, 0);
  else if (dog.doing === "out") {
    if (run(g, dog, boundFor(g, dog), RUN)) Object.assign(dog, { doing: "wait", t: 0 });
  } else if (dog.doing === "wait") {
    if (herd(g, dog)) {
      Object.assign(dog, { doing: "herd", t: 0 });
      g.events.push({ t: "bark", x: dog.x, y: dog.y });
    } else if (dog.t >= WAITS * HZ) goHome(dog, SHORT_BREATHER);
  } else {
    herd(g, dog);
    if (dog.t >= DRIVE - 2) goHome(dog, BREATHER * dogRest(g));
  }
}

/** How far somebody who has just been herded gets this tick, going backwards. `v` is how far it would have got if it had been left alone. */
export function driven(g: Game, r: Raider, v: number): number {
  r.herd--;
  if (!onFoot(g, r) || r.stunUntil > g.tick || r.leap || isHuddled(g, r)) return v;
  const { boss, girth } = RAIDERS[r.kind];
  if (boss) return v * LOOKS;
  const far = (BACK / DRIVE) * (girth >= BIG ? HEAVY : 1) * Math.min(1, TIRED_OF_IT / Math.max(1, r.shoved));
  // There is no further to go than the hedge, or a gate that has been shut, or the henhouse for a thief.
  const room = heading(r) > 0 ? r.d - shutBehind(g, r) : pathOf(g.map, r.lane).length - r.d;
  const by = Math.min(far, Math.max(0, room));
  r.shoved += by;
  shoo(r);
  return -by;
}
