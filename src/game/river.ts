import type { Bird, Cart, Game, Path, Raider, Spot } from "./types";
import { spotFor, restat } from "./engine";
import { FLOCK } from "./flock";
import { latestRound, roundsOut } from "./overlap";
import { RAIDERS } from "./raiders";
import { STEP, YARDS, faceAt, layPath, nearestOn, pathsOf } from "./yards";

// A river, and the rain that brings it up. Which rounds it rains in never changes, so everybody can see it coming, and
// nothing about it is written down: the water is up for as long as a round it rains in is out.

/** It rains in every fourth round. */
export const RAIN_EVERY = 4;
/** The share of its speed a raider loses wading through the flood, and a boss. */
export const WADE = 0.5;
export const BOSS_WADE = 0.25;
/** The share of her speed a bird loses standing in it, and the share Puddles gains by it. */
export const SOAKED = 0.65;
export const PADDLE = 0.35;
/** How near the middle of the river, as a share of half its width, Puddles has to be. */
const AFLOAT = 0.75;

/** Whether it rains in a round. */
export const rainsIn = (map: number, round: number): boolean => !!YARDS[map].river && round > 0 && round % RAIN_EVERY === 0;

/** Whether the river is up: any round out will do it. */
export function isUp(g: Game): boolean {
  if (!YARDS[g.map].river || g.phase !== "wave") return false;
  const [first, last] = roundsOut(g);
  for (let round = first; round <= last; round++) if (rainsIn(g.map, round)) return true;
  return false;
}

/** Whether it will come up with the next round to be sent. */
export const rainsNext = (g: Game): boolean => rainsIn(g.map, latestRound(g) + 1);

const courses = new Map<number, Path>();
/** The middle of a yard's river, from the hills down. */
export function riverOf(map: number): Path | null {
  const { river } = YARDS[map];
  if (!river) return null;
  let course = courses.get(map);
  if (!course) courses.set(map, (course = layPath(river.line)));
  return course;
}

/** How far a place is from the middle of the river. */
function fromRiver(map: number, x: number, y: number): number {
  const course = riverOf(map);
  return course ? nearestOn(course, x, y).gap : Infinity;
}

/** Whether a place is under water when the river is up. */
export const inFlood = (map: number, x: number, y: number): boolean => fromRiver(map, x, y) < (YARDS[map].river?.flood ?? 0);
/** Whether a bird would be standing in the river as it is every day, and whether far enough out for Puddles. */
export const inRiver = (map: number, x: number, y: number): boolean => fromRiver(map, x, y) < (YARDS[map].river?.half ?? 0) + 9;
export const isAfloat = (map: number, x: number, y: number): boolean => fromRiver(map, x, y) <= (YARDS[map].river?.half ?? 0) * AFLOAT;

const fords = new Map<number, Uint8Array[]>();
/** Which steps of each path are under water when the river is up. */
export function fordsOf(map: number): Uint8Array[] {
  let all = fords.get(map);
  if (!all) fords.set(map, (all = pathsOf(map).map((path) => Uint8Array.from(path.xs, (x, i) => (inFlood(map, x, path.ys[i]) ? 1 : 0)))));
  return all;
}

/** Whether a raider is where the flood would reach it. The engine leaves out whoever is in the air, underground or running. */
export const isWading = (map: number, r: Pick<Raider, "lane" | "d">): boolean => !!YARDS[map].river && fordsOf(map)[r.lane][Math.max(0, Math.round(r.d / STEP))] === 1;

/** The share of its speed a raider keeps in the water it is in. */
export const wadeShare = (map: number, r: Pick<Raider, "kind" | "lane" | "d">): number => (isWading(map, r) ? 1 - (RAIDERS[r.kind].boss ? BOSS_WADE : WADE) : 1);

/** The same for the corn cart, which wades like anybody else and never sticks. */
export const cartShare = (g: Game, cart: Pick<Cart, "lane" | "d">): number => (isUp(g) && isWading(g.map, cart) ? 1 - WADE : 1);

/** Whether a bird is on the part of the bank that floods. Those on the path are used to worse, and Puddles is in the river already. */
export const onBank = (map: number, b: Pick<Bird, "kind" | "x" | "y">): boolean => !!YARDS[map].river && FLOCK[b.kind].ground === "grass" && inFlood(map, b.x, b.y);

/** How fast a bird goes with the river up: slower if she is standing in it, and faster if she is Puddles. */
export function wetShare(map: number, b: Pick<Bird, "kind" | "x" | "y">): number {
  if (FLOCK[b.kind].ground === "water") return isAfloat(map, b.x, b.y) ? 1 + PADDLE : 1;
  return onBank(map, b) ? 1 - SOAKED : 1;
}

/** Whether a bird can be picked up and put down somewhere dry: only from the bank, and only between rounds. */
export const canMove = (g: Game, b: Bird): boolean => g.phase === "build" && onBank(g.map, b);

/** Where a bird on the bank would go if she were put down here, and why not if she cannot. */
export function moveSpot(g: Game, b: Bird, x: number, y: number): Spot {
  // She is not in her own way, nor one too many of her kind.
  const spot = spotFor({ ...g, towers: g.towers.filter((t) => t !== b) }, b.kind, x, y);
  return spot.ok && inFlood(g.map, spot.x, spot.y) ? { ...spot, ok: false, why: "That floods too" } : spot;
}

/** Moves a bird off the bank, nest and all if she has one, with everything she has, for nothing. She is not sold, so "For keeps" has nothing against it. */
export function move(g: Game, id: number, x: number, y: number): boolean {
  const b = g.towers.find((t) => t.id === id);
  if (!b || !canMove(g, b)) return false;
  const spot = moveSpot(g, b, x, y);
  if (!spot.ok) return false;
  Object.assign(b, { x: spot.x, y: spot.y, lane: spot.lane, d: spot.d, face: faceAt(g.map, spot), out: null });
  restat(g);
  return true;
}

/** Birds who will be standing in the water if they are still there in the next round. */
export const atRisk = (g: Game): Bird[] => (rainsNext(g) ? g.towers.filter((b) => onBank(g.map, b)) : []);
