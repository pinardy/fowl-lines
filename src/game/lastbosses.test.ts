import { describe, expect, it } from "vitest";
import type { Game, Raider } from "./types";
import { pickTarget } from "./aim";
import { sell } from "./birds";
import { crow, hurt, shove, stun } from "./blows";
import { sendRound, step } from "./engine";
import { inDark } from "./ground";
import { DUCKING, JAB_REACH } from "./heron";
import { FURY, HOWL } from "./lynx";
import { OUT_FOR, isSitting } from "./moth";
import { headsLeft } from "./overlap";
import { RAIDERS } from "./raiders";
import { HZ, headsIn, queueFor } from "./rounds";
import { isFlying, isWinged, onFoot, progress } from "./state";
import { TO_LAMP, crossingOf, startOf } from "./strays";
import { useAbility } from "./tricks";
import { ROUNDS, YARDS, nearestOn, pathOf, pointAt } from "./yards";
import { raiderAt } from "../render/picked";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";

const yard = (name: string) => YARDS.findIndex((y) => y.name === name);
const [MEADOW, MILL, SHORT, GAPS] = ["Long Meadow", "Mill Pond", "Short Cut", "Two Gaps"].map(yard);
/** What a game would be like after so long, however often it had been written down on the way. */
const alike = (g: Game, ticks: number) => {
  const kept = saved(g);
  for (let i = 0; i < ticks; i++) {
    step(g);
    step(kept);
  }
  expect(copy(kept.raiders)).toEqual(copy(g.raiders));
  expect(copy(kept.towers.map((b) => [b.dimUntil, b.stunUntil, b.s.range]))).toEqual(copy(g.towers.map((b) => [b.dimUntil, b.stunUntil, b.s.range])));
};
/** Goes on until something is so, without letting the round be lost. */
const waitFor = (g: Game, done: () => boolean) => until(g, done);

describe("a yard with a last boss of its own", () => {
  it("has it where Bruin would have been, in the last round and in the ones after", () => {
    for (const [map, kind] of [[MILL, "heron"], [SHORT, "moth"], [GAPS, "lynx"]] as const)
      for (const n of [ROUNDS, ROUNDS + 5, ROUNDS + 10, ROUNDS + 15]) {
        const kinds = headsIn(map, n).map(([k]) => k);
        expect(kinds[0] === kind || kinds[1] === kind).toBe(true);
        expect(kinds).not.toContain("bruin");
      }
    expect(headsIn(MEADOW, ROUNDS)[0]).toEqual(["bruin", 1]);
  });

  it("gets it about as far with as Bruin would, and it is a boss like him", () => {
    for (const kind of ["heron", "moth", "lynx"] as const) {
      const { hp, boss, corn, eggs } = RAIDERS[kind];
      const many = kind === "lynx" ? 2 : 1;
      expect(boss).toBe(true);
      expect(corn * many).toBe(RAIDERS.bruin.corn);
      expect(eggs).toBeGreaterThan(10);
      expect((hp * many) / RAIDERS.bruin.hp).toBeGreaterThan(0.8);
      expect((hp * many) / RAIDERS.bruin.hp).toBeLessThan(1.1);
    }
  });

  it("loads a game from before there were any", () => {
    const g = round(rich(MILL));
    bring(g, "bruin", 200);
    put(g, "dot", 500, 260);
    const old = copy(g) as unknown as { raiders: Partial<Raider>[]; towers: { dimUntil?: number }[] };
    for (const r of old.raiders) for (const key of ["off", "lamp", "twin", "wild"] as const) delete r[key];
    for (const b of old.towers) delete b.dimUntil;
    const back = saved(old as unknown as Game);
    expect(back.raiders[0]).toMatchObject({ off: 0, lamp: 0, twin: 0, wild: false });
    expect(back.towers[0].dimUntil).toBe(0);
    const { d } = back.raiders[0];
    run(back, 60);
    expect(back.raiders[0].d).toBeGreaterThan(d);
  });
});

