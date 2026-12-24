import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, Raider, RaiderId, RuleId } from "./types";
import { canAim, pickTarget } from "./aim";
import { canMove, move, moveSpot, place, sell, spotFor, upgrade } from "./birds";
import { sendEarly, sendRound, step } from "./engine";
import { FLOCK } from "./flock";
import { newGame } from "./fresh";
import { BOSS_MUD, MUD } from "./ground";
import { roundsOut } from "./overlap";
import { RAIDERS } from "./raiders";
import { statsAt } from "./restat";
import { revive } from "./revive";
import { BOSS_WADE, PADDLE, RAIN_EVERY, SOAKED, WADE, atRisk, fordsOf, inFlood, isAfloat, isUp, isWading, onBank, rainsIn, rainsNext, riverOf, wetShare } from "./river";
import { HZ } from "./rounds";
import { setPieceOf } from "./setpieces";
import { throwAt } from "./shots";
import { nightFlight } from "./sorties";
import { canSee, inTree, isClear, needsSight, outlook, stopAt, treeAhead } from "./trees";
import { useAbility } from "./tricks";
import { BIRD_ROOM, BOUNDS, PATH_HALF, ROUNDS, YARDS, nearestLane, pathOf, pathsOf, pointAt } from "./yards";
import { CROWN } from "../render/trees";

const ORCHARD = YARDS.findIndex((yard) => yard.trees);
const FORD = YARDS.findIndex((yard) => yard.river);
const rich = (map: number, rules: RuleId[] = []): Game => ({ ...newGame(map, rules), corn: 999999 });
const copy = (g: Game): Game => JSON.parse(JSON.stringify(g));

function put(g: Game, kind: FlockId, x: number, y: number): Bird {
  const b = place(g, kind, x, y);
  if (!b) throw new Error(`${kind} cannot go at ${x}, ${y}: ${spotFor(g, kind, x, y).why}`);
  return b;
}

/** Raiders already some way along the path, in a round of nobody else, and in no hurry. */
function standing(g: Game, ...them: [RaiderId, number][]): Raider[] {
  if (g.phase !== "wave") sendRound(g);
  g.queue = them.map(([kind]) => ({ kind, at: g.tick + 1, round: g.sent, lane: 0 }));
  const had = g.raiders.length;
  step(g);
  const fresh = g.raiders.slice(had);
  fresh.forEach((r, i) => {
    r.d = them[i][1];
    const at = pointAt(pathOf(g.map), r.d);
    Object.assign(r, { x: at.x, y: at.y, v: 0, hp: 9999, max: 9999, stunUntil: g.tick + 99999 });
  });
  return fresh;
}

/** The places along the path in reach of a bird, and whether she can see each of them. */
function reachable(g: Game, b: Bird) {
  const path = pathOf(g.map);
  const out: { d: number; seen: boolean }[] = [];
  for (let d = 0; d < path.length; d += 4) {
    const at = pointAt(path, d);
    if (Math.hypot(at.x - b.x, at.y - b.y) < b.s.range - 1) out.push({ d, seen: isClear(g.map, b, at) });
  }
  return out;
}
/** Well inside a stretch she can or cannot see. */
const deep = (all: { d: number; seen: boolean }[], seen: boolean) =>
  all.find((p) => p.seen === seen && [-12, -8, 8, 12].every((by) => all.some((q) => q.d === p.d + by && q.seen === seen)))!.d;

// Close up to the first tree, which is between her and the far leg of the path.
const SPOT = [702, 290] as const;

