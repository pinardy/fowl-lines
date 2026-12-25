import { describe, expect, it } from "vitest";
import type { FlockId, Game } from "./types";
import { SWIM, SWIMS_AT } from "./barnacle";
import { spotFor } from "./birds";
import { hurt, shove, stun } from "./blows";
import { sendEarly, sendRound, step } from "./engine";
import { between, isAlong, meets, waysIn } from "./fork";
import { plightOf } from "./plight";
import { HZ, headsIn, queueFor, toughness } from "./rounds";
import { isGrass, placeIn } from "./scarecrow";
import { MAKING_OFF, UNDER, WADING_IN, beachOf, inSea, nearestWater, waysOpen } from "./sea";
import { canStand, newSeason } from "./season";
import { cartLane, setPieceOf } from "./setpieces";
import { isUnder } from "./state";
import { ownRound, toughIn } from "./legs";
import { newGame } from "./fresh";
import { BOUNDS, HEIGHT, PATH_HALF, ROUNDS, WIDTH, YARDS, nearestOn, pathsOf, pointAt } from "./yards";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";

const MAP = YARDS.findIndex((yard) => yard.sea);
const paths = pathsOf(MAP);
const LANES = paths.map((_, lane) => lane);
const [NORTH, EAST, SOUTH] = LANES;
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const open = (n: number) => waysOpen(MAP, n, waysIn(MAP));
const end = (lane: number, left: number) => ({ lane, d: paths[lane].length - left });

