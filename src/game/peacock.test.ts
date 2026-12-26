import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, Raider, RaiderId } from "./types";
import { ABILITIES, tricksIn } from "./abilities";
import { letGo, spotFor, takeBack } from "./birds";
import { hurt, stun } from "./blows";
import { sendRound, step } from "./engine";
import { FLOCK, himOrHer } from "./flock";
import { friendOf } from "./friends";
import { isDim } from "./ground";
import { isOn } from "./overlap";
import { FAN, SEEN_IT, aweShare, isAwed, isFanned, isStaring } from "./peacock";
import { plightOf } from "./plight";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { newSeason, nextLeg, settle } from "./season";
import { setPieceOf } from "./setpieces";
import { isFlying, isUnder } from "./state";
import { canSee } from "./trees";
import { useAbility, useKind } from "./tricks";
import { canCarry } from "./wren";
import { bring, copy, names, put, rich, round, run, saved, until, upTo, yardOf } from "./testing";
import { YARDS, pathOf, pointAt } from "./yards";

// Percy, whom raiders stop to stare at.

/** Beside the path in the first yard, a good way along it, and how far along that is. */
const D = 600;
const at = pointAt(pathOf(0, 0), D);
const BY = [Math.round(at.x - at.dy * 70), Math.round(at.y + at.dx * 70)] as const;

/** Percy by the path in a round, with somebody just out of his reach. */
function yard(up: [number, number] = [0, 0], who: RaiderId = "badger"): { g: Game; percy: Bird; r: Raider } {
  const g = rich();
  const percy = put(g, "peacock", ...BY, up);
  round(g);
  return { g, percy, r: bring(g, who, D - 190, { hp: 1000 }) };
}
/** Puts a bird down as near a place as there is room for it. */
function near(g: Game, kind: FlockId, x: number, y: number, up?: [number, number]): Bird {
  for (let far = 0; far < 400; far += 8)
    for (let i = 0; i < 24; i++) {
      const [px, py] = [x + Math.cos((i / 12) * Math.PI) * far, y + Math.sin((i / 12) * Math.PI) * far];
      if (spotFor(g, kind, px, py).ok) return put(g, kind, px, py, up);
    }
  throw new Error(`No room for ${kind}`);
}
const seen = (g: Game, r: Raider) => until(g, () => r.seenUntil > g.tick);
/** How much of 10 is taken off somebody. */
function off(g: Game, r: Raider): number {
  const { hp } = r;
  hurt(g, r, 10);
  return hp - r.hp;
}

describe("his tail", () => {
  it("stays shut until there is somebody to see it, and then stops them for a moment", () => {
    const { g, percy, r } = yard();
    expect(isFanned(percy)).toBe(false);
    expect(names(seen(g, r))).toContain("fan");
    expect(isFanned(percy)).toBe(true);
    expect(isStaring(g, r)).toBe(true);
    const { d } = r;
    run(g, Math.round(FLOCK.peacock.base.stare! * HZ) - 2);
    expect(r.d).toBe(d);
    run(g, 30);
    expect(isStaring(g, r)).toBe(false);
    expect(r.d).toBeGreaterThan(d);
    run(g, FAN);
    expect(isFanned(percy)).toBe(false);
  });

  it("is looked at by those who come while it is up, too, and has them all turned his way", () => {
    const { g, percy, r } = yard();
    seen(g, r);
    const late = bring(g, "fox", D - 60);
    expect(isStaring(g, late)).toBe(true);
    for (const one of [r, late]) expect(one.face).toBe(percy.x > one.x ? 1 : -1);
  });

  it("does no harm itself, and nobody is ever seen off by him", () => {
    const { g, percy, r } = yard();
    run(g, 60 * 12);
    expect([r.hp, percy.tally]).toEqual([1000, 0]);
  });
});