describe("the trees of an orchard", () => {
  const trees = YARDS[ORCHARD].trees!;

  it("are clear of the path, the ponds, the bales and each other, and none hides who is on the path", () => {
    const { ponds, bales } = YARDS[ORCHARD];
    for (const t of trees) {
      expect(nearestLane(ORCHARD, t.x, t.y).gap).toBeGreaterThan(PATH_HALF + t.r + 6);
      for (const p of ponds) expect(((t.x - p.x) / (p.rx + t.r)) ** 2 + ((t.y - p.y) / (p.ry + t.r)) ** 2).toBeGreaterThan(1);
      for (const b of bales) expect(spotFor(newGame(ORCHARD), "henrietta", b.x, b.y)).toMatchObject({ ok: true, x: b.x, y: b.y });
      for (const other of trees) if (other !== t) expect(Math.hypot(other.x - t.x, other.y - t.y)).toBeGreaterThan((t.r + other.r) * 1.5);
      // The whole of the crown, against the feet of anybody walking down the middle of the path.
      for (const path of pathsOf(ORCHARD))
        path.xs.forEach((x, i) => {
          const y = path.ys[i];
          if (Math.abs(x - t.x) < t.r * CROWN.side + 20) expect(y < t.y - t.r * CROWN.up - 12 || y > t.y).toBe(true);
        });
    }
  });

  it("cannot be stood in", () => {
    const g = rich(ORCHARD);
    for (const t of trees) {
      for (const kind of ["henrietta", "duke", "pepper"] as FlockId[]) expect(spotFor(g, kind, t.x, t.y).ok).toBe(false);
      expect(spotFor(g, "pip", t.x + t.r, t.y).ok).toBe(false);
      expect(inTree(ORCHARD, t.x + t.r + BIRD_ROOM + 1, t.y)).toBe(false);
    }
    expect(spotFor(g, "henrietta", trees[0].x, trees[0].y).why).toBe("Not in a tree");
  });

  it("measure up on the ground", () => {
    const [t] = trees;
    expect(treeAhead(ORCHARD, { x: t.x - 80, y: t.y }, 1, 0)).toBeCloseTo(80 - t.r);
    expect(treeAhead(ORCHARD, { x: t.x - 80, y: t.y + t.r + 1 }, 1, 0)).toBeGreaterThan(80);
    expect(isClear(ORCHARD, { x: t.x - 60, y: t.y }, { x: t.x + 60, y: t.y })).toBe(false);
    expect(isClear(ORCHARD, { x: t.x - 60, y: t.y }, { x: t.x - 40, y: t.y })).toBe(true);
    expect(isClear(0, { x: 100, y: 100 }, { x: 900, y: 600 })).toBe(true);
    expect(stopAt(0, { x: 100, y: 100 }, 0, 9, 99)).toBeUndefined();
  });

  it("leave every bird who throws something to throw at", () => {
    // Nowhere within reach of the path is so shut in that she would never do anything.
    for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 26)
      for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 26) {
        const g = rich(ORCHARD);
        if (nearestLane(ORCHARD, x, y).gap > 70 || !spotFor(g, "henrietta", x, y).ok) continue;
        const all = reachable(g, put(g, "henrietta", x, y));
        expect(all.filter((p) => p.seen).length).toBeGreaterThan(all.length * 0.35);
      }
  });

  it("hide walkers from a bird behind them, and nothing that flies", () => {
    const g = rich(ORCHARD);
    const b = put(g, "ziggy", ...SPOT);
    const all = reachable(g, b);
    const [hidden, open] = [deep(all, false), deep(all, true)];
    const [fox] = standing(g, ["fox", hidden]);
    expect(canSee(ORCHARD, b, fox)).toBe(false);
    expect(pickTarget(g, b)).toBeNull();
    const [magpie] = standing(g, ["magpie", hidden]);
    expect(pickTarget(g, b)).toBe(magpie);
    // Brought down, it is as hard to see as anybody.
    magpie.shownUntil = g.tick + 999;
    expect(pickTarget(g, b)).toBeNull();
    const [plain] = standing(g, ["fox", open]);
    expect(pickTarget(g, b)).toBe(plain);
  });

  it("are looked at again when she is somewhere else, and kept off her record", () => {
    const g = rich(ORCHARD);
    const b = put(g, "henrietta", ...SPOT);
    upgrade(g, b.id, 0);
    const hidden = { lane: 0, d: deep(reachable(g, b), false), x: 0, y: 0 };
    const before = JSON.stringify(b);
    expect(canSee(ORCHARD, b, hidden)).toBe(false);
    expect(JSON.stringify(b)).toBe(before);
    b.y = 220;
    b.x = 880;
    const at = pointAt(pathOf(ORCHARD), hidden.d);
    expect(canSee(ORCHARD, b, hidden)).toBe(isClear(ORCHARD, b, at));
  });

  it("make no difference to Duke, Rusty, Pepper or anybody else who does not throw straight", () => {
    expect((Object.keys(FLOCK) as FlockId[]).filter(needsSight).sort()).toEqual(expect.arrayContaining(["clover", "dot", "henrietta", "pip", "puddles", "ziggy"]));
    for (const kind of ["duke", "rusty", "pepper", "goldie", "tom", "shelly"] as FlockId[]) expect(needsSight(kind)).toBe(false);
    const g = rich(ORCHARD);
    const duke = put(g, "duke", ...SPOT);
    const [fox] = standing(g, ["fox", deep(reachable(g, duke), false)]);
    expect(pickTarget(g, duke)).toBe(fox);
    for (let i = 0; i < 200; i++) step(g);
    expect(fox.hp).toBeLessThan(9999);

    const h = rich(ORCHARD);
    const rusty = put(h, "rusty", ...SPOT);
    upgrade(h, rusty.id, 0);
    const [other] = standing(h, ["fox", deep(reachable(h, rusty), false)]);
    const { d } = other;
    for (let i = 0; i < 60; i++) step(h);
    expect(other.d).toBeLessThan(d);
  });

  it("stop a throw at a walker, and not one at a flyer", () => {
    for (const kind of ["fox", "magpie"] as RaiderId[]) {
      const g = rich(ORCHARD);
      const b = put(g, "ziggy", ...SPOT);
      const [r] = standing(g, [kind, deep(reachable(g, b), false)]);
      // As if she had not looked.
      throwAt(g, b, r);
      b.cd = 9999;
      let leaves = 0;
      for (let i = 0; i < 60; i++) {
        step(g);
        leaves += g.events.splice(0).filter((e) => e.t === "leaves").length;
      }
      expect(leaves).toBe(kind === "fox" ? 1 : 0);
      expect(r.hp < 9999).toBe(kind === "magpie");
      expect(g.shots).toHaveLength(0);
    }
  });

  it("stop those of a fan of quills that meet one, and let the rest by", () => {
    const g = rich(ORCHARD);
    const b = put(g, "ziggy", ...SPOT);
    for (let i = 0; i < 3; i++) upgrade(g, b.id, 1);
    const [r] = standing(g, ["fox", deep(reachable(g, b), true)]);
    throwAt(g, b, r);
    expect(g.shots).toHaveLength(11);
    const stopped = g.shots.filter((s) => s.stop !== undefined).length;
    expect(stopped).toBeGreaterThan(0);
    expect(stopped).toBeLessThan(11);
  });

  it("are looked round by a bird who gives each egg a raider of its own", () => {
    const g = rich(ORCHARD);
    const b = put(g, "henrietta", ...SPOT);
    for (const path of [0, 1, 1, 1]) upgrade(g, b.id, path);
    const all = reachable(g, b);
    const [hidden, seen] = standing(g, ["fox", deep(all, false)], ["fox", deep(all, true)]);
    expect(pickTarget(g, b, [seen])).toBeNull();
    for (let i = 0; i < 120; i++) step(g);
    expect(seen.hp).toBeLessThan(9999);
    expect(hidden.hp).toBe(9999);
  });

  it("are not skipped through by a stone", () => {
    // There is nowhere in this yard for one to try, so a tree is planted in the middle of the path to see.
    const [a, c] = [700, 780];
    const at = pointAt(pathOf(ORCHARD), (a + c) / 2);
    const planted = { x: at.x, y: at.y, r: 12 };
    for (const tree of [false, true]) {
      const g = rich(ORCHARD);
      const b = put(g, "puddles", 550, 390);
      const [near, far] = standing(g, ["fox", a], ["fox", c]);
      b.cd = 9999;
      throwAt(g, b, near);
      const [shot] = g.shots;
      Object.assign(shot, { x: near.x, y: near.y - 10, vx: 0.5, vy: 0, stop: undefined });
      if (tree) trees.push(planted);
      step(g);
      if (tree) trees.pop();
      expect(shot.hit).toEqual([near.id]);
      expect(shot.skips).toBe(tree ? 2 : 1);
      expect(g.shots.includes(shot)).toBe(!tree);
      expect(far.hp).toBe(9999);
    }
  });

  it("count for the tricks that are throws", () => {
    const g = rich(ORCHARD);
    const ziggy = put(g, "ziggy", ...SPOT);
    const pip = put(g, "pip", 700, 380);
    const henrietta = put(g, "henrietta", 655 + 45, 430);
    for (const b of [ziggy, pip, henrietta]) for (let i = 0; i < 2; i++) upgrade(g, b.id, 0);
    const all = reachable(g, ziggy);
    const [wolf] = standing(g, ["wolf", deep(all, false)]);
    expect(useAbility(g, ziggy.id)).toBe(false);
    expect(ziggy.rest).toBe(0);
    const [fox] = standing(g, ["fox", deep(all, true)]);
    fox.stunUntil = 0;
    wolf.hp = 99999;
    expect(useAbility(g, ziggy.id)).toBe(true);
    expect(fox.stunUntil).toBeGreaterThan(g.tick);
  });

  it("throw a shadow over her ring, and only there", () => {
    const from = { x: SPOT[0], y: SPOT[1] };
    const shape = outlook(ORCHARD, from, 135);
    const far = shape.map((p) => Math.hypot(p.x - from.x, p.y - from.y));
    expect(Math.max(...far)).toBeLessThanOrEqual(135.001);
    expect(Math.min(...far)).toBeLessThan(60);
    expect(far.filter((d) => d > 134.9).length).toBeGreaterThan(80);
    for (const p of shape) expect(isClear(ORCHARD, from, { x: from.x + (p.x - from.x) * 0.99, y: from.y + (p.y - from.y) * 0.99 })).toBe(true);
    for (const d of outlook(0, from, 135)) expect(Math.hypot(d.x - from.x, d.y - from.y)).toBeCloseTo(135);
  });

  it("leave a round the same when it is saved and carried on with in the middle", () => {
    const g = rich(ORCHARD);
    for (const [kind, x, y] of [["ziggy", ...SPOT], ["puddles", 550, 400], ["henrietta", 700, 450], ["pip", 800, 420]] as [FlockId, number, number][]) put(g, kind, x, y);
    g.round = g.sent = 11;
    sendRound(g);
    let kept: Game | null = null;
    for (let i = 0; i < 1500; i++) {
      step(g);
      if (!kept && i > 300 && g.shots.some((s) => s.stop !== undefined)) kept = copy(g);
      if (kept && kept.tick < g.tick) {
        kept = kept.towers[0].s ? revive(copy(kept)) : kept;
        step(kept);
      }
    }
    expect(kept).not.toBeNull();
    kept!.events = g.events = [];
    expect(copy(kept!)).toEqual(copy(g));
  });

  it("can be thrown past in the first rounds with what there is to start with", () => {
    const g = newGame(ORCHARD);
    const plan: [FlockId, number, number][] = [["henrietta", 800, 420], ["henrietta", 700, 420], ["pip", 700, 340], ["dot", 600, 330], ["henrietta", 600, 270]];
    while (g.round < 6) {
      while (plan.length && g.corn >= FLOCK[plan[0][0]].cost) put(g, ...plan.shift()!);
      sendRound(g);
      while (g.phase === "wave") step(g);
    }
    expect(g.eggs).toBe(YARDS[ORCHARD].eggs);
  });
});