describe("the beaches", () => {
  it("are the same for the same round, and everybody who comes lands on one that is in use", () => {
    for (const n of upTo(ROUNDS + 30)) {
      const queue = queueFor(MAP, n, 0);
      expect(queueFor(MAP, n, 0)).toEqual(queue);
      expect(new Set(queue.map((c) => c.lane))).toEqual(new Set(open(n)));
      if (setPieceOf(MAP, n) === "cart") expect(open(n)).toContain(cartLane(MAP, n));
    }
  });

  it("are one at a time to begin with, never the same one twice running, and all of them before long", () => {
    expect(new Set([1, 2, 3].flatMap(open))).toEqual(new Set(LANES));
    const first = upTo(ROUNDS).find((n) => open(n).length > 1)!;
    expect(first).toBeGreaterThan(10);
    for (const n of upTo(ROUNDS).slice(1)) if (open(n).length === 1) expect(open(n)).not.toEqual(open(n - 1));
    for (const n of upTo(first - 1)) expect(open(n)).toHaveLength(1);
    // Later on, more often two of them than not.
    expect(upTo(ROUNDS).filter((n) => n > 20 && open(n).length > 1).length).toBeGreaterThan(5);
    const turns = LANES.map((lane) => upTo(ROUNDS).filter((n) => open(n).includes(lane)).length);
    expect(Math.max(...turns) - Math.min(...turns)).toBeLessThanOrEqual(2);
  });

  it("all get a turn in any leg of a season as well", () => {
    for (let leg = 0; leg < YARDS.length; leg++) {
      const g = { season: { ...newSeason().season!, leg } };
      for (const lane of LANES) expect(upTo(10).filter((n) => open(ownRound(g, n)).includes(lane)).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("begin at the water's edge, on the screen and clear of the buttons", () => {
    for (const lane of LANES) {
      const { x, y, dx, dy } = beachOf(MAP, lane);
      expect(x).toBeLessThan(BOUNDS.x1);
      expect(inSea(MAP, x + dx * 16, y + dy * 16)).toBe(true);
      expect(inSea(MAP, x - dx * 16, y - dy * 16)).toBe(false);
      // Nothing else of the path gets its feet wet.
      for (let d = 60; d < paths[lane].length - 24; d += 8) {
        const at = pointAt(paths[lane], d);
        for (const [ox, oy] of [[PATH_HALF, 0], [-PATH_HALF, 0], [0, PATH_HALF], [0, -PATH_HALF]]) expect(inSea(MAP, at.x + ox, at.y + oy)).toBe(false);
      }
    }
  });

  it("leaves every other yard with all its ways, every round", () => {
    YARDS.forEach((yard, map) => {
      if (yard.sea) return;
      for (const n of [1, 15, 40]) expect(waysOpen(map, n, waysIn(map))).toEqual(Array.from({ length: waysIn(map) }, (_, i) => i));
      expect(inSea(map, 5, 5)).toBe(false);
    });
  });
});

describe("paths that join up", () => {
  it("are one from where they meet, whichever two they are", () => {
    for (const a of LANES)
      for (const b of LANES) {
        if (a === b) continue;
        const one = meets(MAP, a, b);
        expect(one).toBe(meets(MAP, b, a));
        expect(one).toBeGreaterThan(350);
        for (let left = 0; left <= one; left += 20) {
          const [p, q] = [end(a, left), end(b, left)].map(({ lane, d }) => pointAt(paths[lane], d));
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(6);
          expect(isAlong(MAP, a, end(b, left))).toBe(true);
        }
        expect(between(MAP, end(a, 300), end(b, 250))).toBeCloseTo(50);
        // Before that they are not in each other's way at all.
        const before = one + 120;
        expect(between(MAP, end(a, before), end(b, before - 10))).toBeNaN();
        expect(isAlong(MAP, a, end(b, before))).toBe(false);
        const at = pointAt(paths[b], paths[b].length - before);
        expect(nearestOn(paths[a], at.x, at.y).gap).toBeGreaterThan(PATH_HALF);
      }
    // The first two join before the third does.
    expect(meets(MAP, NORTH, EAST)).toBeGreaterThan(meets(MAP, NORTH, SOUTH) + 60);
  });

  it("have a Tom on the shared stretch stop whoever comes, from any beach, and one on a branch only his own", () => {
    for (const lane of LANES) {
      const g = round(rich(MAP));
      const at = pointAt(paths[lane], paths[lane].length - 260);
      const tom = put(g, "tom", at.x, at.y);
      const r = bring(g, "badger", paths[lane].length - 330, { lane, hp: 1e6 });
      run(g, HZ * 8);
      expect(r.d).toBeLessThan(paths[lane].length - 255);
      expect(tom.hp).toBeLessThan(tom.s.hp);
    }
    for (const [mine, other] of [[NORTH, EAST], [EAST, SOUTH], [SOUTH, NORTH]]) {
      const g = round(rich(MAP));
      const at = pointAt(paths[mine], 200);
      const tom = put(g, "tom", at.x, at.y);
      expect(tom.lane).toBe(mine);
      const by = bring(g, "badger", 150, { lane: other, hp: 1e6 });
      run(g, HZ * 6);
      expect(by.d).toBeGreaterThan(260);
      expect(tom.hp).toBe(tom.s.hp);
      const stopped = bring(g, "badger", 150, { lane: mine, hp: 1e6 });
      run(g, HZ * 6);
      expect(stopped.d).toBeLessThan(205);
    }
  });

  it("have Shelly go off under whoever comes by, and Pepper beside them, from any beach", () => {
    for (const kind of ["shelly", "pepper"] as FlockId[])
      for (const lane of LANES)
        for (const d of [220, paths[lane].length - 260]) {
          const g = round(rich(MAP));
          const at = pointAt(paths[lane], d);
          if (kind === "shelly") {
            put(g, kind, at.x, at.y);
            run(g, HZ * 20);
          } else {
            const side = [48, -48].find((off) => spotFor(g, kind, at.x - at.dy * off, at.y + at.dx * off).ok)!;
            put(g, kind, at.x - at.dy * side, at.y + at.dx * side);
          }
          const r = bring(g, "badger", d - (kind === "shelly" ? 40 : 10), { lane, hp: 1e6 });
          run(g, HZ * 4);
          expect(r.hp).toBeLessThan(r.max);
        }
  });
});

describe("the sea", () => {
  it("has Puddles in the shallows, but not out in the deep or where the boats come in", () => {
    const g = rich(MAP);
    expect(spotFor(g, "puddles", 280, 300)).toMatchObject({ ok: true });
    expect(spotFor(g, "puddles", 560, 690)).toMatchObject({ ok: true });
    // The lagoon in the middle is hers as well.
    expect(spotFor(g, "puddles", 555, 350)).toMatchObject({ ok: true });
    expect(spotFor(g, "puddles", 700, 220).why).toBe("Puddles only goes on water");
    expect(spotFor(g, "puddles", 940, 560).why).toBe("Too deep out there");
    for (const lane of LANES) {
      const { x, y, dx, dy } = beachOf(MAP, lane);
      expect(spotFor(g, "puddles", x + dx * 44, y + dy * 44).ok).toBe(false);
    }
    expect(canStand(MAP, "puddles")).toBe(true);
  });

  it("has nobody else in it, nor the scarecrow", () => {
    const g = rich(MAP);
    let shallow = 0;
    for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 12)
      for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 12) {
        if (spotFor(g, "puddles", x, y).ok) shallow++;
        if (!inSea(MAP, x, y)) continue;
        expect(spotFor(g, "henrietta", x, y).ok).toBe(false);
        expect(isGrass(MAP, { x, y })).toBe(false);
      }
    expect(shallow).toBeGreaterThan(60);
    expect(spotFor(g, "henrietta", 280, 300).why).toBe("Only Puddles goes on water");
  });

  it("is as far as anybody can be pushed back", () => {
    for (const lane of LANES) {
      const g = round(rich(MAP));
      const r = bring(g, "fox", 30, { lane, hp: 1e6 });
      shove(g, r, 400);
      expect(r.d).toBe(0);
      step(g);
      const { x, y } = beachOf(MAP, lane);
      expect(Math.hypot(r.x - x, r.y - y)).toBeLessThan(4);
    }
  });

  it("takes thieves home by the beach they came from", () => {
    for (const lane of LANES) {
      const g = round(rich(MAP));
      const r = bring(g, "stoat", paths[lane].length - 20, { lane, hp: 1e6 });
      until(g, () => r.loot > 0);
      const all = until(g, () => r.hp <= 0 || !g.raiders.includes(r));
      const { x, y } = beachOf(MAP, lane);
      const fled = all.find((e) => e.t === "fled") as { x: number; y: number };
      expect(Math.hypot(fled.x - x, fled.y - y)).toBeLessThan(6);
    }
  });
});

describe("Barnacle", () => {
  const ashore = (d = 500, lane = NORTH): [Game, ReturnType<typeof bring>] => {
    const g = round(rich(MAP));
    return [g, bring(g, "barnacle", d, { lane, hp: 1200 })];
  };
  const swims = (g: Game, r: ReturnType<typeof bring>, lane: number) => {
    until(g, () => r.off === UNDER);
    expect(r.lane).toBe(lane);
    expect(isUnder(g, r)).toBe(true);
    until(g, () => r.off === 0);
    expect(r.d).toBeLessThan(2);
  };

  it("comes last here, on his own, and nowhere else", () => {
    YARDS.forEach((_, map) => expect(headsIn(map, ROUNDS).some(([kind]) => kind === "barnacle")).toBe(map === MAP));
    expect(headsIn(MAP, ROUNDS).find(([kind]) => kind === "barnacle")).toEqual(["barnacle", 1]);
  });

  it("takes to the water each time he is hurt enough, and has been up every path by the end", () => {
    const [g, r] = ashore();
    run(g, HZ);
    expect(r.off).toBe(0);
    hurt(g, r, r.max * (1 - SWIMS_AT[0]) + 1);
    step(g);
    expect(r.off).toBe(MAKING_OFF);
    swims(g, r, EAST);
    run(g, HZ * 3);
    expect(r).toMatchObject({ off: 0, swims: 1 });
    expect(r.d).toBeGreaterThan(20);
    hurt(g, r, r.max / 3 + 1);
    swims(g, r, SOUTH);
    // That was the last time.
    hurt(g, r, r.max / 3 - 40);
    run(g, HZ * 4);
    expect(r).toMatchObject({ off: 0, swims: 2, lane: SOUTH });
    until(g, () => r.hp <= 0 || r.d > paths[SOUTH].length - 30, HZ * 200);
  });

  it("swims once for one great blow, however much it takes off him", () => {
    const [g, r] = ashore();
    hurt(g, r, r.max * 0.8);
    swims(g, r, EAST);
    run(g, HZ * 3);
    expect(r).toMatchObject({ off: 0, swims: 2 });
  });

  it("never jumps, except under the water, wherever he is hurt", () => {
    for (const lane of LANES)
      for (let d = 20; d < paths[lane].length - 20; d += 90) {
        const [g, r] = ashore(d, lane);
        hurt(g, r, r.max * 0.4);
        const wet = nearestWater(MAP, r);
        expect(inSea(MAP, wet.x, wet.y)).toBe(true);
        expect(wet.x >= 0 && wet.x <= WIDTH && wet.y >= 0 && wet.y <= HEIGHT).toBe(true);
        let last = { x: r.x, y: r.y, off: 0 };
        for (let i = 0; i < HZ * 20 && !(last.off && !r.off); i++) {
          last = { x: r.x, y: r.y, off: r.off };
          step(g);
          if (r.off !== UNDER && last.off !== UNDER) expect(Math.hypot(r.x - last.x, r.y - last.y)).toBeLessThan(5);
        }
        expect(r).toMatchObject({ off: 0, lane: (lane + 1) % LANES.length });
      }
  });

  it("cannot be got at under the water, nor held up there for good", () => {
    const [g, r] = ashore();
    hurt(g, r, r.max * 0.4);
    until(g, () => r.off === UNDER);
    const { hp } = r;
    put(g, "ziggy", 800, 230);
    put(g, "henrietta", 760, 200);
    const all = run(g, SWIM - 5);
    expect(r.hp).toBe(hp);
    expect(all.some((e) => e.t === "throw")).toBe(false);
    expect(plightOf(g, r)).toContain("wading");
    expect(plightOf(g, r)).not.toContain("under");
    stun(g, r, 5);
    until(g, () => r.off === WADING_IN);
    until(g, () => r.off === 0);
  });

  it("gets past a Tom who is holding him, and is where he is said to be going", () => {
    const g = round(rich(MAP));
    const at = pointAt(paths[NORTH], 420);
    put(g, "tom", at.x, at.y);
    const r = bring(g, "barnacle", 380, { hp: 1200 });
    run(g, HZ * 3);
    const { d } = r;
    hurt(g, r, r.max * 0.4);
    step(g);
    const soon = placeIn(g, r, 10);
    run(g, 10);
    expect(Math.hypot(soon.x - r.x, soon.y - r.y)).toBeLessThan(4);
    expect(Math.abs(r.d - d)).toBeLessThan(2);
    swims(g, r, EAST);
  });

  it("goes on the same from a save, at any point of his swim, and from one that never heard of him", () => {
    const [g, r] = ashore();
    hurt(g, r, r.max * 0.4);
    for (const off of [MAKING_OFF, UNDER, WADING_IN]) {
      until(g, () => r.off === off);
      const other = saved(g);
      for (let i = 0; i < HZ * 12; i++) step(other);
      const same = copy(g);
      for (let i = 0; i < HZ * 12; i++) step(same);
      expect({ ...other, events: [] }).toEqual({ ...copy(same), events: [] });
    }
    const old = copy(g);
    for (const one of old.raiders) delete (one as Partial<typeof one>).swims;
    expect(saved(old).raiders[0].swims).toBe(0);
  });

  it("only walks where there is no sea", () => {
    const g = round(rich(0));
    const r = bring(g, "barnacle", 300, { hp: 1000 });
    hurt(g, r, 700);
    run(g, HZ);
    expect(r.off).toBe(0);
    expect(r.d).toBeGreaterThan(300);
  });
});

it("has raiders who can take more than elsewhere, but not in a season", () => {
  const plain = (map: number, n: number) => toughIn(newGame(map), n) / toughness(n);
  YARDS.forEach((_, map) => {
    for (const n of [1, 10, 25, 40]) expect(plain(map, n) > 1.0001).toBe(map === MAP);
  });
  expect(plain(MAP, 1)).toBeLessThan(1.05);
  expect(plain(MAP, 10)).toBeCloseTo(plain(MAP, 30));
  const leg = newSeason();
  expect(toughIn({ ...leg, map: MAP }, 5)).toBe(toughIn({ ...leg, map: 0 }, 5));
});

it("plays on with rounds sent on top of each other, each on its own beaches, and the same from a save", () => {
  const g = rich(MAP);
  for (const [i, x] of [440, 500, 620, 680].entries()) put(g, "ziggy", x, i % 2 ? 260 : 440, [2, 0]);
  sendRound(g);
  run(g, HZ);
  sendEarly(g);
  sendEarly(g);
  for (const c of g.queue) expect(open(c.round)).toContain(c.lane);
  expect(new Set(g.queue.map((c) => c.lane)).size).toBe(3);
  run(g, HZ * 5);
  const other = saved(g);
  for (const game of [g, other]) for (let i = 0; i < HZ * 200 && game.phase === "wave"; i++) step(game);
  expect(g.round).toBe(3);
  expect({ ...other, events: [] }).toEqual({ ...g, events: [] });
});

it("has everybody in reach as soon as they land", () => {
  for (const lane of LANES) {
    const g = round(rich(MAP));
    const { x, y } = beachOf(MAP, lane);
    const at = [48, 60, 72, 84].flatMap((far) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [x + Math.cos((i * Math.PI) / 4) * far, y + Math.sin((i * Math.PI) / 4) * far] as const)).find(([a, b]) => spotFor(g, "henrietta", a, b).ok)!;
    const b = put(g, "henrietta", ...at);
    const r = bring(g, "fox", 0, { lane, hp: 1e6 });
    b.cd = 0;
    run(g, HZ);
    expect(r.hp).toBeLessThan(r.max);
  }
});