describe("a stare", () => {
  it("makes everybody else hit harder, for a little while after it as well", () => {
    const { g, r } = yard();
    expect(off(g, r)).toBeCloseTo(10);
    seen(g, r);
    expect(off(g, r)).toBeCloseTo(14);
    expect(plightOf(g, r)).toContain("awed");
    until(g, () => !isStaring(g, r));
    expect(off(g, r)).toBeCloseTo(14);
    until(g, () => !isAwed(g, r));
    expect(off(g, r)).toBeCloseTo(10);
  });

  it("does not add up with a fright: the greater of the two counts", () => {
    const { g, r } = yard();
    seen(g, r);
    expect(off(g, r)).toBeCloseTo(14);
    r.spookUntil = g.tick + 100;
    expect(off(g, r)).toBeCloseTo(15);
  });

  it("is had once in a good while, with one of him or with three", () => {
    /** Ticks a badger is held up for on its way by so many of them, and the longest at a stretch. */
    const held = (n: number) => {
      const g = rich();
      for (let i = 0; i < n; i++) near(g, "peacock", ...BY);
      round(g);
      const r = bring(g, "badger", D - 300, { hp: 1000 });
      let [all, now, most] = [0, 0, 0];
      run(g, SEEN_IT * HZ - 60, () => {
        now = isStaring(g, r) ? now + 1 : 0;
        if (now) all++;
        most = Math.max(most, now);
      });
      return { all, most };
    };
    expect(held(3)).toEqual(held(1));
    expect(held(1).all).toBeLessThanOrEqual(1.8 * HZ);
    expect(held(1).all).toBeGreaterThan(HZ);
  });

  it("does not stop a boss, who takes only half as much more", () => {
    const { g, r } = yard([0, 0], "bruin");
    seen(g, r);
    expect(isStaring(g, r)).toBe(false);
    expect(aweShare(g, r)).toBeCloseTo(1.2);
    const { d } = r;
    run(g, 20);
    expect(r.d).toBeGreaterThan(d);
    const last = yard([0, 3], "bruin");
    seen(last.g, last.r);
    expect(aweShare(last.g, last.r)).toBeCloseTo(2.5);
  });

  it("only slows what is in the air", () => {
    const { g, r } = yard([0, 0], "magpie");
    const pace = r.v;
    seen(g, r);
    run(g, 5);
    expect(isStaring(g, r)).toBe(true);
    expect(r.v).toBeCloseTo(pace / 2);
  });

  it("is not for those who cannot see him: underground, dizzy, or behind the hedge", () => {
    const { g, r } = yard([0, 0], "mole");
    r.d = D - 60;
    run(g, 60);
    expect(isUnder(g, r)).toBe(true);
    expect(r.seenUntil).toBe(0);
    r.shownUntil = g.tick + 60;
    run(g, 2);
    expect(isStaring(g, r)).toBe(true);
    const next = yard([0, 0], "fox");
    next.r.d = D - 60;
    stun(next.g, next.r, 1);
    run(next.g, 40);
    expect(next.r.seenUntil).toBe(0);
    seen(next.g, next.r);
  });

  it("is over as soon as the sheepdog has them", () => {
    const { g, r } = yard();
    seen(g, r);
    const { d } = r;
    r.herd = 30;
    run(g, 10);
    expect(isStaring(g, r)).toBe(false);
    expect(r.d).toBeLessThan(d);
  });

  it("keeps a raccoon's hands to himself, and goes on past a Tom without a bite", () => {
    const g = rich();
    put(g, "peacock", ...BY);
    const { x, y } = pointAt(pathOf(0, 0), D + 10);
    const tom = put(g, "tom", x, y);
    round(g);
    const r = bring(g, "badger", D - 60, { hp: 1000 });
    until(g, () => isStaring(g, r));
    r.d = tom.d - 12;
    const { hp } = tom;
    run(g, Math.round(1.8 * HZ) - 10);
    expect(tom.hp).toBe(hp);
    until(g, () => tom.hp < hp);
  });
});

