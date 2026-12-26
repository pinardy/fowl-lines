import { describe, expect, it } from "vitest";
import type { Game, KitId } from "./types";
import { canTakeBack, letGo, move, spotFor, takeBack } from "./birds";
import { sendRound, step } from "./engine";
import { newField, setFences } from "./fencing";
import { onBale } from "./ground";
import { FIRST_THINGS, THINGS_EVERY, nextThing, putThing, takeUp, thingAt, thingsLeft, tryThing } from "./kit";
import { ACROSS, DOWN, FENCES, KIT, fenceBetween, fieldWith, kitIn, postAt } from "./openfield";
import { bring, copy, put, run, saved, until } from "./testing";
import { AIR, BACK_WAY, OPEN_WAY, SHUT_WAY, alongWay } from "./twoways";
import { RESTS, canSwing, swingWicket } from "./wicket";
import { YARDS, nearestOn, pathOf, pathsOf, pointAt } from "./yards";

const down = (col: number, row: number, n: number) => Array.from({ length: n }, (_, i) => fenceBetween([col, row + i], [col, row + i + 1]));
/** The middle of a square, and the middle between a post and the one below it. */
const square = (col: number, row: number) => ({ x: postAt([col, row]).x + ACROSS / 2, y: postAt([col, row]).y + DOWN / 2 });
const below = (col: number, row: number) => ({ x: postAt([col, row]).x, y: postAt([col, row]).y + DOWN / 2 });

const field = (round = 18, change: Partial<Game> = {}): Game => ({ ...newField(), scarecrow: null, corn: 1e6, round, sent: round, ...change });
/** One with a line of fences down it, and a gate in that where they would go straight through. */
function gated(round = 18): Game {
  const g = field(round);
  expect(setFences(g, down(5, 0, 4), true)).toBe(true);
  expect(putThing(g, "gate", below(5, 1))).toBe(true);
  return g;
}
const laneLong = (g: Game, lane: number) => pathOf(g.map, lane).length;
/** The same, with a round going on that nobody comes in. */
function going(g: Game): Game {
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
  return g;
}

describe("what there is to put down besides fences", () => {
  it("is one lot for all of it, with one more every few rounds, and costs nothing", () => {
    const g = field(0, { corn: 0 });
    expect(thingsLeft(g)).toBe(FIRST_THINGS);
    for (let i = 0; i < FIRST_THINGS; i++) expect(putThing(g, "pond", square(1 + i, 0))).toBe(true);
    for (const kind of KIT) expect(tryThing(g, kind, square(4, 3)).why).toBe("None left");
    expect(g.corn).toBe(0);
    expect(nextThing(g)).toBe(THINGS_EVERY);
    g.round = g.sent = THINGS_EVERY;
    expect(thingsLeft(g)).toBe(1);
    expect(nextThing(g)).toBe(THINGS_EVERY * 2);
  });

  it("is there to be put down again once it is taken up, and everything is as it was", () => {
    const g = gated();
    const before = copy(g);
    for (const [kind, at] of [["pond", square(3, 1)], ["hay", square(2, 0)], ["mud", pointAt(pathOf(g.map), 400)]] as const) {
      const left = thingsLeft(g);
      expect(putThing(g, kind, at)).toBe(true);
      expect(thingsLeft(g)).toBe(left - 1);
      expect(takeUp(g, g.kit.find((k) => k.kind === kind)!)).toBe(true);
      expect(copy(g)).toEqual(before);
    }
  });

  it("is only shown until it is done, and only done between rounds", () => {
    const g = gated();
    const before = copy(g);
    expect(tryThing(g, "pond", square(3, 1)).why).toBe("");
    expect(copy(g)).toEqual(before);
    going(g);
    expect(tryThing(g, "pond", square(3, 1)).why).toBe("Not during a round");
    expect(putThing(g, "pond", square(3, 1))).toBe(false);
    expect(takeUp(g, g.kit[0])).toBe(false);
  });

  it("is found under a finger, and moved from there", () => {
    const g = field();
    putThing(g, "hay", { x: 300, y: 560 });
    const hay = thingAt(g, { x: 310, y: 565 })!;
    expect(hay.kind).toBe("hay");
    expect(thingAt(g, { x: 500, y: 600 })).toBeNull();
    const left = thingsLeft(g);
    expect(putThing(g, "hay", { x: 700, y: 560 }, hay)).toBe(true);
    expect(g.kit).toEqual([{ kind: "hay", x: 700, y: 560 }]);
    expect(thingsLeft(g)).toBe(left);
  });
});

