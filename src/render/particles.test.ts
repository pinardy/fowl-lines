import { expect, it } from "vitest";
import { Particles } from "./particles";

it("plays sparks out to the end, and then says there is nothing left to move", () => {
  const p = new Particles();
  expect(p.step()).toBe(false);
  p.dust(100, 100, "#fff", 5);
  let ticks = 0;
  while (p.step() && ticks < 1000) ticks++;
  expect(ticks).toBeGreaterThan(10);
  expect(ticks).toBeLessThan(60);
  expect(p.step()).toBe(false);
});