describe("where he can be seen from", () => {
  it("is not through a tree", () => {
    const map = yardOf("Old Orchard");
    const path = pathOf(map, 0);
    // Anywhere he could stand with a tree between him and a bit of the path.
    for (let d = 100; d < path.length - 60; d += 20)
      for (const t of YARDS[map].trees!) {
        const p = pointAt(path, d);
        const far = Math.hypot(p.x - t.x, p.y - t.y);
        const [x, y] = [t.x + ((t.x - p.x) / far) * (t.r + 25), t.y + ((t.y - p.y) / far) * (t.r + 25)];
        const g = rich(map);
        if (Math.hypot(p.x - x, p.y - y) > 145 || !spotFor(g, "peacock", x, y).ok) continue;
        const percy = put(g, "peacock", x, y, [1, 0]);
        if (canSee(map, percy, { lane: 0, d, ...p }) || canSee(map, percy, { lane: 0, d: d + 2, ...p })) continue;
        round(g);
        const r = bring(g, "badger", d);
        expect(Math.hypot(r.x - percy.x, r.y - percy.y)).toBeLessThan(percy.s.range);
        expect(r.seenUntil).toBe(0);
        return;
      }
    throw new Error("There is a clear view everywhere");
  });

  it("is not as far in the dark or in fog, unless there is a lantern", () => {
    const night = YARDS.findIndex((it) => it.time === "night");
    const g = rich(night);
    const percy = near(g, "peacock", 500, 300);
    expect(isDim(g)).toBe(true);
    const { range } = percy.s;
    near(g, "dot", percy.x, percy.y);
    expect(percy.s.range).toBeCloseTo(range / 0.85);

    const [map, n] = YARDS.flatMap((_, i) => upTo(30).map((round) => [i, round])).find(([i, round]) => setPieceOf(i, round) === "fog")!;
    const foggy = rich(map, { round: n - 1, sent: n - 1 });
    const him = near(foggy, "peacock", 500, 300);
    const clear = him.s.range;
    sendRound(foggy);
    expect(isOn(foggy, "fog")).toBe(true);
    expect(him.s.range).toBeCloseTo(clear * 0.85);
  });

  it("is anywhere up on the beams in the barn", () => {
    const map = yardOf("The Barn");
    const { loft } = YARDS[map];
    const path = pathOf(map, loft);
    const d = path.length * 0.5;
    const p = pointAt(path, d);
    const g = rich(map);
    near(g, "peacock", p.x, p.y);
    round(g);
    const r = bring(g, "weasel", d - 40, { lane: loft, hp: 500 });
    until(g, () => isStaring(g, r));
    expect(isFlying(g, r)).toBe(true);
    const was = r.d;
    run(g, 30);
    expect(r.d).toBe(was);
  });
});

describe("his rosettes", () => {
  it("have them stare for longer from further off, and walk on in a daze", () => {
    const { g, percy, r } = yard([3, 0]);
    expect(percy.s.range).toBeGreaterThan(FLOCK.peacock.base.range! * 1.25);
    seen(g, r);
    const from = g.tick;
    until(g, () => !isStaring(g, r));
    expect((g.tick - from) / HZ).toBeCloseTo(3, 1);
    run(g, 2);
    const slow = r.v;
    expect(isAwed(g, r)).toBe(true);
    until(g, () => r.dazeUntil <= g.tick);
    expect(g.tick - from).toBeCloseTo(8 * HZ, -1);
    run(g, 2);
    expect(slow).toBeCloseTo(r.v / 2);
  });

  it("have them take more, and for longer", () => {
    for (const [steps, share] of [[1, 1.6], [2, 1.9], [3, 2.5]] as const) {
      const { g, r } = yard([0, steps]);
      seen(g, r);
      expect(aweShare(g, r)).toBeCloseTo(share);
    }
  });
});

describe("the full show", () => {
  it("stops everybody in the yard, once each, even those who have seen him", () => {
    const { g, percy, r } = yard([2, 0]);
    seen(g, r);
    until(g, () => !isStaring(g, r));
    const far = bring(g, "fox", 150, { hp: 500 });
    const boss = bring(g, "bruin", 200);
    expect(useAbility(g, percy.id)).toBe(true);
    run(g, 2);
    expect([r, far, boss].map((it) => isStaring(g, it))).toEqual([true, true, false]);
    expect(isAwed(g, boss)).toBe(true);
    expect(isFanned(percy)).toBe(true);
    // One who comes out while it is still going on has a look too, but nobody has another.
    const late = bring(g, "fox", 160, { hp: 500 });
    run(g, 1);
    expect(isStaring(g, late)).toBe(true);
    until(g, () => ![r, far, late].some((it) => isStaring(g, it)));
    Object.assign(percy, { rest: 0, power: 0 });
    expect(useKind(g, "peacock")).toBe(false);
    expect(percy.rest).toBe(0);
    expect(tricksIn(g).map((t) => t.kind)).toEqual(["peacock"]);
  });
});

