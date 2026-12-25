import { describe, expect, it } from "vitest";
import type { Game, GameEvent, RaiderId } from "./types";
import { crow, hurt, shove, stick, stun } from "./blows";
import { letGo, takeBack } from "./birds";
import { burrowOf, entersAt, hasBurrows, isBelow } from "./burrows";
import { BROODS, HANGS, canFool, isBroody, relieve } from "./cuckoo";
import { sendEarly, sendRound, step } from "./engine";
import { TUNNELS, risingAt } from "./ferret";
import { FLOCK_ORDER } from "./flock";
import { forkOf } from "./fork";
import { PACK } from "./fox";
import { CHEW, MEAL, isGrazing } from "./goat";
import { MOUTHFULS, hayLeft, onHay } from "./hay";
import { liftOf } from "./ground";
import { fieldWith } from "./openfield";
import { plightOf } from "./plight";
import { PUZZLES } from "./puzzles";
import { RAIDERS } from "./raiders";
import { HZ, kindsIn, queueFor } from "./rounds";
import { placeIn } from "./scarecrow";
import { firstRound, warnings } from "./scout";
import { setPieceOf } from "./setpieces";
import { ROUNDS, YARDS, nearestOn, pathOf, pathsOf, pointAt } from "./yards";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";

const NEW: RaiderId[] = ["ferret", "goat", "cuckoo"];
const MAPS = YARDS.map((_, map) => map);
const yardOf = (name: string) => YARDS.findIndex((yard) => yard.name === name);
const names = (all: readonly GameEvent[]) => all.map((e) => e.t);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("the ferret's burrows", () => {
  const all = MAPS.flatMap((map) => pathsOf(map).flatMap((path, lane) => ({ map, lane, path, burrow: burrowOf(map, lane)! }))).filter((one) => one.burrow);

  it("are on every path but boards, ice and the air, with room to catch her at both ends", () => {
    for (const map of MAPS) expect([YARDS[map].name, hasBurrows(map)]).toEqual([YARDS[map].name, !YARDS[map].frost && YARDS[map].loft === undefined]);
    for (const { map, lane, path, burrow } of all) {
      const at = `${YARDS[map].name} ${lane}`;
      expect(burrow.leaves, at).toBeGreaterThanOrEqual(260);
      expect(path.length - burrow.lands, at).toBeGreaterThanOrEqual(280);
      // It is worth her while.
      expect(burrow.lands - burrow.leaves, at).toBeGreaterThan(burrow.long);
      expect(entersAt(burrow), at).toBeGreaterThan(burrow.leaves);
      const fork = forkOf(map);
      if (fork) expect(burrow.leaves, at).toBeGreaterThan(fork.at);
      for (const hole of [burrow.from, burrow.to]) expect(nearestOn(path, hole.x, hole.y).gap, at).toBeLessThan(20);
    }
  });

  it("are dug again for every other way of putting the fences up", () => {
    const shapes = [[], [5, 6, 7], [20, 21, 22, 40]].map((fences) => fieldWith(fences)).filter((map) => map !== null);
    for (const map of [...shapes, ...shapes]) {
      const burrow = burrowOf(map, 0)!;
      expect(nearestOn(pathOf(map, 0), burrow.from.x, burrow.from.y).gap).toBeLessThan(20);
      expect(burrowOf(map, YARDS[map].air!)).toBeNull();
    }
  });

  it("take her from the one hole to the other in every yard, with never a jump", () => {
    for (const { map, lane, burrow } of all) {
      const g = round(rich(map));
      g.scarecrow = null;
      const r = bring(g, "ferret", burrow.leaves - 30, { lane, hp: 1e6 });
      // Whatever way a gate stands.
      r.lane = lane;
      step(g);
      g.events = [];
      let [x, y] = [r.x, r.y];
      const seen: string[] = [];
      for (let i = 0; i < HZ * 20 && !seen.includes("surfaced"); i++) {
        step(g);
        seen.push(...names(g.events));
        g.events = [];
        expect(Math.hypot(r.x - x, r.y - y), YARDS[map].name).toBeLessThan(6);
        [x, y] = [r.x, r.y];
      }
      expect(seen.filter((t) => t === "burrowed" || t === "surfaced")).toEqual(["burrowed", "surfaced"]);
      expect(Math.hypot(r.x - burrow.to.x, r.y - burrow.to.y)).toBeLessThan(4);
      expect(r.d).toBeCloseTo(burrow.lands, -1);
    }
  });
});