describe("where it can go", () => {
  it("is not on a bird, on the scarecrow, or on anything else that is down", () => {
    const g = field(18);
    const hen = put(g, "henrietta", 260, 530);
    expect(tryThing(g, "hay", hen).why).toBe("Henrietta is there");
    expect(tryThing(g, "pond", hen).bird).toBe(hen);
    g.scarecrow = { ...newField().scarecrow!, x: 700, y: 560 };
    expect(tryThing(g, "hay", g.scarecrow).why).toBe("The scarecrow is there");
    putThing(g, "hay", { x: 500, y: 600 });
    expect(tryThing(g, "hay", { x: 500, y: 600 }).why).toBe("There is hay there");
    expect(tryThing(g, "pond", { x: 500, y: 600 }).why).toBe("Hay is in the way");
    const wet = YARDS[g.map].ponds[0];
    expect(tryThing(g, "pond", wet).why).toBe("There is a pond there");
    expect(tryThing(g, "hay", wet).why).toBe("Not in the pond");
    const mid = pointAt(pathOf(g.map), 400);
    expect(putThing(g, "mud", mid)).toBe(true);
    expect(tryThing(g, "mud", mid).why).toBe("There is mud there");
    expect(tryThing(g, "mud", { x: 500, y: 690 }).why).toBe("Mud goes on the path");
  });

  it("always leaves a way through to the henhouse, whatever is tried", () => {
    const g = field(200);
    let q = 11;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 160; i++) {
      const at = { x: 71 + rnd() * 880, y: 60 + rnd() * 660 };
      if (rnd() < 0.5) setFences(g, [Math.floor(rnd() * FENCES)], rnd() < 0.8);
      else if (rnd() < 0.2 && g.kit.length) takeUp(g, g.kit[Math.floor(rnd() * g.kit.length)]);
      else putThing(g, KIT[Math.floor(rnd() * KIT.length)], at);
      for (const [lane, path] of pathsOf(g.map).entries()) {
        if (lane === AIR) continue;
        expect(path.length).toBeGreaterThan(880);
        for (const p of YARDS[g.map].ponds) for (let j = 0; j < path.n; j += 6) expect(((path.xs[j] - p.x) / p.rx) ** 2 + ((path.ys[j] - p.y) / p.ry) ** 2).toBeGreaterThan(1);
      }
      expect(YARDS[g.map].ponds).toHaveLength(1 + g.kit.filter((k) => k.kind === "pond").length);
      expect(g.kit.filter((k) => k.kind === "gate").length).toBeLessThan(2);
      // Each patch is on the path that there is now.
      for (const k of g.kit) if (k.kind === "mud") expect(Math.min(...pathsOf(g.map).map((path) => nearestOn(path, k.x, k.y).gap))).toBeLessThan(5);
    }
  }, 30000);
});

describe("what each is for", () => {
  it("is a pond that Puddles can swim in and raiders go round", () => {
    const g = field();
    const at = square(4, 1);
    expect(nearestOn(pathOf(g.map), at.x, at.y).gap).toBeLessThan(50);
    expect(spotFor(g, "puddles", at.x, at.y).ok).toBe(false);
    expect(putThing(g, "pond", at)).toBe(true);
    expect(nearestOn(pathOf(g.map), at.x, at.y).gap).toBeGreaterThan(55);
    put(g, "puddles", at.x, at.y);
    // It cannot be taken from under her.
    expect(takeUp(g, g.kit[0])).toBe(false);
    const sold = letGo(g, g.towers[0].id)!;
    expect(takeUp(g, g.kit[0])).toBe(true);
    // And if it is gone, there is no having her back until it is there again.
    expect(canTakeBack(g, sold)).toBe(false);
    expect(takeBack(g, sold)).toBe(false);
  });

  it("is a bale that a bird reaches further from", () => {
    const g = field();
    putThing(g, "hay", { x: 300, y: 560 });
    const hen = put(g, "henrietta", 500, 600);
    const { range } = hen.s;
    expect(move(g, hen.id, 306, 556)).toBe(true);
    expect(onBale(g.map, hen)).toBe(true);
    expect(hen.s.range).toBeCloseTo(range * 1.2, 3);
    expect(takeUp(g, g.kit[0])).toBe(true);
    expect(hen.s.range).toBeCloseTo(range, 3);
  });

  it("is mud that slows whoever walks through it, and goes along with the path", () => {
    const quick = going(field());
    const slow = field();
    const at = pointAt(pathOf(slow.map), 400);
    putThing(slow, "mud", at);
    going(slow);
    const [a, b] = [quick, slow].map((g) => bring(g, "fox", 380));
    run(quick, 20);
    run(slow, 20);
    expect(b.d).toBeLessThan(a.d - 3);
    const g = field();
    putThing(g, "mud", at);
    setFences(g, down(5, 0, 4), true);
    expect(nearestOn(pathOf(g.map), g.kit[0].x, g.kit[0].y).gap).toBeLessThan(5);
    expect(g.kit[0]).not.toMatchObject(at);
  });
});