describe("the rest of the flock", () => {
  it("has a friend for him, whose quills go in deeper", () => {
    const g = rich();
    const ziggy = put(g, "ziggy", ...BY);
    const apart = ziggy.s.steady;
    const percy = near(g, "peacock", ...BY);
    expect(friendOf(g, ziggy)?.bird).toBe(percy);
    expect([apart, ziggy.s.steady]).toEqual([1, 1.5]);
  });

  it("can put a Wren on his back, for him to show off sooner", () => {
    const g = rich();
    const percy = put(g, "peacock", ...BY);
    const { every } = percy.s;
    expect(canCarry("peacock")).toBe(true);
    put(g, "wren", ...BY);
    expect(percy.s.every).toBeCloseTo(every / 1.3);
    expect(himOrHer("peacock")).toBe("him");
    expect(ABILITIES.peacock!.lasts).toBeGreaterThan(0);
  });
});

describe("saving, and selling him", () => {
  it("carries on from the middle of a show just the same", () => {
    const { g, percy, r } = yard([2, 1]);
    bring(g, "magpie", 200);
    seen(g, r);
    useAbility(g, percy.id);
    run(g, 10);
    const again = saved(g);
    g.events = [];
    run(g, 60 * 8);
    run(again, 60 * 8);
    expect(copy({ ...again, events: [] })).toEqual(copy({ ...g, events: [] }));
  });

  it("knows nothing of him in an old game, which still loads", () => {
    const g = rich();
    put(g, "henrietta", ...BY);
    round(g);
    bring(g, "fox", D - 60);
    const old = copy(g) as unknown as { raiders: Record<string, unknown>[]; towers: { s: Record<string, unknown> }[] };
    for (const r of old.raiders) for (const key of ["gazeUntil", "gazeAt", "aweUntil", "awe", "dazeUntil", "seenUntil", "gala"]) delete r[key];
    for (const b of old.towers) for (const key of ["stare", "awe", "linger", "daze", "regal", "steady"]) delete b.s[key];
    const back = saved(old as unknown as Game);
    expect(back.raiders[0]).toMatchObject({ gazeUntil: 0, awe: 0, gala: false });
    run(back, 60);
    expect(back.raiders.every((r) => Number.isFinite(r.d) && Number.isFinite(r.hp))).toBe(true);
    expect(back.towers[0].s.steady).toBe(1);
  });

  it("lets those who are staring finish, if he is sold, and puts him back as he was", () => {
    const { g, percy, r } = yard([2, 0]);
    seen(g, r);
    const { corn } = g;
    const sale = letGo(g, percy.id)!;
    expect(g.corn).toBeGreaterThan(corn);
    expect(isStaring(g, r)).toBe(true);
    step(g);
    expect(takeBack(g, sale)).toBe(true);
    expect(g.corn).toBe(corn);
    expect(g.towers[0]).toMatchObject({ kind: "peacock", up: [2, 0] });
    until(g, () => !isStaring(g, r));
  });

  it("goes along from one leg of a season to the next", () => {
    const g = newSeason([], 5);
    Object.assign(g, { corn: 1e6, scarecrow: null });
    const percy = near(g, "peacock", 500, 300, [0, 2]);
    g.phase = "won";
    const next = nextLeg(g, percy.id, 6);
    expect(next.guest).toMatchObject({ kind: "peacock", up: [0, 2] });
    for (let x = 200; x < 900 && next.guest; x += 20) for (let y = 140; y < 680 && next.guest; y += 20) settle(next, x, y);
    expect(next.towers[0]).toMatchObject({ kind: "peacock", up: [0, 2], spent: 0 });
  });
});

it("everybody who stops for him can be given wide eyes", async () => {
  const { EYES } = await import("../render/stare");
  expect(Object.keys(EYES).sort()).toEqual((Object.keys(RAIDERS) as RaiderId[]).filter((kind) => !RAIDERS[kind].boss).sort());
});