describe("the ferret", () => {
  const { leaves, lands, long } = burrowOf(0, 0)!;
  const below = (g: Game = round(rich())) => {
    const r = bring(g, "ferret", leaves - 4);
    until(g, () => isBelow(r));
    run(g, 10);
    return { g, r };
  };

  it("cannot be touched while she is down there, and is as she was when she comes up", () => {
    const { g, r } = below();
    const { hp, d } = r;
    hurt(g, r, 5);
    hurt(g, r, 5, { through: true, under: true });
    stun(g, r, 3);
    stick(g, r, { slow: 0.5, slowFor: 3, sting: 2, swarm: 0 });
    shove(g, r, 60);
    expect([r.hp, r.d, r.stunUntil, r.slowUntil]).toEqual([hp, d, 0, 0]);
    expect(plightOf(g, r)).toEqual(["under"]);
    until(g, () => !isBelow(r));
    hurt(g, r, 5);
    expect(r.hp).toBeLessThan(hp);
  });

  it("is seen coming at the far hole, and takes as long as the tunnel is", () => {
    const { g, r } = below();
    let left = 1;
    for (let i = 0; isBelow(r); i++) {
      const now = risingAt(g, 0)!;
      expect(now).toBeLessThanOrEqual(left);
      left = now;
      step(g);
      expect(i).toBeLessThan((long / TUNNELS) * HZ + 5);
    }
    expect(left).toBeLessThan(0.05);
    expect(risingAt(g, 0)).toBeNull();
  });

  it("is where it was thought she would be", () => {
    const { g, r } = below();
    const to = placeIn(g, r, 30);
    run(g, 30);
    expect(Math.hypot(r.x - to.x, r.y - to.y)).toBeLessThan(2);
  });

  it("is kept from the hole by a Tom in front of it, and met by one after it, but not by one in between", () => {
    const between = (d: number) => {
      const g = round(rich());
      const at = pointAt(pathOf(0, 0), d);
      put(g, "tom", at.x, at.y);
      const r = bring(g, "ferret", leaves - 90, { hp: 1e6 });
      run(g, HZ * 12);
      return r;
    };
    expect(between(leaves - 30).d).toBeLessThan(leaves);
    expect(between((leaves + lands) / 2).d).toBeGreaterThan(lands);
    const met = between(lands + 60);
    expect(met.d).toBeGreaterThan(lands - 10);
    expect(met.d).toBeLessThan(lands + 60);
  });

  it("goes down again if she is sent back past it", () => {
    const g = round(rich());
    const r = bring(g, "ferret", leaves - 4, { hp: 1e6 });
    until(g, () => isBelow(r));
    until(g, () => !isBelow(r));
    r.d = leaves - 40;
    until(g, () => isBelow(r), HZ * 5);
  });

  it("goes on from halfway through a tunnel in a game that was written down", () => {
    const { g } = below();
    const again = saved(g);
    expect(isBelow(again.raiders[0])).toBe(true);
    run(g, 400);
    run(again, 400);
    expect(copy({ ...again, events: [] })).toEqual(copy({ ...g, events: [] }));
  });
});