describe("the gate", () => {
  it("can be taken up with the corn cart still on its way in through it", () => {
    const g = gated(7);
    expect(swingWicket(g)).toBe(true);
    sendRound(g);
    expect(g.cart).not.toBeNull();
    run(g, 60);
    expect(g.cart!.lane).toBe(OPEN_WAY);
    // The round is over before the cart is home.
    Object.assign(g, { queue: [], raiders: [] });
    until(g, () => g.phase === "build", 10);
    expect(g.cart).not.toBeNull();
    const { x, y } = g.cart!;
    const { corn } = g;
    expect(takeUp(g, g.kit[0])).toBe(true);
    step(g);
    expect(pathsOf(g.map)[g.cart!.lane]).toBeDefined();
    expect(Math.hypot(g.cart!.x - x, g.cart!.y - y)).toBeLessThan(120);
    until(g, () => !g.cart);
    expect(g.corn).toBeGreaterThan(corn);
  });

  it("stands in for a fence, and gives that back", () => {
    const g = field();
    setFences(g, down(5, 0, 4), true);
    expect(putThing(g, "gate", below(5, 1))).toBe(true);
    expect(g.fences).toHaveLength(3);
    // There is only the one: another is the same one moved.
    expect(putThing(g, "gate", below(5, 2))).toBe(true);
    expect(g.kit.filter((k) => k.kind === "gate")).toHaveLength(1);
  });

  it("makes the way shorter open, and shut is as good as a fence", () => {
    const plain = field();
    setFences(plain, down(5, 0, 4), true);
    const g = gated();
    expect(laneLong(g, SHUT_WAY)).toBe(laneLong(plain, 0));
    expect(laneLong(g, OPEN_WAY)).toBeLessThan(laneLong(g, SHUT_WAY));
  });

  it("sends whoever comes the way it is", () => {
    for (const open of [false, true]) {
      const g = gated();
      if (open) expect(swingWicket(g)).toBe(true);
      going(g);
      const r = bring(g, "fox", 30);
      until(g, () => r.d > YARDS[g.map].wicket!.ways!.at + 20);
      expect(r.lane).toBe(open ? OPEN_WAY : SHUT_WAY);
    }
  });

  it("turns back whoever it is shut on, once, and without a jump", () => {
    const g = gated();
    swingWicket(g);
    going(g);
    const { at, gate } = YARDS[g.map].wicket!.ways!;
    const r = bring(g, "fox", at + 10, { lane: 0, hp: 1e6 });
    Object.assign(r, { lane: OPEN_WAY, d: gate - 60 });
    step(g);
    expect(swingWicket(g)).toBe(true);
    let was = { x: r.x, y: r.y };
    step(g);
    expect(r.lane).toBe(BACK_WAY);
    const lanes = new Set<number>();
    until(g, () => {
      expect(Math.hypot(r.x - was.x, r.y - was.y)).toBeLessThan(12);
      was = { x: r.x, y: r.y };
      lanes.add(r.lane);
      return r.lane === SHUT_WAY;
    });
    expect([...lanes]).toEqual([BACK_WAY, SHUT_WAY]);
    // Open again, it makes no difference to one who is past where the ways part.
    g.wicket.rest = 0;
    expect(swingWicket(g)).toBe(true);
    until(g, () => r.d > at + 120);
    expect(r.lane).toBe(SHUT_WAY);
  });

  it("does not stop a boss", () => {
    const g = gated();
    swingWicket(g);
    going(g);
    const boss = bring(g, "bruin", 30, { hp: 1e6 });
    Object.assign(boss, { lane: OPEN_WAY, d: YARDS[g.map].wicket!.ways!.gate - 60 });
    swingWicket(g);
    run(g, 5);
    expect(boss.lane).toBe(OPEN_WAY);
  });

  it("does not stop who is through already, or flies", () => {
    const g = gated();
    swingWicket(g);
    going(g);
    const { gate } = YARDS[g.map].wicket!.ways!;
    const fox = bring(g, "fox", 30, { hp: 1e6 });
    Object.assign(fox, { lane: OPEN_WAY, d: gate + 30 });
    const bird = bring(g, "magpie", 200, { lane: AIR, hp: 1e6 });
    swingWicket(g);
    run(g, 5);
    expect([fox.lane, bird.lane]).toEqual([OPEN_WAY, AIR]);
  });

  it("rests after it is swung in a round, and not between them", () => {
    const g = gated();
    expect(swingWicket(g) && swingWicket(g)).toBe(true);
    going(g);
    expect(swingWicket(g)).toBe(true);
    expect(canSwing(g) || swingWicket(g)).toBe(false);
    run(g, RESTS - 1);
    expect(canSwing(g)).toBe(false);
    run(g, 1);
    expect(canSwing(g)).toBe(true);
    expect(swingWicket(field())).toBe(false);
  });

  it("has a place on one way be the same place on another", () => {
    const g = gated();
    for (const from of [SHUT_WAY, OPEN_WAY, BACK_WAY])
      for (const to of [SHUT_WAY, OPEN_WAY, BACK_WAY])
        for (let d = 0; d < laneLong(g, from); d += 28) {
          const there = alongWay(g.map, to, { lane: from, d }, d);
          if (Number.isNaN(there)) continue;
          const [p, q] = [pointAt(pathOf(g.map, from), d), pointAt(pathOf(g.map, to), there)];
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeLessThan(7);
        }
  });
});

