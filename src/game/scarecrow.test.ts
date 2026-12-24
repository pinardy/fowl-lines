import { describe, expect, it } from "vitest";
import type { Game, Raider, RaiderId, Yard } from "./types";
import { canTakeBack, letGo, move, place, spotFor, takeBack } from "./birds";
import { brazierSpot } from "./braziers";
import { sendRound, step } from "./engine";
import { NEW_RAIDER, newGame } from "./fresh";
import { canMoveHim, moveHim, strawSpot } from "./moving";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { NOTICED, STOP, USED_TO, getUsedToHim, hasMagpie, isGrass, newScarecrow, placeOf, standing, startOf, stopsBy } from "./scarecrow";
import { newSeason, nextLeg } from "./season";
import { bare, bring, copy, put, rich, round, run, saved } from "./testing";
import { YARDS, nearestLane, pathOf, pointAt } from "./yards";

const yardOf = (name: string) => YARDS.findIndex((yard) => yard.name === name);
const MEADOW = yardOf("Long Meadow");
const WINTER = yardOf("Winter Yard");
const FORD = yardOf("The Ford");

/** By the first straight down in Long Meadow, and how far along the path that is level with him. */
const SPOT = { x: 906, y: 400 };
const LEVEL = nearestLane(MEADOW, SPOT.x, SPOT.y).d;
/** Before anybody would notice him there. */
const BEFORE = LEVEL - 130;

/** A round nobody else turns up to, with him in his spot. */
const withHim = (rounds = 0): Game => round(rich(MEADOW, { scarecrow: { ...standing(SPOT), rounds } }));
/** How many ticks out of so many somebody does not move at all, and how many times it comes to a stop. */
function stops(g: Game, r: Raider, ticks: number) {
  let still = 0;
  let times = 0;
  let was = false;
  run(g, ticks, () => {
    if (r.v === 0 && !was) times++;
    was = r.v === 0;
    if (was) still++;
  });
  return { still, times };
}

describe("where he starts", () => {
  it("is on the grass in every yard, near enough to a path to be noticed, with somewhere better to go", () => {
    YARDS.forEach((yard, map) => {
      const g = newGame(map);
      const { x, y } = g.scarecrow!;
      expect(isGrass(map, { x, y }), yard.name).toBe(true);
      expect(strawSpot(g, x, y).ok, yard.name).toBe(true);
      expect(stopsBy(g, { x, y }).length, yard.name).toBeGreaterThan(0);
      // In the open, and not under the hedge.
      for (const at of stopsBy(g, { x, y })) expect(at.x, yard.name).toBeLessThan(945);
    });
  });

  it("is found for a yard that does not say, whatever the yard is like", () => {
    const all = YARDS as Yard[];
    const had = all.length;
    const plain = { name: "", grade: "Easy", time: "day", corn: 1, eggs: 1, blurb: "", ponds: [], bales: [], mud: [] } as const;
    const straight: Yard["lanes"][number] = [
      [1070, 400],
      [40, 400],
    ];
    try {
      for (const yard of YARDS.slice(0, had)) all.push({ ...yard, scarecrow: undefined });
      // Water on both sides of the first half of the path; and then nothing beside it but water, and grass far off.
      all.push({ ...plain, ponds: [{ x: 1000, y: 400, rx: 420, ry: 160 }], lanes: [straight] } as unknown as Yard);
      all.push({ ...plain, ponds: [{ x: 520, y: 400, rx: 900, ry: 150 }], lanes: [straight] } as unknown as Yard);
      for (let map = had; map < all.length; map++) {
        const at = startOf(map)!;
        expect(isGrass(map, at)).toBe(true);
        expect(strawSpot(newGame(map), at.x, at.y).ok).toBe(true);
        if (map < all.length - 1) expect(stopsBy(newGame(map), at).length).toBeGreaterThan(0);
      }
      // With no grass at all there is no scarecrow, and nothing minds.
      all.push({ ...plain, ponds: [{ x: 520, y: 400, rx: 2000, ry: 2000 }], lanes: [straight] } as unknown as Yard);
      const g = newGame(all.length - 1);
      expect(g.scarecrow).toBeNull();
      sendRound(g);
      run(g, 200);
      expect(saved(g).scarecrow).toBeNull();
    } finally {
      all.length = had;
    }
  });
});

