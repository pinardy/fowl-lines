import { describe, expect, it } from "vitest";
import type { Breeze, FlockId, Game, Raider } from "./types";
import { useAbility } from "./tricks";
import { pickTarget } from "./aim";
import { spotFor } from "./birds";
import { sendEarly, sendRound } from "./engine";
import { newGame } from "./fresh";
import { FLOCK } from "./flock";
import { SPREADS } from "./gale";
import { LEG, legRounds, ownRound } from "./legs";
import { underSails } from "./mill";
import { whyNotEarly } from "./overlap";
import { RAIDERS } from "./raiders";
import { LONG, newSeason } from "./season";
import { isOnWing } from "./state";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";
import { GUST, LEAN, WAYS, driftOf, gustOn, ringAt, windBehind, windIn, windOf } from "./wind";
import { BOUNDS, ROUNDS, YARDS, pathOf, pointAt } from "./yards";

const HILL = YARDS.findIndex((y) => y.name === "Windmill Hill");
const { winds, mill } = YARDS[HILL];
const ALL: readonly Breeze[] = ["left", "right", "up", "down"];
/** The first round with this wind. */
const roundWith = (wind: Breeze) => winds!.indexOf(wind) + 1;
/** The hill, with a round out in which it blows this way and nobody comes. */
const blowing = (wind: Breeze, change: Partial<Game> = {}) => round(rich(HILL, { round: roundWith(wind) - 1, ...change }));

/** Holds a raider still at a place in the yard, wherever the path is. */
function hold(g: Game, x: number, y: number): Raider {
  const r = bring(g, "fox", 300, { hp: 1e6 });
  Object.assign(r, { x, y });
  return r;
}

describe("which way the wind blows", () => {
  it("has one for every round, never the same twice running", () => {
    expect(winds).toHaveLength(ROUNDS);
    winds!.forEach((wind, i) => expect(wind).not.toBe(winds![(i + 1) % ROUNDS]));
    for (const wind of ALL) expect(winds!.filter((w) => w === wind).length).toBeGreaterThanOrEqual(6);
  });

  it("turns every round of a leg of the season too, and blows every way at some time in it", () => {
    for (let long = 5; long <= LONG; long++)
      for (let leg = 0; leg < long; leg++) {
        const all = legRounds({ route: Array(long).fill(HILL), leg }).map((n) => windIn(HILL, n));
        expect(new Set(all).size, `${leg} of ${long}`).toBe(4);
        for (let i = 1; i < LEG; i++) expect(all[i], `${leg} of ${long}, round ${i}`).not.toBe(all[i - 1]);
      }
  });

  it("asks for the yard's own round in a season", () => {
    const g = { ...newSeason(), map: HILL, season: { route: Array(9).fill(HILL), leg: 4 }, round: 3 };
    expect(ownRound(g, 4)).not.toBe(4);
    expect(windOf(g)).toBe(windIn(HILL, ownRound(g, 4)));
  });

  it("has turned already before a round is sent, and does not turn when it is", () => {
    const g = rich(HILL, { round: 6 });
    expect(windOf(g)).toBe(winds![6]);
    sendRound(g);
    expect(windOf(g)).toBe(winds![6]);
    until(g, () => g.raiders.length > 0);
    g.queue = [];
    g.raiders = [];
    until(g, () => g.phase === "build");
    expect(windOf(g)).toBe(winds![7]);
  });

  it("is that of the last round sent, for everybody, when one is sent on top of another", () => {
    const g = rich(HILL, { round: 4 });
    sendRound(g);
    until(g, () => !whyNotEarly(g));
    expect(windOf(g)).toBe(winds![4]);
    expect(sendEarly(g)).toBe(true);
    expect(g.sent).toBe(6);
    expect(windOf(g)).toBe(winds![5]);
  });

  it("stays as it was once the eggs are gone", () => {
    const g = blowing("left");
    g.phase = "lost";
    expect(windOf(g)).toBe("left");
  });

  it("is only there where a yard says so, and never where there are trees to throw over", () => {
    expect(windOf(rich(0))).toBeNull();
    for (const yard of YARDS) if (yard.winds) expect(yard.trees ?? []).toEqual([]);
  });
});