describe("a field with all of it, written down", () => {
  const laid = (): Game => {
    const g = gated();
    const all: [KitId, { x: number; y: number }][] = [["pond", square(3, 1)], ["hay", { x: 300, y: 260 }], ["mud", pointAt(pathOf(g.map), 700)]];
    for (const [kind, at] of all) expect(putThing(g, kind, at)).toBe(true);
    return g;
  };

  it("is laid out again just as it was, whatever number it had", () => {
    const g = laid();
    swingWicket(g);
    g.events = [];
    const { map: had, ...rest } = copy(g);
    const yard = copy(YARDS[had]);
    // Enough others that its number is somebody else's by now.
    for (let i = 0; i < 60; i++) fieldWith([i]);
    const { map, ...back } = saved({ ...rest, map: had } as Game);
    expect(back).toEqual(rest);
    expect(copy({ ...YARDS[map], name: "" })).toEqual({ ...yard, name: "" });
    expect(kitIn(map)).toEqual(g.kit);
  });

  it("goes on in the middle of a round just as it would have", () => {
    const g = laid();
    put(g, "henrietta", 300, 260, [2, 0]);
    swingWicket(g);
    sendRound(g);
    run(g, 500);
    swingWicket(g);
    run(g, 60);
    const back = saved(g);
    for (const one of [g, back]) {
      one.events = [];
      run(one, 900);
    }
    expect({ ...copy(back), map: 0, events: [] }).toEqual({ ...copy(g), map: 0, events: [] });
  });

  it("does not trouble one from before there was any of it", () => {
    const g = field(4);
    setFences(g, down(5, 0, 4), true);
    const { kit, wicket, ...old } = copy(g);
    const back = saved(old as Game);
    expect([back.kit, back.wicket]).toEqual([kit, wicket]);
    expect(pathOf(back.map).length).toBe(pathOf(g.map).length);
    expect(thingsLeft(back)).toBe(FIRST_THINGS + 1);
  });
});