describe("raiders on foot", () => {
  it("stop short once for a moment when they first come near, and only once", () => {
    const g = withHim();
    const fox = bring(g, "fox", BEFORE, { hp: 999 });
    expect(fox.balk).toBe(0);
    const { still, times } = stops(g, fox, 8 * HZ);
    expect([still, times]).toEqual([STOP * HZ, 1]);
    expect(fox.d).toBeGreaterThan(LEVEL + NOTICED);
    // Not even if it is pushed back, and comes by again.
    fox.d = BEFORE;
    expect(stops(g, fox, 6 * HZ).times).toBe(0);
  });

  it("stop where the mark on the path says", () => {
    const g = withHim();
    const fox = bring(g, "fox", BEFORE, { hp: 999 });
    while (!fox.balk) step(g);
    const [at] = stopsBy(g, SPOT);
    expect(Math.hypot(fox.x - at.x, fox.y - at.y)).toBeLessThan(5);
  });

  it("do it on the way back as well, if they did not on the way in", () => {
    const g = withHim();
    const stoat = bring(g, "stoat", LEVEL + 130, { hp: 999 });
    stoat.loot = 1;
    expect(stops(g, stoat, 4 * HZ)).toEqual({ still: STOP * HZ, times: 1 });
    expect(stoat.d).toBeLessThan(LEVEL);
  });

  it("do not if they are bosses, or underground, or at a run", () => {
    for (const [kind, change] of [["reynard", {}], ["bruin", {}], ["mole", {}], ["fox", { dash: 1e6 }]] as [RaiderId, Partial<Raider>][]) {
      const g = withHim();
      const r = bring(g, kind, LEVEL - 40, { hp: 9999 });
      Object.assign(r, { wait: 1e6, balk: 0 }, change);
      expect(stops(g, r, 2 * HZ).times, kind).toBe(0);
      expect(r.balk, kind).toBe(0);
    }
  });

  it("see him if they are moles in a lantern's light", () => {
    const g = withHim();
    const mole = bring(g, "mole", LEVEL - 40, { hp: 999 });
    mole.shownUntil = 1e6;
    expect(stops(g, mole, 3 * HZ)).toEqual({ still: STOP * HZ, times: 1 });
  });

  it("slide past on ice, and stop when they are off it", () => {
    const ice = YARDS[WINTER].frost!.ice[0];
    const near = (d: number) => {
      const at = pointAt(pathOf(WINTER), d);
      return [66, -66].map((side) => ({ x: at.x - at.dy * side, y: at.y + at.dx * side })).find((p) => isGrass(WINTER, p))!;
    };
    // All that is near him is ice.
    const mid = near((ice.from + ice.to) / 2);
    const g = round(rich(WINTER, { scarecrow: standing(mid) }));
    expect(stopsBy(g, mid)).toEqual([]);
    const fox = bring(g, "fox", ice.from + 5, { hp: 999 });
    expect(stops(g, fox, 3 * HZ).times).toBe(0);
    // Here it ends while they are still beside him.
    const end = near(ice.to);
    const h = round(rich(WINTER, { scarecrow: standing(end) }));
    const other = bring(h, "fox", ice.to - 60, { hp: 999 });
    while (!other.balk) step(h);
    expect(other.d).toBeGreaterThan(ice.to);
    expect(other.d).toBeLessThan(ice.to + 5);
  });
});

describe("flyers", () => {
  /** How long a magpie takes to get by, how near it comes, and the furthest it jumps in a tick. */
  function pass(g: Game, change: (r: Raider) => void = () => {}) {
    const r = bring(g, "magpie", BEFORE, { hp: 999 });
    let ticks = 0;
    let nearest = Infinity;
    let jump = 0;
    while (r.d < LEVEL + 130) {
      const { x, y } = r;
      change(r);
      step(g);
      ticks++;
      nearest = Math.min(nearest, Math.hypot(r.x - SPOT.x, r.y - SPOT.y));
      jump = Math.max(jump, Math.hypot(r.x - x, r.y - y));
    }
    return { ticks, nearest, jump };
  }

  it("swing out round him without stopping, and it takes them longer", () => {
    const with_ = pass(withHim());
    const without = pass(round(rich(MEADOW)));
    expect(without.nearest).toBeLessThan(70);
    expect(with_.nearest).toBeGreaterThan(NOTICED * 0.8);
    expect(with_.ticks).toBeGreaterThan(without.ticks * 1.25);
    expect(with_.jump).toBeLessThan((RAIDERS.magpie.speed / HZ) * 1.15);
  });

  it("do not jump when they are brought down half way round", () => {
    const g = withHim();
    const { jump } = pass(g, (r) => {
      if (r.d > LEVEL) r.shownUntil = 1e6;
    });
    expect(jump).toBeLessThan((RAIDERS.magpie.speed / HZ) * 1.15);
  });

  it("are still hit by what is thrown at them there", () => {
    const g = withHim();
    put(g, "henrietta", 790, 400);
    const r = bring(g, "magpie", LEVEL - 60, { hp: 999 });
    const hits = run(g, 2 * HZ).filter((e) => e.t === "hit").length;
    expect(hits).toBeGreaterThan(1);
    expect(r.hp).toBeLessThan(999);
  });

  it("keep to the middle everywhere else, and bosses always", () => {
    const g = withHim();
    for (const [kind, d] of [["magpie", LEVEL + 400], ["fox", LEVEL], ["bruin", LEVEL]] as const) expect(placeOf(g, { ...NEW_RAIDER, kind }, d)).toEqual(pointAt(pathOf(MEADOW), d));
  });
});

