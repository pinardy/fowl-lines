import type { Raider } from "./types";
import { waysIn } from "./fork";
import { waysOpen } from "./sea";
import { ROUNDS, YARDS, isField } from "./yards";

// Rounds that change the rules while they are out: fog, a full moon, a storm, and a cart of corn or a lost chick to see home. Which rounds they
// are is fixed for each yard, so there is nothing here to save. Whether one is on now is `isOn` in overlap.ts, and the
// cart itself is in cart.ts.

export type SetPieceId = "fog" | "moon" | "cart" | "lamps" | "storm" | "chick";

/** What each is called beside the next round, and what the banner says as it begins. */
export const SET_PIECES: Record<SetPieceId, { name: string; text: string }> = {
  fog: { name: "Fog", text: "Fog: chickens see less far" },
  moon: { name: "Full moon", text: "Full moon: a wolf pack" },
  cart: { name: "Corn cart", text: "Keep raiders off the corn cart" },
  lamps: { name: "Lights out", text: "Lights out: chickens see less far" },
  storm: { name: "Storm", text: "Dark storm: lightning strikes the scarecrow" },
  chick: { name: "Lost chick", text: "See the lost chick home" },
};

/** When they come in each yard. Never before round 6, nor with a boss, nor in the round a new raider is met. */
const WHEN: readonly Readonly<Record<number, SetPieceId>>[] = [
  { 11: "chick", 17: "cart", 23: "moon", 27: "storm" },
  { 13: "fog", 17: "cart", 22: "moon", 27: "storm" },
  // It is dark there already, so no fog.
  { 13: "cart", 17: "moon", 21: "chick", 27: "storm" },
  { 13: "cart", 18: "moon", 23: "chick", 27: "cart" },
  { 8: "cart", 14: "storm", 19: "chick", 24: "moon", 28: "cart" },
  { 9: "fog", 12: "cart", 18: "moon", 23: "storm", 27: "chick" },
  { 11: "moon", 19: "cart", 22: "fog", 27: "chick" },
  // No weather indoors, but the lanterns can go out.
  { 11: "lamps", 17: "cart", 22: "lamps", 27: "chick" },
  // Which way the cart goes is up to the gate as well.
  { 8: "cart", 16: "chick", 19: "fog", 23: "moon", 27: "storm" },
  { 11: "cart", 19: "storm", 23: "moon", 27: "chick" },
  // Fog does not lie where there is always a wind.
  { 12: "cart", 17: "moon", 21: "storm", 27: "chick" },
  // The cart waits for the train like anybody with any sense.
  { 9: "cart", 14: "fog", 18: "moon", 22: "chick", 27: "storm" },
  { 8: "chick", 11: "fog", 17: "cart", 22: "moon", 27: "storm" },
];

/** And in the open field. */
const IN_THE_OPEN: (typeof WHEN)[number] = { 8: "cart", 12: "storm", 16: "chick" };

/** What is different about a round of a yard, if anything is. After the last round written down they go on in the same order. */
export function setPieceOf(map: number, round: number): SetPieceId | null {
  const when = isField(map) ? IN_THE_OPEN : WHEN[map];
  if (!when) return null;
  if (round <= ROUNDS) return when[round] ?? null;
  const past = round - ROUNDS;
  // Reynard has every other round out there, and Bruin every fifth.
  if (past % 4 !== 3 || past % 5 === 0) return null;
  const all = Object.values(when);
  return all[((past - 3) / 4) % all.length];
}

/** How much faster a wolf goes by the light of a full moon, if there is one in the yard's `own` round that it came with. */
const HOWLING = 1.15;
export const moonPace = (map: number, r: Pick<Raider, "kind" | "round">, own: number = r.round): number => (r.kind === "wolf" && setPieceOf(map, own) === "moon" ? HOWLING : 1);

/** Seconds the cart, or the chick, has to itself before the round comes after it. */
export const HEAD_START = 7;
/** Which path the cart takes, and the chick: in a yard with two, the one the quick ones have. */
export const cartLane = (map: number, round: number): number => {
  const ways = waysOpen(map, round, waysIn(map));
  return YARDS[map].loft === undefined ? ways[((round >> 1) + 1) % ways.length] : 0;
};