describe("what the wind does to a ring", () => {
  const THROWS = (Object.keys(FLOCK) as FlockId[]).filter((k) => FLOCK[k].shot);

  it("pushes it downwind for those who throw, and leaves the rest alone", () => {
    for (const wind of ALL) {
      const g = blowing(wind);
      for (const kind of Object.keys(FLOCK) as FlockId[]) {
        const b = { kind, x: 500, y: 400 };
        const { x, y } = ringAt(g, b, 100);
        const drift = THROWS.includes(kind) ? 100 * LEAN : 0;
        expect(x).toBeCloseTo(500 + WAYS[wind].x * drift);
        expect(y).toBeCloseTo(400 + WAYS[wind].y * drift);
      }
    }
    expect(THROWS).not.toContain("rusty");
    expect(THROWS).not.toContain("goose");
  });

  it("is no different where there is no wind, or for somebody who reaches the whole yard", () => {
    const b = { kind: "henrietta" as const, x: 500, y: 400 };
    expect(ringAt(rich(0), b, 100)).toBe(b);
    expect(ringAt(blowing("up"), b, 2000)).toBe(b);
  });

  it("is what she aims by: just inside it she throws, and just outside she does not", () => {
    for (const wind of ALL) {
      const g = blowing(wind);
      const b = put(g, "henrietta", 420, 330);
      const mid = ringAt(g, b, b.s.range);
      const r = hold(g, mid.x, mid.y);
      for (let turn = 0; turn < 12; turn++) {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        for (const [part, sees] of [[0.99, true], [1.01, false]] as const) {
          Object.assign(r, { x: mid.x + c * b.s.range * part, y: mid.y + s * b.s.range * part });
          expect(!!pickTarget(g, b), `${wind}, ${turn}, ${part}`).toBe(sees);
        }
      }
    }
  });

  it("lets a throw get as far as the ring does", () => {
    for (const wind of ALL)
      for (const kind of ["henrietta", "ziggy"] as const) {
        const g = blowing(wind);
        const b = put(g, kind, 420, 330);
        const reach = b.s.range + driftOf(g, b, b.s.range);
        // Somebody who stays put, and her as far upwind of them as she can be.
        const r = bring(g, "fox", 1250, { hp: 1e6 });
        r.stunUntil = 1e9;
        b.x = r.x - WAYS[wind].x * reach * 0.97;
        b.y = r.y - WAYS[wind].y * reach * 0.97;
        run(g, 400);
        expect(r.hp, `${kind}, ${wind}`).toBeLessThan(r.max);
      }
  });

  it("goes for tricks as well, and says where the middle of one was", () => {
    const g = blowing("right");
    const b = put(g, "clover", 420, 330, [2, 0]);
    hold(g, 470, 330);
    g.events = [];
    expect(useAbility(g, b.id)).toBe(true);
    const e = g.events.find((one) => one.t === "trick")!;
    expect(e).toMatchObject({ mid: ringAt(g, b, (e as { r: number }).r) });
  });
});