describe("the goat", () => {
  /** Somebody up on the first bale in Long Meadow, and her on the way there, with nothing else to eat before it. */
  const yard = () => {
    const g = round(rich());
    const [{ x, y }] = YARDS[0].bales;
    const b = put(g, "henrietta", x, y);
    const r = bring(g, "goat", 330, { hp: 1e6 });
    return { g, r, b, i: 0 };
  };

  it("leaves the path for a bale, eats it all, and goes on her way", () => {
    const { g, r, b, i } = yard();
    const { range } = b.s;
    const lift = liftOf(g.map, b);
    until(g, () => isGrazing(r), HZ * 10);
    expect(plightOf(g, r)).toContain("grazing");
    const { d } = r;
    const seen = names(until(g, () => hayLeft(g, i) <= 0, HZ * 10));
    expect(seen.filter((t) => t === "chewed")).toHaveLength(MOUTHFULS - 1);
    expect(seen).toContain("eaten");
    expect(r.d).toBe(d);
    // She is still up there, and no better off for it.
    expect(onHay(g, b)).toBe(false);
    expect(b.s.range).toBeLessThan(range);
    expect(liftOf(g.map, b)).toBe(lift);
    run(g, HZ * 4);
    expect(r.astray).toBe(0);
    expect(r.d).toBeGreaterThan(d);
    // One is enough for anybody.
    run(g, HZ * 40);
    expect(g.hay.reduce((a, n) => a + n, 0)).toBe(MOUTHFULS);
  });

  it("does no harm if she is seen off in time", () => {
    const { g, r, b, i } = yard();
    const { range } = b.s;
    until(g, () => isGrazing(r), HZ * 10);
    run(g, CHEW * 2 + 2);
    hurt(g, r, 1e9, { through: true });
    run(g, MEAL * HZ);
    expect(hayLeft(g, i)).toBeCloseTo(1 - 2 / MOUTHFULS);
    expect(b.s.range).toBe(range);
  });

  it("is off the hay for good with a push, and only stops chewing for as long as she is dizzy", () => {
    const dizzy = yard();
    until(dizzy.g, () => isGrazing(dizzy.r), HZ * 10);
    stun(dizzy.g, dizzy.r, 4);
    run(dizzy.g, HZ * 4 - 1);
    expect(hayLeft(dizzy.g, dizzy.i)).toBe(1);
    run(dizzy.g, MEAL * HZ + 5);
    expect(hayLeft(dizzy.g, dizzy.i)).toBe(0);

    const { g, r, b, i } = yard();
    const rusty = put(g, "rusty", b.x + 40, b.y + 60);
    until(g, () => isGrazing(r), HZ * 10);
    expect(crow(g, rusty, 200, 40)).toBe(true);
    run(g, HZ * 30);
    expect(hayLeft(g, i)).toBeGreaterThan(0.5);
    expect(r.astray).toBe(0);
  });

  it("has a bale to herself, and there is fresh hay once the yard is quiet", () => {
    const { g, r, b, i } = yard();
    const { range } = b.s;
    const other = bring(g, "goat", r.d, { hp: 1e6 });
    until(g, () => hayLeft(g, i) <= 0, HZ * 20);
    expect([r, other].filter((one) => one.goal === i)).toHaveLength(1);
    const eaten = saved(g);
    expect(eaten.hay).toEqual(g.hay);
    expect(eaten.towers[0].s.range).toBe(b.s.range);
    g.raiders = [];
    g.queue = [];
    until(g, () => g.phase === "build", 200);
    expect(g.hay).toEqual([]);
    expect(b.s.range).toBe(range);
  });

  it("walks straight on through a yard with no hay in it", () => {
    const map = MAPS.find((m) => !YARDS[m].bales.length);
    const g = round(rich(map ?? fieldWith([])!));
    const r = bring(g, "goat", 100, { hp: 1e6 });
    run(g, HZ * 8);
    expect([r.goal, r.astray]).toEqual([-1, 0]);
  });
});

describe("the cuckoo", () => {
  const [X, Y] = [790, 330];
  const yard = () => {
    const g = round(rich());
    const b = put(g, "henrietta", X, Y);
    const r = bring(g, "cuckoo", nearestOn(pathOf(0, 0), X, Y).d - 100, { hp: 1e6 });
    return { g, r, b };
  };
  const laid = () => {
    const all = yard();
    until(all.g, (g) => isBroody(g, all.b), HZ * 10);
    return all;
  };

  it("hangs in the air a moment, leaves one egg, and flies on", () => {
    const { g, r, b } = yard();
    until(g, () => r.windup > 0, HZ * 5);
    const { d } = r;
    run(g, HANGS - 2);
    expect(r.d).toBe(d);
    expect(isBroody(g, b)).toBe(false);
    run(g, 3);
    expect(isBroody(g, b)).toBe(true);
    const next = put(g, "henrietta", X, Y + 100);
    run(g, HZ * 3);
    expect(r.d).toBeGreaterThan(d);
    expect(isBroody(g, next)).toBe(false);
  });

  it("stops a bird throwing until the egg is tapped, or she has had enough of it", () => {
    const { g, b } = laid();
    bring(g, "fox", nearestOn(pathOf(0, 0), X, Y).d - 30, { hp: 1e6 });
    const threw = () => g.shots.length;
    run(g, HZ * 4);
    expect(threw()).toBe(0);
    const left = copy(g);
    bring(g, "fox", nearestOn(pathOf(0, 0), X, Y).d - 30, { hp: 1e6 });
    expect(relieve(g, b.id)).toBe(true);
    expect(relieve(g, b.id)).toBe(false);
    until(g, () => threw() > 0, HZ * 3);
    // And by herself in the end.
    const same = left.towers.find((one) => one.id === b.id)!;
    until(left, (g) => !isBroody(g, same), BROODS);
  });

  it("can have her egg seen to while nothing moves, and it waits in a game that was written down", () => {
    const { g, b } = laid();
    const again = saved(g);
    expect(isBroody(again, again.towers[0])).toBe(true);
    const { tick } = again;
    relieve(again, b.id);
    expect([again.tick, isBroody(again, again.towers[0])]).toEqual([tick, false]);
  });

  it("does not mind whoever it was being sold, before or after, and undone", () => {
    const { g, r, b } = yard();
    until(g, () => r.windup > 0, HZ * 5);
    letGo(g, b.id);
    run(g, HANGS + 5);
    expect([r.windup, r.sated]).toEqual([0, false]);

    const after = laid();
    const sold = letGo(after.g, after.b.id)!;
    expect(takeBack(after.g, sold)).toBe(true);
    expect(isBroody(after.g, after.g.towers[0])).toBe(true);
  });

  it("is brought down before she has laid by whoever is quick enough", () => {
    const { g, r, b } = yard();
    until(g, () => r.windup > 0, HZ * 5);
    hurt(g, r, 1e9);
    run(g, HZ);
    expect(isBroody(g, b)).toBe(false);
  });

  it("fools anybody on the grass but not whoever is on the path or only here to go off", () => {
    const g = round(rich());
    const can = (kind: (typeof FLOCK_ORDER)[number], x: number, y: number) => canFool(g, put(g, kind, x, y));
    const on = pointAt(pathOf(0, 0), 700);
    expect(can("tom", on.x, on.y)).toBe(false);
    expect(can("henrietta", X, Y)).toBe(true);
  });

  it("leaves nothing in the quiet between rounds", () => {
    const { g, b } = laid();
    g.raiders = [];
    g.queue = [];
    until(g, () => g.phase === "build", 200);
    expect(isBroody(g, b)).toBe(false);
  });
});

