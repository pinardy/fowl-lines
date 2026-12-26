import type { Bird, FlockId, Game, Point, Raider } from "./types";
import { FLOCK } from "./flock";
import { isOn } from "./overlap";
import { RAIDERS } from "./raiders";
import { isStormy } from "./storm";
import { BIRD_ROOM, YARDS } from "./yards";

// What the ground does for whoever is on it: the dark, the hay bales and the mud.

/** The share of her range a bird loses in the dark, and the share she gains on a bale. */
export const DARK = 0.15;
export const HAY = 0.2;
/** The share of its speed a raider loses in mud, and a boss. */
export const MUD = 0.3;
export const BOSS_MUD = 0.15;
/** Half a bale's width, how far it comes down in front of its middle and goes up behind, and how high up a bird on it stands. */
export const BALE = { half: 25, front: 14, back: 22, lift: 13 };

/** The birds who do not need to see: Dot has the lantern, Rusty crows at everybody alike, and Olive is an owl. */
const NEEDS_NO_LIGHT: readonly FlockId[] = ["dot", "rusty", "owl"];

/** How far a Dot's light goes for whoever has to see by it, which is everywhere while her flare is up, and nowhere while a moth has it out. */
export const lightOf = (dot: Bird): number => (dot.power > 0 ? 2000 : dot.dimUntil ? 0 : dot.s.range);

/** Whether it is hard to see in this yard just now: for fog, with the lanterns out, in a storm, or for the dark if there is no full moon. */
export const isDim = (g: Game): boolean => isStormy(g) || isOn(g, "fog") || isOn(g, "lamps") || (YARDS[g.map].time === "night" && !isOn(g, "moon"));

/** Whether a bird is losing range to the dark, or to fog, which is the same to her. A stunned Dot drops nothing: her lantern stays lit. */
export function inDark(g: Game, b: Bird): boolean {
  if (!b.s.range || NEEDS_NO_LIGHT.includes(b.kind) || !isDim(g)) return false;
  return !g.towers.some((dot) => dot.kind === "dot" && Math.hypot(dot.x - b.x, dot.y - b.y) <= lightOf(dot));
}

/** The bale a bird put down here would get up on. It is as wide as the room she needs, so nobody can stand in the way of one. */
export const baleNear = (map: number, x: number, y: number): Point | undefined =>
  YARDS[map].bales.find((bale) => Math.hypot(bale.x - x, bale.y - y) < BIRD_ROOM * 2);

/** Whether a bird is up on a bale. One from an old save, who was there before the bale was, is on it if she is near its middle. */
export const onBale = (map: number, b: Pick<Bird, "kind" | "x" | "y">): boolean =>
  FLOCK[b.kind].ground === "grass" && YARDS[map].bales.some((bale) => Math.hypot(bale.x - b.x, bale.y - b.y) < BIRD_ROOM);

/** A bird's range is multiplied by this for where she stands, before the dark and her neighbours. */
export const hayShare = (map: number, b: Pick<Bird, "kind" | "x" | "y">, hay: number = HAY): number => (onBale(map, b) ? 1 + hay : 1);
/** How far above the ground she is. */
export const liftOf = (map: number, b: Pick<Bird, "kind" | "x" | "y">): number => (onBale(map, b) ? BALE.lift : 0);

/**
 * The share of its speed a raider keeps for the mud it is in. This multiplies whatever honey has left it, so the two
 * together are slower than either, and never a standstill. `march.ts` leaves out whoever is in the air, underground or running.
 */
export function mudShare(map: number, r: Pick<Raider, "kind" | "lane" | "d">): number {
  if (!YARDS[map].mud.some((m) => m.lane === r.lane && r.d >= m.from && r.d <= m.to)) return 1;
  return 1 - (RAIDERS[r.kind].boss ? BOSS_MUD : MUD);
}