describe("raiders and the wind", () => {
  const at = (g: Game, r: Raider, wind: Breeze, want: number) => {
    const path = pathOf(g.map, r.lane);
    for (let d = 60; d < path.length - 60; d += 10) {
      const { dx, dy } = pointAt(path, d);
      if (dx * WAYS[wind].x + dy * WAYS[wind].y === want) return d;
    }
    throw new Error("nowhere");
  };
  const pace = (g: Game, r: Raider, d: number) => {
    r.d = d;
    run(g, 30);
    return r.d - d;
  };

  it("carries whoever is on the wing, and nobody on foot", () => {
    const g = blowing("left");
    const calm = rich(0);
    round(calm);
    const still = bring(calm, "hawk", 200, { hp: 1e6 });
    const hawk = bring(g, "hawk", 200, { hp: 1e6 });
    const usual = pace(calm, still, 200);
    expect(pace(g, hawk, at(g, hawk, "left", 1)) / usual).toBeCloseTo(1 + GUST, 1);
    expect(gustOn(g, { ...hawk, d: at(g, hawk, "left", 0) })).toBeCloseTo(1);
    const fox = bring(g, "fox", 200, { hp: 1e6 });
    expect(pace(g, fox, at(g, fox, "left", 1))).toBeCloseTo(pace(calm, bring(calm, "fox", 200, { hp: 1e6 }), 200), 1);
  });

  it("has Gale spread her wings where it is behind her, fly, and walk again round the corner", () => {
    const g = blowing("left");
    const r = bring(g, "gale", 200, { hp: 1e6 });
    r.d = at(g, r, "left", 1);
    run(g, 5);
    expect(isOnWing(g, r)).toBe(false);
    expect(r.windup).toBeGreaterThan(0);
    const events = run(g, SPREADS + 5);
    expect(events.some((e) => e.t === "flit")).toBe(true);
    expect(isOnWing(g, r)).toBe(true);
    const { d } = r;
    run(g, 30);
    const flown = r.d - d;
    until(g, () => !r.soars);
    expect(windBehind(g, r)).toBeLessThan(0.75);
    r.d = at(g, r, "left", 0);
    const from = r.d;
    run(g, 30);
    expect(flown).toBeGreaterThan((r.d - from) * 2.5);
  });

  it("never lets her up where the wind is not behind her, and has her struggle into it", () => {
    const g = blowing("right");
    const r = bring(g, "gale", 200, { hp: 1e6 });
    const [side, into] = [at(g, r, "right", 0), at(g, r, "right", -1)];
    const along = pace(g, r, side);
    expect(pace(g, r, into)).toBeLessThan(along * 0.8);
    expect(r.soars).toBe(false);
  });

  it("has a crow bring her down, for anybody to get at, and then she has to begin again", () => {
    const g = blowing("left");
    const r = bring(g, "gale", 200, { hp: 1e6 });
    r.d = at(g, r, "left", 1);
    until(g, () => r.soars);
    r.shownUntil = g.tick + 60;
    run(g, 2);
    expect(isOnWing(g, r)).toBe(false);
    run(g, 40);
    expect(r.soars).toBe(false);
    r.d = at(g, r, "left", 1);
    until(g, () => r.soars);
  });

  it("comes last, and is about as much of a handful as Bruin", () => {
    const g = rich(HILL, { round: ROUNDS - 1 });
    sendRound(g);
    expect(g.queue.filter((c) => RAIDERS[c.kind].boss).map((c) => c.kind)).toContain("gale");
    const { hp, corn, boss } = RAIDERS.gale;
    expect(boss).toBe(true);
    expect(corn).toBe(RAIDERS.bruin.corn);
    expect(hp / RAIDERS.bruin.hp).toBeGreaterThan(0.8);
    expect(hp / RAIDERS.bruin.hp).toBeLessThan(1.1);
  });

  it("goes on just the same after being saved, in the air or not", () => {
    const g = blowing("left");
    put(g, "henrietta", 420, 330);
    const r = bring(g, "gale", 200);
    r.d = at(g, r, "left", 1);
    run(g, SPREADS + 20);
    g.events = [];
    const back = saved(g);
    run(g, 300);
    run(back, 300);
    expect(copy(back)).toEqual(copy(g));
  });

  it("loads a game from before there was any wind", () => {
    const g = blowing("left");
    bring(g, "wolf", 200);
    const old = copy(g) as unknown as { raiders: Partial<Raider>[] };
    for (const r of old.raiders) delete r.soars;
    const back = saved(old as unknown as Game);
    expect(back.raiders[0].soars).toBe(false);
    run(back, 60);
  });
});

describe("the mill", () => {
  it("has nobody standing under its sails, and leaves room for them everywhere else", () => {
    const g = rich(HILL);
    expect(spotFor(g, "henrietta", mill!.x, mill!.y - 40)).toMatchObject({ ok: false, why: "Under the sails" });
    let free = 0;
    for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 20) for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 20) if (spotFor(g, "henrietta", x, y).ok) free++;
    expect(free).toBeGreaterThan(400);
  });

  it("is clear of the path, the bales, the ponds and the scarecrow", () => {
    const path = pathOf(HILL, 0);
    for (let d = 0; d < path.length; d += 5) expect(underSails(HILL, pointAt(path, d))).toBe(false);
    const { bales, ponds } = YARDS[HILL];
    for (const spot of [...bales, ...ponds, newGame(HILL).scarecrow!]) expect(underSails(HILL, spot)).toBe(false);
  });
});