describe("where the three of them come", () => {
  it("is in the place of others, on their own rounds, and one new face at a time", () => {
    for (const map of MAPS) {
      const met = NEW.filter((kind) => firstRound(kind, map));
      expect(met.length, YARDS[map].name).toBeGreaterThan(0);
      const firsts = met.map((kind) => firstRound(kind, map)!);
      const others = (Object.keys(RAIDERS) as RaiderId[]).filter((kind) => !NEW.includes(kind)).map((kind) => firstRound(kind, map));
      for (const n of firsts) {
        expect(others, `${YARDS[map].name}, round ${n}`).not.toContain(n);
        expect(setPieceOf(map, n), `${YARDS[map].name}, round ${n}`).toBeNull();
      }
      expect(new Set(firsts).size).toBe(firsts.length);
      for (const n of upTo(ROUNDS + 30)) {
        const kinds = kindsIn(map, n);
        if (kinds.includes("ferret")) expect(hasBurrows(map)).toBe(true);
        if (kinds.includes("goat")) expect(YARDS[map].bales.length).toBeGreaterThan(0);
        expect(queueFor(map, n, 0).filter((c) => c.kind === "cuckoo").length, `round ${n}`).toBeLessThanOrEqual(3);
      }
    }
    // Not all three in every yard.
    expect(MAPS.some((map) => NEW.some((kind) => !firstRound(kind, map)))).toBe(true);
  });

  it("is warned of a round before", () => {
    for (const kind of NEW) {
      const map = MAPS.find((m) => firstRound(kind, m))!;
      const g = rich(map, { round: firstRound(kind, map)! - 1, sent: firstRound(kind, map)! - 1 });
      expect(warnings(g, [], new Set()).find((w) => w.kind === kind)).toMatchObject({ next: true });
    }
  });

  it("is neither in a puzzle nor in a fox's shop", () => {
    for (const p of PUZZLES) for (const kind of NEW) expect(JSON.stringify(p)).not.toContain(`"${kind}"`);
    expect(PACK.map((p) => p.kind).filter((kind) => NEW.includes(kind))).toEqual([]);
  });

  it("only has a goat in an open field if there is hay in it", () => {
    const map = fieldWith([])!;
    const met = NEW.filter((kind) => upTo(ROUNDS + 20).some((n) => kindsIn(map, n).includes(kind)));
    expect(met).toEqual(YARDS[map].bales.length ? NEW : ["ferret", "cuckoo"]);
  });
});

describe("a game from before the three of them", () => {
  it("opens, and goes on", () => {
    const g = rich(yardOf("Mill Pond"));
    const b = put(g, "henrietta", 335, 252);
    sendRound(g);
    run(g, 200);
    const old = copy(g) as unknown as Record<string, unknown> & { towers: Record<string, unknown>[]; raiders: Record<string, unknown>[] };
    delete old.hay;
    for (const one of old.towers) delete one.broody;
    for (const one of old.raiders) delete one.sated;
    const again = saved(old as unknown as Game);
    expect(again.hay).toEqual([]);
    expect(isBroody(again, again.towers.find((one) => one.id === b.id)!)).toBe(false);
    run(again, 600);
    expect(sendEarly(again) || again.phase !== "wave" || again.queue.length > 0).toBe(true);
  });
});