describe("Stilts the heron", () => {
  const over = crossingOf(MILL, 0)!;
  /** A yard with him in it, just about to step off the path. */
  const atPond = () => {
    const g = round(rich(MILL));
    const r = bring(g, "heron", over.leaves - 1);
    waitFor(g, () => r.off > 0);
    return { g, r };
  };

  it("has a way over the pond that is a good deal shorter than the way round", () => {
    const { pond, from, to, long, leaves, lands } = over;
    expect(from.y).toBeCloseTo(pond.y, -1);
    expect(from.x).toBeGreaterThan(pond.x + pond.rx);
    expect(to.x).toBeLessThan(pond.x - pond.rx);
    expect(lands - leaves).toBeGreaterThan(long * 1.5);
    expect(crossingOf(yard("The Ford"), 0)).toBeNull();
  });

  it("goes straight across, comes out on the path, and always gets nearer the henhouse", () => {
    const { g, r } = atPond();
    let near = -Infinity;
    let wet = 0;
    waitFor(g, () => {
      expect(progress(g, r)).toBeGreaterThanOrEqual(near);
      near = progress(g, r);
      expect(r.y).toBeCloseTo(over.pond.y, -1);
      if (Math.abs(r.x - over.pond.x) < over.pond.rx) wet++;
      return !r.off;
    });
    expect(wet).toBeGreaterThan(10 * HZ);
    expect(r.d).toBeCloseTo(over.lands, -1);
    expect(nearestOn(pathOf(MILL), r.x, r.y).gap).toBeLessThan(4);
    const { x, y } = r;
    run(g, 1);
    // No jump as he steps out.
    expect(Math.hypot(r.x - x, r.y - y)).toBeLessThan(2);
  });

  it("does not jump as he steps in either, and walks round anywhere there is no pond in the way", () => {
    const g = round(rich(MILL));
    const r = bring(g, "heron", over.leaves - 20);
    let was = { x: r.x, y: r.y };
    waitFor(g, () => {
      expect(Math.hypot(r.x - was.x, r.y - was.y)).toBeLessThan(2.5);
      was = { x: r.x, y: r.y };
      return r.off > 0 && r.x < over.from.x - 40;
    });
    const other = round(rich(SHORT));
    const s = bring(other, "heron", 300);
    run(other, 600, () => expect(s.off).toBe(0));
  });

  it("is on his feet, but nothing on the path is any use against him out there", () => {
    const { g, r } = atPond();
    waitFor(g, () => r.x < over.pond.x);
    expect(isFlying(g, r)).toBe(false);
    expect(onFoot(g, r)).toBe(false);
    // Tom and Shelly are where he would have been, had he gone round.
    const at = pointAt(pathOf(MILL), r.d + 20);
    const tom = put(g, "tom", at.x, at.y);
    const on = pointAt(pathOf(MILL), r.d + 90);
    const shelly = put(g, "shelly", on.x, on.y);
    shelly.age = 9999;
    const { x } = r;
    run(g, 60 * 9);
    expect(tom.hp).toBe(tom.s.hp);
    expect(g.towers).toContain(shelly);
    expect(r.x).toBeLessThan(x - 40);
  });

  it("is stopped by a Tom before the water", () => {
    const g = round(rich(MILL));
    const at = pointAt(pathOf(MILL), over.leaves - 40);
    const tom = put(g, "tom", at.x, at.y);
    tom.hp = 1e6;
    const r = bring(g, "heron", over.leaves - 120);
    run(g, 60 * 12);
    expect(r.off).toBe(0);
    expect(r.bite).toBeGreaterThanOrEqual(0);
  });

  it("can be thrown at, and tapped, where he is", () => {
    const { g, r } = atPond();
    waitFor(g, () => r.x < over.pond.x + 60);
    r.windup = 0;
    r.wait = 9999;
    const hen = put(g, "henrietta", over.pond.x, over.pond.y - over.pond.ry - 30, [2, 0]);
    hen.s.range = 400;
    expect(pickTarget(g, hen)).toBe(r);
    expect(raiderAt(g, { x: r.x, y: r.y - 30 })).toBe(r);
    const { hp } = r;
    run(g, 240);
    expect(r.hp).toBeLessThan(hp);
    // Where he was a moment ago, for a tap that is late.
    expect(raiderAt(g, { x: r.x + 65, y: r.y - 30 })).toBeUndefined();
  });

  it("is pushed back no further than the bank", () => {
    const { g, r } = atPond();
    run(g, 120);
    expect(r.x).toBeLessThan(over.from.x - 20);
    for (let i = 0; i < 20; i++) shove(g, r, 200);
    run(g, 1);
    expect(r.off).toBeGreaterThan(0);
    expect(r.d).toBeCloseTo(startOf(over), 0);
    expect(r.x).toBeCloseTo(over.from.x, 0);
  });

  it("stands still, then ducks the birds on the water near him, and nobody else", () => {
    const { g, r } = atPond();
    const near = put(g, "puddles", 560, 440);
    const far = put(g, "puddles", 490, 365);
    const hen = put(g, "henrietta", 560, 300);
    waitFor(g, () => r.x < 600 && r.windup > 0);
    const { x } = r;
    hen.x = r.x;
    hen.y = r.y + 10;
    expect(Math.hypot(near.x - r.x, near.y - r.y)).toBeLessThan(JAB_REACH);
    expect(Math.hypot(far.x - r.x, far.y - r.y)).toBeGreaterThan(JAB_REACH);
    const all = waitUntilJab(g);
    expect(r.x).toBeCloseTo(x, 0);
    expect(all.filter((e) => e.t === "dunk")).toHaveLength(1);
    expect(near.stunUntil - g.tick).toBe(DUCKING);
    expect([far.stunUntil, hen.stunUntil]).toEqual([0, 0]);
  });
  const waitUntilJab = (g: Game) => until(g, () => g.events.some((e) => e.t === "jab"));

  it("is put off his jab by Ziggy", () => {
    const { g, r } = atPond();
    const puddles = put(g, "puddles", 560, 440);
    const ziggy = put(g, "ziggy", 525, 290, [2, 0]);
    ziggy.s.dmg = 0;
    waitFor(g, () => r.x < 600 && r.windup > 0);
    expect(useAbility(g, ziggy.id)).toBe(true);
    run(g, 5 * HZ);
    expect(puddles.stunUntil).toBe(0);
  });

  it("goes on as he was after being saved, wherever he has got to", () => {
    const { g, r } = atPond();
    put(g, "puddles", 560, 440);
    alike(g, 30);
    waitFor(g, () => r.windup > 0);
    alike(g, 400);
  });
});

