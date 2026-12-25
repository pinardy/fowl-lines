import { describe, expect, it } from "vitest";
import { spotFor } from "../game/birds";
import { put, rich } from "../game/testing";
import { waysIn } from "../game/fork";
import { PATH_HALF, YARDS, pathsOf, pointAt } from "../game/yards";
import { doorLift } from "../render/barn";
import { dareSeat } from "./dareSeat";

const [WIDE, TALL, LOWEST] = [390, 88, 622];

describe("where a dare goes", () => {
  it("is right by the Send button, if nobody is there", () => {
    expect(dareSeat({ ...rich(0), towers: [] }, WIDE, TALL, LOWEST)).toBe(LOWEST);
  });

  it("never covers a board that says who is behind a gap, though the tag is on the same hedge", () => {
    for (const map of YARDS.keys()) {
      if (waysIn(map) < 2) continue;
      const tall = 110;
      const top = dareSeat({ ...rich(map), towers: [] }, 84, tall, 710 - tall)!;
      expect(top).not.toBeNull();
      pathsOf(map).forEach((path, lane) => {
        const y = pointAt(path, 0).y - doorLift(map, lane);
        expect(top >= y + PATH_HALF || top + tall <= y - PATH_HALF, YARDS[map].name).toBe(true);
      });
    }
  });

  it("has no seat if there is somebody everywhere", () => {
    const g = rich(0);
    for (let y = 330; y <= 704; y += 44) if (spotFor(g, "henrietta", 910, y).ok) put(g, "henrietta", 910, y);
    expect(dareSeat(g, WIDE, TALL, LOWEST)).toBeNull();
  });

  it("goes up the hedge until it is not over anybody", () => {
    for (const map of YARDS.keys()) {
      const g = rich(map);
      // One wherever there is room along the bottom.
      for (let x = 660; x <= 948; x += 48) for (const y of [600, 680]) if (spotFor(g, "henrietta", x, y).ok) put(g, "henrietta", x, y);
      const top = dareSeat(g, WIDE, TALL, LOWEST);
      if (top === null || !g.towers.length) continue;
      expect(top).toBeLessThan(LOWEST);
      for (const b of g.towers) if (b.x > 1036 - WIDE) expect(b.y - 40 > top + TALL || b.y < top).toBe(true);
    }
  });
});
