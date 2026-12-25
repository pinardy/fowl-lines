import type { Bird, Cart, Game, Path, Raider } from "./types";
import { FLOCK } from "./flock";
import { ownRound } from "./legs";
import { latestRound, roundsOut } from "./overlap";
import { RAIDERS } from "./raiders";
import { kindsIn } from "./rounds";
import { isShowGround } from "./rush";
import { STEP, YARDS, layPath, nearestOn, pathsOf } from "./yards";

// A river, and the rain that brings it up. Which rounds it rains in never changes, so everybody can see it coming, and
// nothing about it is written down: the water is up for as long as a round it rains in is out. The only other thing to
// bring it up is a beaver (beaver.ts), who is not to be relied on.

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

/** Whether it rains in a round. Not in a boss rush, where the river is for the bosses to see to. */
export const rainsIn = (map: number, round: number): boolean => !!YARDS[map].river && !isShowGround(map) && round > 0 && round % RAIN_EVERY === 0;

/** Whether it is raining: any round out will do it. */
export function isRaining(g: Game): boolean {
  if (!YARDS[g.map].river || g.phase !== "wave") return false;
  const [first, last] = roundsOut(g);
  for (let round = first; round <= last; round++) if (rainsIn(g.map, ownRound(g, round))) return true;
  return false;
}

/** Whether the river is up, for the rain or for a dam. */
export const isUp = (g: Game): boolean => isRaining(g) || (!!YARDS[g.map].river && g.phase === "wave" && g.dam > g.tick);

/** Whether it will come up with the next round to be sent. */
export const rainsNext = (g: Game): boolean => rainsIn(g.map, ownRound(g, latestRound(g) + 1));

/** Whether there is a beaver in the next round to be sent, which is as good as rain. */
export const damNext = (g: Game): boolean => !!YARDS[g.map].river && kindsIn(g.map, ownRound(g, latestRound(g) + 1)).includes("beaver");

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

/** Whether a raider is where the flood would reach it. `march.ts` leaves out whoever is in the air, underground or running. */
export const isWading = (map: number, r: Pick<Raider, "lane" | "d">): boolean => !!YARDS[map].river && fordsOf(map)[r.lane][Math.max(0, Math.round(r.d / STEP))] === 1;

/** The share of its speed a raider keeps in the water it is in. */
export const wadeShare = (map: number, r: Pick<Raider, "kind" | "lane" | "d">): number => (isWading(map, r) && !RAIDERS[r.kind].swims ? 1 - (RAIDERS[r.kind].boss ? BOSS_WADE : WADE) : 1);

/** The same for the corn cart, which wades like anybody else and never sticks. */
export const cartShare = (g: Game, cart: Pick<Cart, "lane" | "d">): number => (isUp(g) && isWading(g.map, cart) ? 1 - WADE : 1);

/** Whether a bird is on the part of the bank that floods. Those on the path are used to worse, and Puddles is in the river already. */
export const onBank = (map: number, b: Pick<Bird, "kind" | "x" | "y">): boolean => !!YARDS[map].river && FLOCK[b.kind].ground === "grass" && inFlood(map, b.x, b.y);

/** How fast a bird goes with the river up: slower if she is standing in it, and faster if she is Puddles. */
export function wetShare(map: number, b: Pick<Bird, "kind" | "x" | "y">): number {
  if (FLOCK[b.kind].ground === "water") return isAfloat(map, b.x, b.y) ? 1 + PADDLE : 1;
  return onBank(map, b) ? 1 - SOAKED : 1;
}

/** Birds who will be standing in the water if they are still there in the next round. */
export const atRisk = (g: Game): Bird[] => (rainsNext(g) || damNext(g) ? g.towers.filter((b) => onBank(g.map, b)) : []);