describe("Luna the moth", () => {
  /** A yard with her in it, about to go for a lantern. */
  const atDusk = (dots: [number, number][] = [[620, 290]]) => {
    const g = round(rich(SHORT));
    const lamps = dots.map(([x, y]) => put(g, "dot", x, y));
    const r = bring(g, "moth", 300, { hp: 1e6 });
    return { g, r, lamps };
  };

  it("shivers, flies to the nearest lantern, puts it out, goes back to where she was, and sits down", () => {
    const { g, r, lamps } = atDusk([[620, 290], [200, 290]]);
    const pip = put(g, "pip", 560, 290);
    expect(inDark(g, pip)).toBe(false);
    waitFor(g, () => r.windup > 0);
    expect(r.lamp).toBe(lamps[0].id);
    const { d } = r;
    waitFor(g, () => r.off > 0);
    expect(isFlying(g, r)).toBe(true);
    const lit = pip.s.range;
    waitFor(g, () => lamps[0].dimUntil > 0);
    expect(Math.hypot(r.x - lamps[0].x, r.y - lamps[0].y)).toBeLessThan(2);
    expect(inDark(g, pip)).toBe(true);
    expect(pip.s.range).toBeLessThan(lit);
    waitFor(g, () => !r.off);
    expect(r.d).toBeCloseTo(d, 5);
    expect(isFlying(g, r)).toBe(false);
    expect(isSitting(r)).toBe(true);
    run(g, 2 * HZ);
    expect(r.d).toBeCloseTo(d, 5);
    run(g, 2 * HZ);
    expect(r.d).toBeGreaterThan(d + 10);
    waitFor(g, () => !lamps[0].dimUntil);
    expect(inDark(g, pip)).toBe(false);
    expect(pip.s.range).toBeCloseTo(lit, 5);
    expect(lamps[1].dimUntil).toBe(0);
  });

  it("leaves it out for as long as it says, and no mole shows in it", () => {
    const { g, lamps } = atDusk();
    waitFor(g, () => lamps[0].dimUntil > 0);
    expect(lamps[0].dimUntil - g.tick).toBe(OUT_FOR);
    const mole = bring(g, "mole", 460, { hp: 1e6 });
    mole.x = lamps[0].x;
    expect(mole.lit).toBe(false);
    waitFor(g, () => !lamps[0].dimUntil);
    mole.d = 640;
    run(g, 2);
    expect(mole.lit).toBe(true);
  });

  it("just comes, where there is no lantern", () => {
    const g = round(rich(SHORT));
    const r = bring(g, "moth", 300);
    run(g, 20 * HZ, () => expect(r.off).toBe(0));
    expect(r.d).toBeGreaterThan(780);
  });

  it("can only be reached by some of them in the air, and by anybody on the path", () => {
    const { g, r, lamps } = atDusk();
    const duke = put(g, "duke", 560, 290);
    duke.s.range = 900;
    expect(pickTarget(g, duke)).toBe(r);
    waitFor(g, () => r.off === TO_LAMP);
    expect(isWinged(r)).toBe(true);
    expect(pickTarget(g, duke)).toBeNull();
    expect(pickTarget(g, lamps[0])).toBe(r);
    expect(raiderAt(g, { x: r.x, y: r.y - 50 })).toBe(r);
  });

  it("is brought down by a crow, and gets back to the path on foot", () => {
    const { g, r } = atDusk();
    const rusty = put(g, "rusty", 560, 290, [0, 2]);
    rusty.s.knock = rusty.s.stun = 0;
    rusty.s.ground = 3;
    waitFor(g, () => r.off === TO_LAMP);
    run(g, 20);
    crow(g, rusty, 900, 0);
    expect(isFlying(g, r)).toBe(false);
    const { x, y } = r;
    run(g, 30);
    expect(Math.hypot(r.x - x, r.y - y)).toBeLessThan(20);
    waitFor(g, () => !r.off);
  });

  it("cannot bear a flare, which lights the lantern again", () => {
    const { g, r, lamps } = atDusk();
    const [dot] = lamps;
    dot.up = [2, 0];
    waitFor(g, () => dot.dimUntil > 0);
    expect(useAbility(g, dot.id)).toBe(true);
    expect(dot.dimUntil).toBe(0);
    run(g, 2);
    expect(isFlying(g, r)).toBe(false);
    run(g, 6 * HZ, () => expect(dot.dimUntil).toBe(0));
  });

  it("turns back if the Dot she was after has gone", () => {
    const { g, r, lamps } = atDusk();
    waitFor(g, () => r.off === TO_LAMP);
    sell(g, lamps[0].id);
    waitFor(g, () => !r.off);
    expect(g.phase).toBe("wave");
    run(g, 10 * HZ, () => expect(r.off).toBe(0));
  });

  it("lands where she has been pushed back to, and is held up by stuns", () => {
    const { g, r } = atDusk();
    waitFor(g, () => r.off === TO_LAMP);
    const { d } = r;
    shove(g, r, 200);
    expect(r.d).toBeCloseTo(d - 50, 0);
    stun(g, r, 5);
    const { x, y } = r;
    run(g, 60);
    expect([r.x, r.y]).toEqual([x, y]);
    waitFor(g, () => !r.off);
    const at = pointAt(pathOf(SHORT), d - 50);
    expect(Math.hypot(r.x - at.x, r.y - at.y)).toBeLessThan(3);
  });

  it("goes on as she was after being saved, whatever she was at", () => {
    const { g, r, lamps } = atDusk();
    waitFor(g, () => r.windup > 0);
    alike(g, 100);
    expect(r.off).toBeGreaterThan(0);
    alike(g, 60);
    waitFor(g, () => lamps[0].dimUntil > 0);
    alike(g, OUT_FOR + 60);
  });
});