describe("Olive and Mabel among the trees", () => {
  it("has Olive go for walkers she can see, and flyers wherever they are", () => {
    const g = rich(ORCHARD);
    const b = put(g, "owl", ...SPOT);
    b.s.range = 200;
    const all = reachable(g, b);
    const [fox] = standing(g, ["fox", deep(all, false)]);
    expect(canAim(g, b, fox)).toBe(false);
    b.out = null;
    expect(pickTarget(g, b)).toBeNull();
    const [magpie] = standing(g, ["magpie", deep(all, false)]);
    expect(pickTarget(g, b)).toBe(magpie);
    magpie.hp = 0;
    // Off her post, she looks from where she is.
    b.out = { x: fox.x + 10, y: fox.y + 10, z: 20, t: 0, prey: 0, held: false, brood: [], hit: [], lane: -1, d: 0 };
    expect(canAim(g, b, fox)).toBe(true);
  });

  it("lets Olive set off on her night flight after somebody behind a tree", () => {
    const g = rich(ORCHARD);
    const b = put(g, "owl", ...SPOT);
    const [fox] = standing(g, ["fox", deep(reachable(g, Object.assign(b, { s: { ...b.s, range: 200 } })), false)]);
    b.out = null;
    expect(nightFlight(g, b)).toBe(true);
    b.cd = 9999;
    for (let i = 0; i < 600 && fox.hp === 9999; i++) step(g);
    expect(fox.hp).toBeLessThan(9999);
  });

  it("lets Mabel run round them", () => {
    const g = rich(ORCHARD);
    const b = put(g, "goose", ...SPOT);
    b.s.range = 200;
    const [fox] = standing(g, ["fox", deep(reachable(g, b), false)]);
    expect(pickTarget(g, b)).toBe(fox);
  });
});

