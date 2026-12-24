import { describe, expect, it } from "vitest";
import type { Game, GameEvent, Raider } from "./types";
import { pickTarget } from "./aim";
import { setAim } from "./birds";
import { blast, crow, hurt, shove } from "./blows";
import { BELLY, CURLED_FOR, MOST_CURLS, OVER_FOR, PEEKS_FOR, SPINES, isCurled, isHuddled, isOver } from "./hedgehog";
import { newGame } from "./fresh";
import { plightOf } from "./plight";
import { kindsIn } from "./rounds";
import { ROUNDS, YARDS } from "./yards";
import { bring, copy, put, rich, round, run, saved } from "./testing";

const names = (all: readonly GameEvent[]) => all.map((e) => e.t);
const near = (n: number) => ({ air: true, under: true, from: n });

/** A yard with a round on and a hedgehog in it, who can take a good deal. */
function yard({ d = 500, hp = 1000 } = {}): { g: Game; r: Raider } {
  const g = round(rich());
  const r = bring(g, "hedgehog", d, { hp });
  g.events = [];
  return { g, r };
}

describe("the hedgehog", () => {
  it("rolls up when he is hurt, stays where he is, and then goes on", () => {
    const { g, r } = yard();
    hurt(g, r, 10);
    expect(r.hp).toBe(990);
    expect(names(g.events)).toEqual(["curled"]);
    expect(isCurled(g, r)).toBe(true);
    expect(plightOf(g, r)).toEqual(["curled"]);
    const { d } = r;
    run(g, CURLED_FOR - 1);
    expect(r.d).toBe(d);
    run(g, 60);
    expect(isHuddled(g, r)).toBe(false);
    expect(r.d).toBeGreaterThan(d);
  });

  it("is hardly hurt by what is thrown at a ball, but bees and fire get in under the spines", () => {
    const { g, r } = yard();
    hurt(g, r, 10);
    hurt(g, r, 10);
    expect(r.hp).toBeCloseTo(990 - 10 * SPINES);
    hurt(g, r, 10, { through: true });
    expect(r.hp).toBeCloseTo(990 - 20 * SPINES);
    hurt(g, r, 10, { through: true, under: true });
    expect(r.hp).toBeCloseTo(980 - 20 * SPINES);
    // No quill gets by, either, but one that is alight burns him all the same.
    Object.assign(r, { burn: 5, burnUntil: g.tick + 60 });
    const before = r.hp;
    run(g, 60);
    expect(r.hp).toBeCloseTo(before - 5);
  });

  it("is knocked on to his back by a push, a crow or a blast, and is easier to hurt there", () => {
    const over: ((g: Game, r: Raider) => void)[] = [
      (g, r) => shove(g, r, 20),
      (g, r) => blast(g, r.x, r.y, 40, 0, near(0)),
      (g, r) => {
        const rusty = put(g, "rusty", 700, 300);
        Object.assign(r, { x: rusty.x + 20, y: rusty.y });
        crow(g, rusty, 200, 20);
      },
    ];
    for (const knock of over) {
      const { g, r } = yard();
      hurt(g, r, 10);
      run(g, 10);
      knock(g, r);
      expect(names(g.events)).toContain("tipped");
      expect([isCurled(g, r), isOver(g, r)]).toEqual([false, true]);
      expect(plightOf(g, r)).toContain("over");
      const { hp, d } = r;
      hurt(g, r, 10);
      expect(r.hp).toBe(hp - 10 * BELLY);
      // He cannot roll up again from there.
      expect(isCurled(g, r)).toBe(false);
      run(g, OVER_FOR - 2);
      expect(r.d).toBe(d);
      run(g, 60);
      expect(r.d).toBeGreaterThan(d);
    }
  });

  it("is on his back before a blast hurts him, and is not knocked over by the blow that made him roll up", () => {
    const { g, r } = yard();
    blast(g, r.x, r.y, 40, 10, near(0));
    shove(g, r, 10);
    expect([r.hp, isCurled(g, r)]).toEqual([990, true]);
    run(g, 5);
    blast(g, r.x, r.y, 40, 10, near(0));
    expect([r.hp, isOver(g, r)]).toEqual([990 - 10 * BELLY, true]);
  });

  it("takes a while before he rolls up again, and only does it so many times", () => {
    const { g, r } = yard({ hp: 1e5 });
    let curled = 0;
    let still = 0;
    for (let i = 0; i < 60 * 40 && r.d < 1500; i++) {
      hurt(g, r, 1);
      const was = r.d;
      run(g, 1);
      if (r.d === was) still++;
      curled += names(g.events).filter((t) => t === "curled").length;
      g.events = [];
    }
    expect(curled).toBe(MOST_CURLS);
    expect(still).toBeLessThanOrEqual(MOST_CURLS * CURLED_FOR);
    expect(PEEKS_FOR).toBeGreaterThan(CURLED_FOR);
  });

  it("does not roll up while he is seeing stars, and nobody else rolls up at all", () => {
    const { g, r } = yard();
    r.stunUntil = g.tick + 60;
    hurt(g, r, 1);
    expect(isCurled(g, r)).toBe(false);
    const fox = bring(g, "fox", 400, { hp: 100 });
    hurt(g, fox, 1);
    expect(isCurled(g, fox)).toBe(false);
  });

  it("is left alone by the birds for as long as there is anybody else, except by Duke", () => {
    const { g, r } = yard({ d: 520 });
    const fox = bring(g, "fox", 440, { hp: 1000 });
    // Bigger than all the rest and in front as well, so by rights he is the one.
    r.hp = r.max = 5000;
    const birds = (["ziggy", "clover", "goose", "duke"] as const).map((kind, i) => put(g, kind, 680 + (i % 2) * 80, 270 + (i >> 1) * 90));
    for (const b of birds) b.s.range = 1000;
    for (const aim of ["first", "strong"] as const) {
      for (const b of birds) setAim(g, b.id, aim);
      r.curlUntil = 0;
      expect(birds.map((b) => pickTarget(g, b)?.kind)).toEqual(birds.map(() => "hedgehog"));
      r.curlUntil = g.tick + CURLED_FOR;
      expect(birds.map((b) => pickTarget(g, b)?.kind)).toEqual(["fox", "fox", "fox", "hedgehog"]);
    }
    g.raiders = g.raiders.filter((one) => one !== fox);
    expect(birds.map((b) => pickTarget(g, b)?.kind)).toEqual(birds.map(() => "hedgehog"));
  });

  it("is let go of by Mabel if there is somebody she would sooner have", () => {
    const { g, r } = yard({ d: 520 });
    const goose = put(g, "goose", 700, 330);
    goose.s = { ...goose.s, range: 2000, dmg: 0 };
    run(g, 240);
    expect(goose.out).toMatchObject({ prey: r.id, held: true });
    const fox = bring(g, "fox", 430, { hp: 1000 });
    r.curlUntil = g.tick + 600;
    run(g, 2);
    expect(goose.out?.prey).toBe(fox.id);
    g.raiders = g.raiders.filter((one) => one !== fox);
    run(g, 120);
    expect(goose.out).toMatchObject({ prey: r.id, held: true });
  });

  it("does not bite Tom from inside a ball", () => {
    const { g, r } = yard();
    const tom = put(g, "tom", 840, 400);
    r.d = tom.d - 12;
    r.lane = tom.lane;
    r.curlUntil = g.tick + 200;
    const { hp } = tom;
    run(g, 190);
    expect(tom.hp).toBe(hp);
    run(g, 120);
    expect(tom.hp).toBeLessThan(hp);
  });

  it("can be written down as a ball, and comes back from before there were any", () => {
    const { g, r } = yard();
    hurt(g, r, 10);
    run(g, 20);
    const again = saved(g);
    for (const one of [g, again]) run(one, 300);
    expect({ ...again, events: [] }).toEqual({ ...g, events: [] });
    const old = copy(newGame(0));
    old.raiders = [copy(r)];
    for (const key of ["curlUntil", "overUntil", "curls", "beak"] as const) delete (old.raiders[0] as Partial<Raider>)[key];
    expect(saved(old).raiders[0]).toMatchObject({ curlUntil: 0, overUntil: 0, curls: 0, beak: 0 });
  });

  it("sleeps through the winter", () => {
    YARDS.forEach((yard, map) => {
      if (yard.frost) for (let n = 1; n <= ROUNDS + 30; n++) expect(kindsIn(map, n)).not.toContain("hedgehog");
    });
  });
});
