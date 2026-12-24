import { describe, expect, it } from "vitest";
import { APART, alarmFor } from "./alarm";

const at = { x: 0, y: 0 };
const got = (eggs: number) => ({ t: "in", kind: "fox", eggs }) as const;
const grab = { t: "grab", ...at, eggs: 1 } as const;

describe("the alarm for an egg", () => {
  it("is for eggs lost or taken, and not for one that Goldie gave", () => {
    expect(alarmFor(got(2), 0, null)).toBe("lost");
    expect(alarmFor({ t: "fled", ...at, eggs: 1 }, 0, null)).toBe("lost");
    expect(alarmFor(grab, 0, null)).toBe("taken");
    expect(alarmFor(got(0), 0, null)).toBeNull();
    expect(alarmFor({ t: "fled", ...at, eggs: 0 }, 0, null)).toBeNull();
    expect(alarmFor({ t: "spared", ...at, n: 1 }, 0, null)).toBeNull();
  });

  it("goes off no more than twice a second, however many get in", () => {
    let last: { what: "taken" | "lost"; at: number } | null = null;
    let times = 0;
    for (let now = 0; now < 10_000; now += 50) {
      const what = alarmFor(got(1), now, last);
      if (!what) continue;
      last = { what, at: now };
      times++;
    }
    expect(times).toBeGreaterThan(10);
    expect(times).toBeLessThanOrEqual(20);
  });

  it("lets a loss break in on a theft, but not the other way about", () => {
    expect(alarmFor(got(1), 100, { what: "taken", at: 0 })).toBe("lost");
    expect(alarmFor(grab, 100, { what: "lost", at: 0 })).toBeNull();
    expect(alarmFor(grab, APART, { what: "lost", at: 0 })).toBe("taken");
  });
});