describe("getting used to him", () => {
  it("takes a few rounds in one place, and then he does half as much", () => {
    const g = rich(MEADOW, { scarecrow: standing(SPOT) });
    for (let i = 1; i <= USED_TO; i++) {
      expect(hasMagpie(g.scarecrow!)).toBe(false);
      getUsedToHim(g);
    }
    expect(hasMagpie(g.scarecrow!)).toBe(true);
    const h = withHim(USED_TO);
    expect(stops(h, bring(h, "fox", BEFORE, { hp: 999 }), 8 * HZ)).toEqual({ still: (STOP * HZ) / 2, times: 1 });
    const pushed = (rounds: number) => Math.abs(placeOf(withHim(rounds), { ...NEW_RAIDER, kind: "hawk" }, LEVEL).x - pointAt(pathOf(MEADOW), LEVEL).x);
    expect(pushed(USED_TO)).toBeCloseTo(pushed(0) / 2);
  });

  it("counts rounds as they are held", () => {
    const g = newGame(MEADOW);
    sendRound(g);
    g.queue = [];
    step(g);
    expect(g.round).toBe(1);
    expect(g.scarecrow!.rounds).toBe(1);
  });

  it("is put off by moving him well away, and not by a nudge, nor by moving him and back again", () => {
    const g = rich(MEADOW, { scarecrow: { ...standing(SPOT), rounds: USED_TO } });
    expect(moveHim(g, SPOT.x + 30, SPOT.y)).toBe(true);
    expect(hasMagpie(g.scarecrow!)).toBe(true);
    expect(moveHim(g, 540, 480)).toBe(true);
    expect(hasMagpie(g.scarecrow!)).toBe(false);
    expect(moveHim(g, SPOT.x, SPOT.y)).toBe(true);
    expect(hasMagpie(g.scarecrow!)).toBe(true);
    expect(moveHim(g, 540, 480)).toBe(true);
    getUsedToHim(g);
    expect(g.scarecrow).toEqual({ ...standing({ x: 540, y: 480 }), rounds: 1 });
  });
});

describe("room for him", () => {
  it("is what a bird needs, and can only be asked for between rounds", () => {
    const g = rich(MEADOW, { scarecrow: standing(SPOT) });
    const hen = put(g, "henrietta", 540, 480);
    const { corn } = g;
    for (const [x, y] of [[640, 400], [540, 150], [540, 400], [570, 480], [20, 20]]) {
      expect(strawSpot(g, x, y).why).not.toBe("");
      expect(moveHim(g, x, y)).toBe(false);
    }
    expect(moveHim(g, 540, 480 + 42)).toBe(true);
    // Next door to where he is, he is not in his own way.
    expect(moveHim(g, 540, 480 + 50)).toBe(true);
    expect(g.corn).toBe(corn);
    expect(g.towers).toEqual([hen]);
    round(g);
    expect(canMoveHim(g)).toBe(false);
    expect(moveHim(g, SPOT.x, SPOT.y)).toBe(false);
  });

  it("is not given to birds, braziers, or birds being moved", () => {
    const g = rich(MEADOW, { scarecrow: standing(SPOT) });
    expect(spotFor(g, "henrietta", SPOT.x + 30, SPOT.y).why).toBe("The scarecrow is there");
    expect(place(g, "henrietta", SPOT.x + 30, SPOT.y)).toBeNull();
    expect(place(g, "tom", 840, SPOT.y)).not.toBeNull();
    const w = rich(WINTER, { scarecrow: standing({ x: 780, y: 330 }) });
    expect(brazierSpot(w, 780, 350)).toMatchObject({ ok: false, why: "The scarecrow is there" });
    const f = rich(FORD);
    const wet = put(f, "henrietta", 460, 520);
    f.scarecrow = standing({ x: 800, y: 500 });
    expect(move(f, wet.id, 810, 500)).toBe(false);
    expect(move(f, wet.id, 850, 500)).toBe(true);
    // He keeps out of the flood himself.
    expect(strawSpot(f, 460, 520)).toMatchObject({ ok: false, why: "That floods" });
  });

  it("stops a sale being undone, if he has been put where she was", () => {
    const g = rich(MEADOW, { scarecrow: standing(SPOT) });
    const sold = letGo(g, put(g, "henrietta", 540, 480).id)!;
    expect(canTakeBack(g, sold)).toBe(true);
    moveHim(g, 560, 480);
    expect(canTakeBack(g, sold)).toBe(false);
    expect(takeBack(g, sold)).toBe(false);
    moveHim(g, SPOT.x, SPOT.y);
    expect(takeBack(g, sold)).toBe(true);
  });
});