describe("the twin lynxes", () => {
  /** Both of them, out by way of the queue as they would be. */
  const both = (n = ROUNDS) => {
    const g = Object.assign(rich(GAPS), { round: n - 1, onward: n > ROUNDS });
    sendRound(g);
    g.queue = g.queue.filter((c) => c.kind === "lynx");
    return g;
  };

  it("come out together, one down each path, however many pairs there are", () => {
    for (const [n, pairs] of [[ROUNDS, 1], [ROUNDS + 5, 1], [ROUNDS + 15, 2], [ROUNDS + 25, 3]]) {
      const these = queueFor(GAPS, n, 0).filter((c) => c.kind === "lynx");
      expect(these).toHaveLength(pairs * 2);
      for (let i = 0; i < these.length; i += 2) {
        expect(these[i].at).toBe(these[i + 1].at);
        expect([these[i].lane, these[i + 1].lane].sort()).toEqual([0, 1]);
        if (i) expect(these[i].at).toBeGreaterThan(these[i - 1].at + 5 * HZ);
      }
    }
    expect(headsLeft(both())).toEqual([["lynx", 2]]);
  });

  it("know whose twin they are", () => {
    const g = both(ROUNDS + 15);
    waitFor(g, () => g.raiders.length === 4);
    const [a, b, c, d] = g.raiders;
    expect([a.twin, b.twin, c.twin, d.twin]).toEqual([b.id, a.id, d.id, c.id]);
    hurt(g, d, 1e9);
    expect(g.raiders.map((r) => r.wild)).toEqual([false, false, true, false]);
  });

  it("have the one who is left howl, and then go faster", () => {
    const g = both();
    waitFor(g, () => g.raiders.length === 2);
    const [a, b] = g.raiders;
    run(g, 60);
    expect(b.v).toBeCloseTo(RAIDERS.lynx.speed / HZ, 5);
    hurt(g, a, 1e9);
    expect(g.events.some((e) => e.t === "howl")).toBe(true);
    const { d } = b;
    run(g, HOWL - 2);
    expect(b.d).toBeCloseTo(d, 5);
    run(g, 5);
    expect(b.v).toBeCloseTo((RAIDERS.lynx.speed * FURY) / HZ, 5);
    alike(g, 200);
    // There is nobody left to mind about her.
    hurt(g, b, 1e9);
    run(g, 1);
    expect(g.raiders).toHaveLength(0);
  });

  it("does not mind one who came by herself", () => {
    const g = round(rich(GAPS));
    const r = bring(g, "lynx", 200);
    expect(r).toMatchObject({ twin: 0, wild: false });
    hurt(g, r, 1e9);
    run(g, 1);
    expect(g.raiders).toHaveLength(0);
  });
});