describe("a river", () => {
  const river = YARDS[FORD].river!;
  const course = riverOf(FORD)!;
  const path = pathOf(FORD);
  const WET = RAIN_EVERY;
  /** A wet round with the corn cart in it. */
  const CART = Array.from({ length: ROUNDS }, (_, i) => i + 1).find((round) => rainsIn(FORD, round) && setPieceOf(FORD, round) === "cart")!;
  /** On the bank, inside the bend, and a dry place near by. */
  const BANK = [560, 320] as const;
  const DRY = [690, 260] as const;
  const wadeAt = fordsOf(FORD)[0].findIndex(Boolean) * 4 + 40;
  /** Between rounds, with so many held. */
  const after = (rounds: number, rules: RuleId[] = []): Game => Object.assign(rich(FORD, rules), { round: rounds, sent: rounds });

  it("comes in from the hills, goes out at the bottom, and is crossed by the path at one ford", () => {
    expect(course.ys[0]).toBeLessThan(56);
    expect(course.ys[course.n - 1]).toBeGreaterThan(720);
    const wet = [...fordsOf(FORD)[0]];
    const edges = wet.filter((v, i) => v !== (wet[i - 1] ?? 0)).length;
    expect(edges).toBe(2);
    const from = wet.indexOf(1) * 4;
    const to = wet.lastIndexOf(1) * 4;
    expect(from).toBeGreaterThan(150);
    expect(to).toBeLessThan(path.length - 110);
    // The flood does not reach the hay, the mud, or anything else that has rules of its own.
    for (const b of YARDS[FORD].bales) expect(inFlood(FORD, b.x, b.y)).toBe(false);
    for (const m of YARDS[FORD].mud) expect(m.from > to || m.to < from).toBe(true);
    expect(YARDS.every((yard, map) => !!yard.river || (!riverOf(map) && !rainsIn(map, WET)))).toBe(true);
  });

  it("has a bank worth the risk: the most path in reach of a short throw is there", () => {
    const g = rich(FORD);
    let wet = 0;
    let dry = 0;
    for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 12)
      for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += 12) {
        const spot = spotFor(g, "henrietta", x, y);
        if (!spot.ok) continue;
        let n = 0;
        for (let i = 0; i < path.n; i++) if (Math.hypot(path.xs[i] - spot.x, path.ys[i] - spot.y) < 135) n++;
        if (inFlood(FORD, spot.x, spot.y)) wet = Math.max(wet, n);
        else dry = Math.max(dry, n);
      }
    expect(wet).toBeGreaterThan(dry);
  });

  it("takes Puddles, off the path, and nobody else", () => {
    const g = rich(FORD);
    const mid = { x: course.xs[60], y: course.ys[60] };
    expect(spotFor(g, "puddles", mid.x, mid.y).ok).toBe(true);
    expect(spotFor(g, "henrietta", mid.x, mid.y)).toMatchObject({ ok: false, why: "Only Puddles goes on water" });
    expect(spotFor(g, "puddles", ...BANK).ok).toBe(false);
    const at = pointAt(path, wadeAt);
    expect(isAfloat(FORD, course.xs[60], course.ys[60])).toBe(true);
    for (let i = 0; i < course.n; i++) {
      const spot = spotFor(g, "puddles", course.xs[i], course.ys[i]);
      if (spot.ok) expect(nearestLane(FORD, spot.x, spot.y).gap).toBeGreaterThanOrEqual(PATH_HALF + 13);
    }
    expect(spotFor(g, "tom", at.x, at.y).ok).toBe(true);
  });

  it("rains in the same rounds every time, known a round ahead", () => {
    const wet = Array.from({ length: ROUNDS }, (_, i) => i + 1).filter((round) => rainsIn(FORD, round));
    expect(wet).toEqual([4, 8, 12, 16, 20, 24, 28]);
    expect(rainsIn(FORD, 0)).toBe(false);
    expect(rainsNext(after(WET - 1))).toBe(true);
    expect(rainsNext(after(WET))).toBe(false);
    expect(isUp(after(WET - 1))).toBe(false);
  });

  it("comes up with the round, says so once, and goes down when it is held", () => {
    const g = after(WET - 1);
    sendRound(g);
    expect(isUp(g)).toBe(true);
    expect(g.events.filter((e) => e.t === "rain")).toHaveLength(1);
    g.queue = [];
    step(g);
    expect(g).toMatchObject({ phase: "build", round: WET });
    expect(isUp(g)).toBe(false);
    sendRound(g);
    expect(isUp(g)).toBe(false);
  });

  it("stays up for as long as any round it rains in is out", () => {
    const g = after(WET - 2);
    sendRound(g);
    step(g);
    expect(isUp(g)).toBe(false);
    expect(rainsNext(g)).toBe(true);
    expect(sendEarly(g)).toBe(true);
    expect(isUp(g)).toBe(true);
    expect(sendEarly(g)).toBe(true);
    expect(roundsOut(g)).toEqual([WET - 1, WET + 1]);
    // The first of the three is seen off, and then the wet one.
    g.queue = g.queue.filter((c) => c.round >= WET);
    g.raiders = [];
    step(g);
    expect(g.round).toBe(WET - 1);
    expect(isUp(g)).toBe(true);
    g.queue = g.queue.filter((c) => c.round > WET);
    g.raiders = [];
    step(g);
    expect(g.round).toBe(WET);
    expect(g.phase).toBe("wave");
    expect(isUp(g)).toBe(false);
  });

  describe("in flood", () => {
    const pace = (kind: RaiderId, rounds: number, change: Partial<Raider> = {}, d: number = wadeAt) => {
      const g = after(rounds);
      const [r] = standing(g, [kind, d]);
      Object.assign(r, { stunUntil: 0 }, change);
      step(g);
      return r.v / (RAIDERS[kind].speed / HZ);
    };

    it("slows walkers more than mud does, and bosses less", () => {
      expect(WADE).toBeGreaterThan(MUD);
      expect(BOSS_WADE).toBeGreaterThan(BOSS_MUD);
      expect(BOSS_WADE).toBeLessThan(WADE);
      expect(pace("fox", WET - 1)).toBeCloseTo(1 - WADE);
      expect(pace("bruin", WET - 1)).toBeCloseTo(1 - BOSS_WADE);
      expect(pace("fox", WET)).toBeCloseTo(1);
      expect(pace("fox", WET - 1, {}, 200)).toBeCloseTo(1);
    });

    it("does nothing to what flies, tunnels or runs", () => {
      expect(pace("magpie", WET - 1)).toBeCloseTo(1);
      expect(pace("mole", WET - 1)).toBeCloseTo(1);
      expect(pace("mole", WET - 1, { shownUntil: 99999 })).toBeCloseTo(1 - WADE);
      expect(pace("reynard", WET - 1, { dash: 50 })).toBeCloseTo(4);
    });

    /** Throws in ten seconds, by a bird with somebody to throw at. */
    const throws = (kind: FlockId, x: number, y: number, rounds: number) => {
      const g = after(rounds);
      const b = put(g, kind, x, y);
      const near = nearestLane(FORD, b.x, b.y).d;
      standing(g, ["fox", near]);
      g.raiders[0].hp = g.raiders[0].max = 1e9;
      g.events = [];
      for (let i = 0; i < 20 * HZ; i++) step(g);
      return g.events.filter((e) => e.t === "throw").length;
    };

    it("soaks whoever is on the bank, and not a yard further off", () => {
      expect(throws("henrietta", ...BANK, WET - 1) / throws("henrietta", ...BANK, WET)).toBeCloseTo(1 - SOAKED, 1);
      expect(throws("henrietta", ...DRY, WET - 1)).toBe(throws("henrietta", ...DRY, WET));
    });

    it("soaks Mabel by where her nest is, not by where she has run to", () => {
      const nest = after(WET - 1);
      const mabel = put(nest, "goose", ...BANK);
      const far = put(nest, "goose", ...DRY);
      const at = pointAt(path, wadeAt);
      far.out = { x: at.x, y: at.y, z: 0, t: 0, prey: 0, held: false, brood: [], hit: [], lane: -1, d: 0 };
      expect(wetShare(FORD, mabel)).toBeCloseTo(1 - SOAKED);
      expect(wetShare(FORD, far)).toBe(1);
    });

    it("slows the corn cart as it does a walker, and lets it through", () => {
      const g = after(CART - 1);
      sendRound(g);
      expect(isUp(g)).toBe(true);
      g.queue = [{ kind: "fox", at: 9e9, round: CART, lane: 0 }];
      g.cart!.d = 200;
      step(g);
      const { v } = g.cart!;
      g.cart!.d = wadeAt;
      step(g);
      expect(g.cart!.v).toBeCloseTo(v * (1 - WADE));
      for (let i = 0; i < 120 * HZ && g.cart; i++) step(g);
      expect(g.cart).toBeNull();
      expect(g.events.some((e) => e.t === "cart")).toBe(true);
    });

    it("suits Puddles", () => {
      const spot = [course.xs[60], course.ys[60]] as const;
      expect(throws("puddles", ...spot, WET - 1) / throws("puddles", ...spot, WET)).toBeCloseTo(1 + PADDLE, 1);
    });

    it("leaves her numbers alone, so there is nothing to put back", () => {
      const g = after(WET - 1);
      const b = put(g, "henrietta", ...BANK);
      const before = JSON.stringify(b.s);
      sendRound(g);
      step(g);
      upgrade(g, b.id, 1);
      const upgraded = JSON.stringify(b.s);
      expect(upgraded).not.toBe(before);
      while (g.phase === "wave") {
        g.queue = [];
        g.raiders = [];
        step(g);
      }
      expect(JSON.stringify(b.s)).toBe(upgraded);
      expect(statsAt(after(WET - 1), "henrietta", { x: BANK[0], y: BANK[1] }).s.rate).toBe(FLOCK.henrietta.base.rate);
    });

    it("is still up when a game is carried on with, and goes on the same", () => {
      const g = after(WET - 1);
      put(g, "henrietta", ...BANK);
      put(g, "puddles", course.xs[60], course.ys[60]);
      sendRound(g);
      for (let i = 0; i < 400; i++) step(g);
      const back = revive(copy(g));
      expect(isUp(back)).toBe(true);
      for (let i = 0; i < 900; i++) {
        step(g);
        step(back);
      }
      back.events = g.events = [];
      expect(copy(back)).toEqual(copy(g));
      expect(g.raiders.some((r) => isWading(FORD, r)) || g.seenOff > 0).toBe(true);
    });
  });

  describe("a move off the bank", () => {
    it("is free, and takes everything she has with her", () => {
      const g = after(WET - 1);
      const b = put(g, "ziggy", ...BANK);
      upgrade(g, b.id, 0);
      upgrade(g, b.id, 0);
      Object.assign(b, { tally: 7, aim: "strong", rest: 50 });
      const { corn } = g;
      const { x, y, face, s, lane, d, ...rest } = copy(g).towers[0];
      expect(atRisk(g)).toEqual([b]);
      expect(move(g, b.id, ...DRY)).toBe(true);
      expect(b).toMatchObject({ ...rest, x: DRY[0], y: DRY[1] });
      expect(b.s).toEqual(s);
      expect(g.corn).toBe(corn);
      expect(g.towers).toEqual([b]);
      expect(atRisk(g)).toEqual([]);
      // And from there she is as stuck as anybody.
      expect(canMove(g, b)).toBe(false);
      expect(move(g, b.id, 740, 300)).toBe(false);
    });

    it("works out her numbers for where she is now", () => {
      const g = after(1);
      const [bale] = YARDS[FORD].bales;
      const b = put(g, "ziggy", ...BANK);
      const { range } = b.s;
      expect(move(g, b.id, bale.x + 10, bale.y)).toBe(true);
      expect(b).toMatchObject(bale);
      expect(b.s.range).toBeGreaterThan(range);
    });

    it("is only from the bank, only between rounds, and only to somewhere dry and empty", () => {
      const g = after(WET - 1);
      const b = put(g, "henrietta", ...BANK);
      const other = put(g, "pip", ...DRY);
      const stay = JSON.stringify(b);
      expect(move(g, other.id, 740, 330)).toBe(false);
      expect(moveSpot(g, b, BANK[0], 250)).toMatchObject({ ok: false, why: "That floods too" });
      expect(move(g, b.id, BANK[0], 250)).toBe(false);
      expect(move(g, b.id, DRY[0] + 10, DRY[1])).toBe(false);
      expect(move(g, b.id, 620, 300)).toBe(false);
      expect(move(g, 12345, 740, 330)).toBe(false);
      sendRound(g);
      expect(move(g, b.id, 740, 330)).toBe(false);
      expect(JSON.stringify(b)).toBe(stay);
      const wet = after(1);
      const puddles = put(wet, "puddles", course.xs[60], course.ys[60]);
      expect(onBank(FORD, puddles)).toBe(false);
      expect(canMove(wet, puddles)).toBe(false);
      const at = pointAt(path, wadeAt);
      expect(canMove(wet, put(wet, "tom", at.x, at.y))).toBe(false);
    });

    it("takes a goose's nest with her in it, and leaves a stolen bird and her place alone", () => {
      const g = after(1);
      const goose = put(g, "goose", ...BANK);
      goose.out = { x: 700, y: 400, z: 0, t: 0, prey: 0, held: false, brood: [], hit: [], lane: -1, d: 0 };
      expect(move(g, goose.id, 720, 400)).toBe(true);
      expect(goose).toMatchObject({ x: 720, y: 400, out: null });
      const stolen = put(g, "pip", ...DRY);
      const b = put(g, "henrietta", ...BANK);
      const [thief] = standing(g, ["raccoon", 700]);
      thief.bird = stolen;
      g.towers = g.towers.filter((t) => t !== stolen);
      g.phase = "build";
      expect(move(g, stolen.id, 720, 330)).toBe(false);
      expect(moveSpot(g, b, ...DRY)).toMatchObject({ ok: false, why: "That is Pip's place" });
    });

    it("is allowed under every handicap", () => {
      const g = after(1, ["keeps", "pairs"]);
      const b = put(g, "henrietta", ...BANK);
      put(g, "henrietta", 740, 330);
      expect(sell(g, b.id)).toBe(false);
      expect(spotFor(g, "henrietta", ...DRY).ok).toBe(false);
      expect(move(g, b.id, ...DRY)).toBe(true);
      expect(g.peak).toBe(2);
    });
  });

  it("can be held through the first rain with what there is to start with", () => {
    const g = newGame(FORD);
    const plan: [FlockId, number, number][] = [["henrietta", 565, 300], ["henrietta", 565, 380], ["henrietta", 690, 260], ["henrietta", 690, 330], ["henrietta", 480, 380], ["henrietta", 350, 330]];
    while (g.round < WET + 1) {
      while (plan.length && g.corn >= FLOCK[plan[0][0]].cost) put(g, ...plan.shift()!);
      sendRound(g);
      while (g.phase === "wave") step(g);
    }
    expect(g.eggs).toBe(YARDS[FORD].eggs);
    expect(river.flood).toBeGreaterThan(river.half);
  });
});