describe("a saved game", () => {
  /** As it would have been written down before there was a scarecrow. */
  function old(g: Game): Game {
    const kept = copy(g) as Partial<Game>;
    delete kept.scarecrow;
    for (const r of kept.raiders!) delete (r as Partial<Raider>).balk;
    return kept as Game;
  }

  it("keeps him where he is", () => {
    const g = withHim(3);
    const fox = bring(g, "fox", BEFORE);
    while (!fox.balk) step(g);
    expect(saved(g)).toEqual({ ...copy(g), events: [] });
  });

  it("from before there was one has him where he starts, and nothing else is different, even in the middle of a round", () => {
    YARDS.forEach((_, map) => {
      const g = rich(map);
      let hen = null;
      for (let y = 700; !hen; y -= 20) hen = place(g, "henrietta", 300, y);
      sendRound(g);
      run(g, 5 * HZ);
      const back = revive(old(g));
      expect(back.scarecrow).toEqual(standing(startOf(map)!));
      expect({ ...back, scarecrow: null }).toEqual({ ...copy(g), events: [] });
      expect(back.towers[0].id).toBe(hen.id);
      run(back, HZ);
    });
  });

  it("has him as near as there is room if somebody is standing there, or has a nest there", () => {
    const start = startOf(MEADOW)!;
    const g = round(rich(MEADOW));
    const hen = put(g, "henrietta", start.x, start.y);
    const near = (h: Game) => {
      const { x, y } = h.scarecrow!;
      const gap = Math.hypot(x - start.x, y - start.y);
      expect(gap).toBeGreaterThanOrEqual(42);
      expect(gap).toBeLessThan(60);
      expect(strawSpot(h, x, y).ok).toBe(true);
    };
    near(revive(old(g)));
    const raccoon = bring(g, "raccoon", 900);
    raccoon.bird = hen;
    g.towers = [];
    near(revive(old(g)));
  });
});

describe("him and everything else in the yards", () => {
  it("is nothing to whoever is up on the beams, and there is no mark up there", () => {
    const map = yardOf("The Barn");
    const g = round(bare(map));
    const loft = YARDS[map].loft!;
    const r = bring(g, "fox", 300, { lane: loft });
    g.scarecrow = standing({ x: r.x, y: r.y + 64 });
    run(g, 60);
    expect(r.balk).toBe(0);
    for (const at of stopsBy(g, g.scarecrow)) expect(nearestLane(map, at.x, at.y).gap).toBeLessThan(1);
  });

  it("is gone round by a rook with her beak full, and stops a hedgehog", () => {
    const g = round(bare());
    const at = pointAt(pathOf(0, 0), 500);
    g.scarecrow = standing({ x: at.x - at.dy * 66, y: at.y + at.dx * 66 });
    const rook = bring(g, "rook", 500, { hp: 1e6 });
    rook.beak = 20;
    run(g, 1);
    expect(Math.hypot(rook.x - g.scarecrow.x, rook.y - g.scarecrow.y)).toBeGreaterThan(70);
    const hog = bring(g, "hedgehog", 500, { hp: 1e6 });
    run(g, 2);
    expect(hog.balk).toBeGreaterThan(0);
  });

  it("keeps out of the way of the gate", () => {
    const map = yardOf("Crossroads");
    const { x, y } = YARDS[map].gate!;
    expect(isGrass(map, { x: x - 6, y: y + 4 })).toBe(false);
    expect(strawSpot(newGame(map), x, y).ok).toBe(false);
  });

  it("is a new one in every leg of a season, whom nobody is used to", () => {
    const g = newSeason([], 3);
    g.scarecrow!.rounds = 9;
    g.phase = "won";
    const next = nextLeg(g, 0, 4);
    expect(next.scarecrow).toEqual(newScarecrow(next.map));
  });
});
