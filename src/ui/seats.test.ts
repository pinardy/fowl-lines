import { describe, expect, it } from "vitest";
import { ABILITIES } from "../game/abilities";
import { BIRD_ROOM, BOUNDS, HEIGHT, PATH_HALF, WIDTH, YARDS, pathsOf } from "../game/yards";
import { FLOCK_ORDER } from "../game/flock";
import { goldNest } from "../render/golden";
import { seatOf } from "./seats";

/** The top of the henhouse door over the middle of the path, as `henhouse` in render/scenery.ts draws it. */
const DOOR = 68;

describe("the trick buttons", () => {
  const kinds = FLOCK_ORDER.filter((kind) => ABILITIES[kind]);
  const seatsIn = (map: number) => kinds.map((kind) => seatOf(kind, map));

  it("are big enough to tap, on the yard, and clear of each other", () => {
    for (const seats of YARDS.map((_, map) => seatsIn(map))) seats.forEach((a, i) => {
      expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(60);
      expect(a.left).toBeGreaterThanOrEqual(0);
      expect(a.left + a.width).toBeLessThanOrEqual(WIDTH);
      expect(a.top + a.height).toBeLessThanOrEqual(HEIGHT);
      for (const b of seats.slice(i + 1)) expect(a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top).toBe(true);
    });
  });

  it("have nowhere a bird can stand behind them, nor the door of any yard", () => {
    YARDS.forEach((_, map) => {
      for (const { left, top, width, height } of seatsIn(map)) {
        expect(left >= BOUNDS.x1 || left + width <= BOUNDS.x0 - BIRD_ROOM).toBe(true);
        if (left > WIDTH / 2) continue;
        for (const { ys, n } of pathsOf(map)) expect(top + height < ys[n - 1] - DOOR || top > ys[n - 1] + PATH_HALF).toBe(true);
      }
    });
  });
});

it("leaves the golden egg to be seen", () => {
  YARDS.forEach((_, map) => {
    const { x, y } = goldNest(map);
    for (const kind of FLOCK_ORDER.filter((it) => ABILITIES[it])) {
      const { left, top, width, height } = seatOf(kind, map);
      expect(x < left || x > left + width || y < top || y - 26 > top + height).toBe(true);
    }
  });
});
