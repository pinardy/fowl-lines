import { describe, expect, it } from "vitest";
import type { Game, RaiderId } from "./types";
import { spotFor } from "./birds";
import { canHit, middleOf } from "./aim";
import { sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { isDim } from "./ground";
import { LIFT, heightOf } from "./loft";
import { isOn } from "./overlap";
import { plightOf } from "./plight";
import { RAIDERS, RAIDER_ORDER } from "./raiders";
import { revive } from "./revive";
import { HZ, queueFor } from "./rounds";
import { cartLane, setPieceOf } from "./setpieces";
import { CROUCH, springTo } from "./queenie";
import { isAloft, isFlying, onFoot, progress } from "./state";
import { ROUNDS, YARDS, footOf, pathOf, toHenhouse } from "./yards";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";

const BARN = YARDS.findIndex((yard) => yard.name === "The Barn");
const LOFT = YARDS[BARN].loft!;
const barn = (): Game => round(rich(BARN));
const CLIMBERS: RaiderId[] = ["weasel", "stoat", "raccoon", "ratking", "magpie", "hawk", "rook", "cuckoo"];

describe("the way along the beams", () => {
  it("is taken by whoever can climb or fly, and by nobody else", () => {
    for (let n = 1; n <= ROUNDS + 30; n++) for (const c of queueFor(BARN, n, 0)) expect(c.lane, `${c.kind} in round ${n}`).toBe(CLIMBERS.includes(c.kind) ? LOFT : 0);
    expect(RAIDER_ORDER.filter((kind) => RAIDERS[kind].climbs || RAIDERS[kind].flies).sort()).toEqual([...CLIMBERS].sort());
  });

  it("is the short way, and comes down to the same door", () => {
    expect(toHenhouse(BARN, LOFT, 0)).toBeLessThan(toHenhouse(BARN, 0, 0) * 0.6);
    const g = barn();
    const r = bring(g, "stoat", pathOf(BARN, LOFT).length - 60, { lane: LOFT });
    let last = progress(g, r);
    let high = heightOf(g, r);
    expect(high).toBeGreaterThan(0);
    // All the way in, with never a jump nor a step back, and down the ramp to the floor.
    while (r.loot === 0) {
      const { x, y } = r;
      step(g);
      if (r.loot > 0) break;
      expect(progress(g, r)).toBeGreaterThanOrEqual(last - 3);
      expect(Math.hypot(r.x - x, r.y - y)).toBeLessThan(8);
      expect(heightOf(g, r)).toBeLessThanOrEqual(high);
      last = progress(g, r);
      high = heightOf(g, r);
    }
    expect([r.lane, high]).toEqual([0, 0]);
  });

  it("is over the heads of half the flock, and of whatever is on the floor", () => {
    const g = barn();
    const tom = put(g, "tom", 880, 300);
    const birds = (["henrietta", "ziggy", "dot", "duke", "goose", "clover"] as const).map((kind, i) => put(g, kind, 730 + (i % 3) * 45, i < 3 ? 250 : 400));
    const r = bring(g, "stoat", 170, { lane: LOFT, hp: 1e5 });
    expect([isAloft(g, r), isFlying(g, r), onFoot(g, r)]).toEqual([true, true, false]);
    expect(birds.filter((b) => canHit(g, b, r)).map((b) => b.kind)).toEqual(["henrietta", "ziggy", "dot"]);
    expect(plightOf(g, r)).toContain("aloft");
    expect(middleOf(g, r)).toBeGreaterThan(LIFT);
    const { hp } = tom;
    const { d } = r;
    g.towers = [tom];
    run(g, HZ * 3);
    expect(tom.hp).toBe(hp);
    expect(r.d).toBeGreaterThan(d + 60);
  });

  it("has nobody put down on it: a wall or a mine goes to the floor", () => {
    const g = barn();
    expect(spotFor(g, "tom", 560, 370)).toMatchObject({ ok: false });
    expect(spotFor(g, "tom", 880, 300)).toMatchObject({ ok: true, lane: 0 });
    expect(spotFor(g, "henrietta", 776, 262).ok).toBe(true);
    expect(spotFor(g, "puddles", 776, 452).ok).toBe(true);
  });
});

describe("knocking somebody off", () => {
  /** Whoever is brought down is on the floor soon, seeing stars, and no nearer the henhouse. */
  function falls(g: Game, kind: RaiderId, d = 170) {
    const r = bring(g, kind, d, { lane: LOFT, hp: 1e5 });
    const far = toHenhouse(BARN, r.lane, r.d);
    until(g, () => r.lane === 0, HZ * 12);
    expect(toHenhouse(BARN, 0, r.d)).toBeGreaterThanOrEqual(far - 60);
    expect(r.leap).not.toBeNull();
    until(g, () => !r.leap, HZ);
    expect(r.stunUntil).toBeGreaterThan(g.tick);
    expect([heightOf(g, r), isAloft(g, r)]).toEqual([0, false]);
    return r;
  }

  it("is done by a clod and by a crow, but not by an egg", () => {
    const g = barn();
    put(g, "dot", 776, 250);
    falls(g, "stoat");
    const other = barn();
    put(other, "rusty", 776, 250);
    const r = falls(other, "raccoon");
    // And then on along the floor.
    const { d } = r;
    run(other, HZ * 3);
    expect(r.d).toBeGreaterThan(d);
    const third = barn();
    put(third, "henrietta", 776, 250);
    const s = bring(third, "stoat", 170, { lane: LOFT, hp: 1e5 });
    run(third, HZ * 3);
    expect([s.lane, s.hp < 1e5]).toEqual([LOFT, true]);
  });

  it("brings what flies down with it, until it can fly again", () => {
    const g = barn();
    put(g, "rusty", 776, 250);
    const r = falls(g, "hawk");
    expect(isFlying(g, r)).toBe(false);
  });

  it("can happen to anybody anywhere on the beams, and always leaves them on the path", () => {
    for (let d = 10; d < pathOf(BARN, LOFT).length - 5; d += 45) {
      const g = barn();
      const r = bring(g, "weasel", d, { lane: LOFT, hp: 1e5 });
      const far = toHenhouse(BARN, LOFT, r.d);
      r.stunUntil = g.tick + 60;
      step(g);
      expect(r.lane).toBe(0);
      expect(toHenhouse(BARN, 0, r.d)).toBeGreaterThanOrEqual(far - 5);
      until(g, () => !r.leap, HZ);
    }
  });

  it("is the same after a save, half way down", () => {
    const g = barn();
    const r = bring(g, "stoat", 170, { lane: LOFT, hp: 1e5 });
    r.stunUntil = g.tick + 60;
    run(g, 10);
    expect(r.leap).not.toBeNull();
    const other = saved(g);
    run(g, 200);
    run(other, 200);
    expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
  });

  it("means nothing to a game from before there were beams", () => {
    const g = round(rich(0));
    bring(g, "stoat", 300);
    const old = copy(g);
    for (const r of old.raiders) delete (r as Partial<typeof r>).leap;
    const back = revive(old);
    expect(back.raiders[0].leap).toBeNull();
    run(back, 60);
    expect(back.raiders[0].d).toBeGreaterThan(300);
  });
});

it("leaves the chickens alone when a raccoon goes by overhead", () => {
  const g = barn();
  put(g, "pip", 776, 330);
  const r = bring(g, "raccoon", 90, { lane: LOFT, hp: 1e5 });
  until(g, () => r.lane === 0 || r.d > 700, HZ * 60);
  expect([g.towers.length, r.bird]).toEqual([1, null]);
});

it("sits a raider seen off on a beam on the floor beneath, for the rat king", () => {
  const g = barn();
  put(g, "ziggy", 776, 250);
  const king = bring(g, "ratking", 120, { lane: LOFT, hp: 1e6 });
  bring(g, "weasel", 250, { lane: LOFT, hp: 1 });
  until(g, () => g.fallen.length > 0, HZ * 10);
  expect(king.lane).toBe(LOFT);
  expect(g.fallen[0].lane).toBe(0);
});

describe("Queenie", () => {
  it("comes last here, along the floor", () => {
    expect(queueFor(BARN, ROUNDS, 0).filter((c) => c.kind === "queenie")).toMatchObject([{ lane: 0 }]);
  });

  it("crouches, springs up where it was marked, and after a while comes down again", () => {
    const g = barn();
    const r = bring(g, "queenie", 700, { hp: 1e6 });
    r.wait = 1;
    until(g, () => r.windup > 0, 10);
    const to = springTo(g, r)!;
    expect(to.lane).toBe(LOFT);
    const { d } = r;
    const seen = run(g, CROUCH);
    expect(seen.some((e) => e.t === "spring")).toBe(true);
    expect(r).toMatchObject({ lane: LOFT, d: to.d });
    expect(d).toBeCloseTo(702, -1);
    until(g, () => !r.leap, HZ);
    expect(Math.hypot(r.x - to.x, r.y - to.y)).toBeLessThan(4);
    expect(heightOf(g, r)).toBe(LIFT);
    // She is never set back nor let on by much.
    until(g, () => r.lane === 0, HZ * 12);
    until(g, () => !r.leap, HZ);
    expect(heightOf(g, r)).toBe(0);
  });

  it("is brought down by a crow, and lands on her feet", () => {
    const g = barn();
    const r = bring(g, "queenie", 150, { lane: LOFT, hp: 1e6 });
    r.wait = 1e6;
    put(g, "rusty", 776, 250);
    until(g, () => r.lane === 0, HZ * 10);
    until(g, () => !r.leap, HZ);
    until(g, () => r.stunUntil <= g.tick, HZ * 2);
  });

  it("gets to the henhouse if nobody stops her, wherever she starts", () => {
    for (const lane of [0, LOFT]) {
      const g = barn();
      g.eggs = 500;
      const r = bring(g, "queenie", 0, { lane, hp: 1e6 });
      until(g, () => !g.raiders.includes(r), HZ * 200);
      expect(g.eggs).toBeLessThan(500);
    }
  });

  it("goes along like anybody else in a yard with no beams", () => {
    const g = round(rich(0));
    const r = bring(g, "queenie", 300, { hp: 1e6 });
    run(g, HZ * 20);
    expect([r.lane, r.windup]).toEqual([0, 0]);
    expect(r.d).toBeGreaterThan(500);
  });
});

it("has its lanterns go out instead of any weather, and the cart on the floor", () => {
  const all = Array.from({ length: ROUNDS + 60 }, (_, i) => setPieceOf(BARN, i + 1)).filter(Boolean);
  expect(new Set(all)).toEqual(new Set(["lamps", "cart"]));
  const dark = [...Array(ROUNDS).keys()].find((n) => setPieceOf(BARN, n) === "lamps")!;
  for (let n = 1; n <= ROUNDS; n++) expect(cartLane(BARN, n)).toBe(0);
  const g = Object.assign(newGame(BARN), { round: dark - 1, corn: 1e6 });
  const b = put(g, "henrietta", 776, 250);
  const { range } = b.s;
  expect(isDim(g)).toBe(false);
  sendRound(g);
  expect([isOn(g, "lamps"), isDim(g), b.s.range < range]).toEqual([true, true, true]);
  put(g, "dot", 776, 330);
  expect(b.s.range).toBeCloseTo(range);
});

it("brings the beams down on to the path", () => {
  const { xs, ys, n } = pathOf(BARN, LOFT);
  const floor = pathOf(BARN);
  const i = Math.round((footOf(BARN) / floor.length) * (floor.n - 1));
  expect(Math.hypot(floor.xs[i] - xs[n - 1], floor.ys[i] - ys[n - 1])).toBeLessThan(6);
});
