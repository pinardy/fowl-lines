import type { Point } from "./types";
import { YARDS } from "./yards";

// The windmill: how much of a yard it takes up. Nobody can stand under the sails. How it looks is in render/mill.ts.

/** From the foot of it: how high up the sails turn, how far they reach, half as wide as it is at the bottom, and how far it comes forward. */
export const MILL = { hub: 122, sails: 98, half: 54, front: 40 };

/** Whether somebody at a place would be in the mill, or under its sails. */
export function underSails(map: number, { x, y }: Point): boolean {
  const { mill } = YARDS[map];
  if (!mill) return false;
  const [dx, dy] = [x - mill.x, y - mill.y];
  return Math.hypot(dx, dy + MILL.hub) < MILL.sails + 6 || (Math.abs(dx) < MILL.half + 18 && dy > -MILL.hub && dy < MILL.front);
}
