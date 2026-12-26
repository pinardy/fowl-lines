import { describe, expect, it } from "vitest";
import type { Game, RaiderId, Way } from "./types";
import { BACK, BREATHER, DRIVE, HEAVY, HERDS, dogOf, errandAt, homeOf, isReady, mostWanted, sendDog } from "./dog";
import { newField, setFences } from "./fencing";
import { burrowOf } from "./burrows";
import { isGrazing } from "./goat";
import { hayLeft } from "./hay";
import { newNight } from "./fox";
import { newGame } from "./fresh";
import { CURLED_FOR, isOver } from "./hedgehog";
import { putThing } from "./kit";
import { DOWN, fenceBetween, postAt } from "./openfield";
import { PUZZLES } from "./puzzles";
import { newPuzzle } from "./puzzling";
import { RAIDERS } from "./raiders";
import { EVERY, LONG, fromLine, frontOf, lineOf } from "./railway";
import { HZ } from "./rounds";
import { isGrass } from "./scarecrow";
import { isAloft } from "./state";
import { bare, bring, copy, put, round, run, saved, until } from "./testing";
import { OPEN_WAY } from "./twoways";
import { swingWicket } from "./wicket";
import { YARDS, nearestLane, pathOf, pathsOf, pointAt } from "./yards";

/** A round with only her in it, and somebody so far along the path. */
function meet(kind: RaiderId, d: number, map = 0, lane = 0, change: Partial<Game> = {}) {
  const g = round({ ...bare(map), ...change });
  const r = bring(g, kind, d, { lane });
  return { g, r, dog: dogOf(g)! };
}
const at = (map: number, d: number, lane = 0) => pointAt(pathOf(map, lane), d);
/** Sends her to a place on a path and has her get there at once. */
function set(g: Game, d: number, lane = 0) {
  const to = at(g.map, d, lane);
  expect(sendDog(g, to)).toBe(true);
  Object.assign(g.dog!, { x: to.x, y: to.y });
}

describe("where the sheepdog lies", () => {
  it.each(YARDS.map((y, i) => [y.name, i]))("is on the grass by the henhouse in %s", (_, map) => {
    const g = newGame(map as number);
    const home = homeOf(g);
    expect(g.dog).toMatchObject({ ...home, doing: "home", rest: 0 });
    expect(isGrass(g.map, home)).toBe(true);
    expect(Math.abs(home.y - pathOf(g.map).ys.at(-1)!)).toBeLessThan(110);
  });

  it("is somewhere else if a bird is put down there, and she walks to it", () => {
    const g = bare(0);
    const home = homeOf(g);
    put(g, "henrietta", home.x, home.y);
    expect(homeOf(g)).not.toEqual(home);
    run(g, 3 * HZ);
    expect(g.dog).toMatchObject({ ...homeOf(g), doing: "home" });
  });

  it("is far enough from every bird to be told from them with a thumb", () => {
    const g = bare(0);
    const { x, y } = homeOf(g);
    put(g, "henrietta", x + 60, y);
    const bed = homeOf(g);
    expect(Math.hypot(bed.x - x - 60, bed.y - y)).toBeGreaterThanOrEqual(74);
  });

  it("moves with the door of an open field, and nothing is remembered of the last lot of fences", () => {
    const g = newField();
    const path = pathOf(g.map);
    expect(setFences(g, [3, 10], true)).toBe(true);
    run(g, 5 * HZ);
    expect(pathOf(g.map)).not.toBe(path);
    expect(isGrass(g.map, g.dog!)).toBe(true);
  });
});

describe("sending her", () => {
  it("can only be done in a round, when she has her breath", () => {
    const g = bare(0);
    expect(sendDog(g, at(0, 600))).toBe(false);
    round(g);
    expect(isReady(g)).toBe(true);
    expect(sendDog(g, at(0, 600))).toBe(true);
    expect(g.dog).toMatchObject({ doing: "out", trips: 1 });
    expect(sendDog(g, at(0, 900))).toBe(false);
  });

  it("does nothing for a tap a long way from the path", () => {
    const { g } = meet("fox", 200, 1);
    expect(sendDog(g, { x: 530, y: 400 })).toBe(false);
    expect(g.dog!.doing).toBe("home");
  });

  it("goes in front of whoever was tapped, however far they have walked by then", () => {
    const { g, r, dog } = meet("weasel", 700);
    expect(sendDog(g, r)).toBe(true);
    expect(dog.after).toBe(r.id);
    until(g, () => dog.doing === "herd");
    expect(r.d).toBeGreaterThan(760);
    expect(dog.d).toBeGreaterThan(r.d);
  });

  it("waits a little for somebody to come, and is not so tired if nobody does", () => {
    const { g, dog } = meet("badger", 10);
    set(g, 1500);
    until(g, () => dog.doing === "back");
    expect(dog.rest).toBeLessThan((BREATHER / 2) * HZ);
    expect(g.raiders[0].herd).toBe(0);
  });

  it("never has her stand on a railway line, behind the hedge, or on the beams", () => {
    for (let map = 0; map < YARDS.length; map++) {
      const g = round(bare(map));
      for (const path of pathsOf(map))
        for (let d = 0; d < path.length; d += 40) {
          const to = errandAt(g, pointAt(path, d));
          if (!to) continue;
          expect(to.x).toBeLessThanOrEqual(935);
          expect(to.lane).not.toBe(YARDS[map].loft);
        }
    }
  });
});

describe("what she does", () => {
  it("sends a fox back a little way, and then he comes on again", () => {
    const { g, r, dog } = meet("fox", 1000);
    set(g, 1040);
    const from = r.d;
    run(g, DRIVE + 1);
    expect(from - r.d).toBeGreaterThan(BACK * 0.9);
    expect(from - r.d).toBeLessThan(BACK * 1.1);
    expect(dog.doing).toBe("back");
    const back = r.d;
    run(g, HZ);
    expect(r.d).toBeGreaterThan(back + 30);
  });

  it("leaves whoever is out of her reach, in the air or under the ground", () => {
    const { g, r } = meet("fox", 1000);
    const others = [bring(g, "magpie", 1010), bring(g, "mole", 990), bring(g, "fox", 1040 + HERDS * 2)];
    const were = others.map((o) => o.d);
    set(g, 1040);
    run(g, 20);
    expect(r.herd).toBeGreaterThan(0);
    others.forEach((o, i) => {
      expect(o.herd).toBe(0);
      expect(o.d).toBeGreaterThan(were[i]);
    });
  });

  it("leaves whoever is up on the beams", () => {
    const barn = YARDS.findIndex((y) => y.loft !== undefined);
    const up = YARDS[barn].loft!;
    const { g, r } = meet("weasel", 500, barn, up);
    expect(isAloft(g, r)).toBe(true);
    const spot = pointAt(pathOf(barn, up), 540);
    Object.assign(g.dog!, { doing: "wait", t: 0, x: spot.x, y: spot.y });
    const { d } = r;
    run(g, 20);
    expect(r.herd).toBe(0);
    expect(r.d).toBeGreaterThan(d);
  });

  it.each(["badger", "wolf", "sow", "ratking"] as const)("only gets a little room from a %s", (kind) => {
    const { g, r } = meet(kind, 1000);
    set(g, 1040);
    run(g, DRIVE + 1);
    expect(1000 - r.d).toBeGreaterThan(BACK * HEAVY * 0.7);
    expect(1000 - r.d).toBeLessThan(BACK * HEAVY * 1.1);
  });

  it("slows a boss down while he looks at her, and never moves one back", () => {
    for (const kind of Object.keys(RAIDERS) as RaiderId[]) {
      if (!RAIDERS[kind].boss) continue;
      const { g, r } = meet(kind, 1000);
      const { g: alone, r: same } = meet(kind, 1000);
      set(g, 1040);
      run(g, DRIVE);
      run(alone, DRIVE);
      expect(r.d).toBeGreaterThanOrEqual(1000);
      expect(r.d).toBeLessThanOrEqual(same.d + 1);
    }
  });

  it("herds a thief home to the henhouse with the egg, and no further", () => {
    const { g, r } = meet("stoat", 60);
    r.loot = 1;
    g.eggs--;
    set(g, 60);
    until(g, () => r.herd > 0);
    const from = r.d;
    run(g, DRIVE);
    expect(r.d).toBeGreaterThan(from + BACK * 0.8);
    const { length } = pathOf(0);
    Object.assign(r, { d: length - 30, herd: DRIVE });
    run(g, 30);
    expect(r.d).toBe(length);
    expect(r.loot).toBe(1);
    expect(g.raiders).toContain(r);
  });

  it("sends nobody out through the hedge", () => {
    const { g, r } = meet("fox", 150);
    set(g, 170);
    run(g, DRIVE);
    expect(r.d).toBeGreaterThanOrEqual(0);
    expect(g.raiders).toContain(r);
  });

  it("rolls a hedgehog over", () => {
    const { g, r } = meet("hedgehog", 1000);
    r.curlUntil = g.tick + CURLED_FOR - 10;
    set(g, 1030);
    run(g, 5);
    expect(isOver(g, r)).toBe(true);
    run(g, 4 * HZ);
    expect(r.d).toBeGreaterThan(900);
  });

  it("does less each time with the same one, so that nobody can be herded for ever", () => {
    const { g, r } = meet("fox", 1000);
    r.shoved = 1000;
    set(g, 1040);
    run(g, DRIVE);
    expect(1000 - r.d).toBeLessThan(BACK / 2);
  });

  it("gets a fox past the fork back to where he can be sent the other way", () => {
    const map = YARDS.findIndex((y) => y.gate);
    const { g, r } = meet("fox", 420, map);
    expect(sendDog(g, r)).toBe(true);
    run(g, 5 * HZ);
    expect(r.shoved).toBeGreaterThan(BACK * 0.8);
    expect(Number.isFinite(r.d)).toBe(true);
  });

  it("herds nobody back through a gate in an open field that has been shut behind them", () => {
    const g = { ...newField(), scarecrow: null, round: 18, sent: 18 };
    const posts = [0, 1, 2, 3].map((row) => fenceBetween([5, row], [5, row + 1]));
    expect(setFences(g, posts, true)).toBe(true);
    const { x, y } = postAt([5, 1]);
    expect(putThing(g, "gate", { x, y: y + DOWN / 2 })).toBe(true);
    round(g);
    g.wicket = { open: true, rest: 0 };
    const { gate } = YARDS[g.map].wicket!.ways!;
    const r = bring(g, "fox", gate + 40, { lane: OPEN_WAY });
    expect(swingWicket(g)).toBe(true);
    expect(sendDog(g, r)).toBe(true);
    const events = run(g, 4 * HZ, () => expect(r.lane === OPEN_WAY && r.d >= gate).toBe(true));
    expect(events.some((e) => e.t === "bark")).toBe(true);
  });

  it("works at every place on every path without anybody getting lost", () => {
    for (let map = 0; map < YARDS.length; map++)
      pathsOf(map).forEach((path, lane) => {
        for (const part of [0.05, 0.3, 0.6, 0.95]) {
          const { g, r } = meet("fox", path.length * part, map, lane);
          g.eggs = 20;
          sendDog(g, r);
          run(g, 6 * HZ, () => {
            for (const o of g.raiders) {
              expect(o.d).toBeGreaterThanOrEqual(0);
              expect(o.d).toBeLessThanOrEqual(pathOf(map, o.lane).length);
            }
            expect(Number.isFinite(g.dog!.x + g.dog!.y)).toBe(true);
          });
        }
      });
  });
});

describe("her breather", () => {
  it("is over by the time she can be sent again, at home", () => {
    const { g, dog } = meet("sow", 700);
    g.raiders[0].hp = g.raiders[0].max = 1e6;
    set(g, 740);
    until(g, () => dog.doing === "back");
    expect(dog.rest).toBe(BREATHER * HZ);
    until(g, () => isReady(g), BREATHER * HZ + 5);
    expect(dog).toMatchObject({ doing: "home", ...homeOf(g) });
  });

  it("is forgiven between rounds, and she comes home by herself", () => {
    const { g, dog } = meet("fox", 700);
    set(g, 1500);
    g.raiders = [];
    g.queue = [];
    until(g, () => g.phase === "build");
    run(g, 8 * HZ);
    expect(dog).toMatchObject({ doing: "home", rest: 0 });
  });

  it("never has her under a train, on her way out or home", () => {
    const map = YARDS.findIndex((y) => y.rails);
    const line = lineOf(map)!;
    let sat = 0;
    for (let train = 0; train < EVERY; train += 40)
      for (const d of [150, 500]) {
        const { g, dog } = meet("sow", 1000, map);
        g.train = train;
        sendDog(g, at(map, d));
        let last = { x: 0, y: 0 };
        run(g, 14 * HZ, () => {
          const front = frontOf(g);
          const { s, off } = fromLine(line, dog);
          if (front !== null && Math.abs(off) < 26) expect(s > front + 10 || s < front - LONG).toBe(true);
          if (dog.doing === "out" && dog.x === last.x && dog.y === last.y) sat++;
          last = { x: dog.x, y: dog.y };
        });
      }
    // Now and then she had to wait for one.
    expect(sat).toBeGreaterThan(0);
  });
});

describe("the games she is in", () => {
  it("does not include puzzles, foxes or two players", () => {
    expect(dogOf(newPuzzle(PUZZLES[0]))).toBeNull();
    expect(dogOf(newNight(0).g)).toBeNull();
    const ways: Record<Way, boolean> = { yard: true, field: true, rush: true, puzzle: false, fox: false, duel: false, team: true };
    for (const [way, there] of Object.entries(ways)) expect(!!dogOf({ ...newGame(0), way: way as Way })).toBe(there);
  });

  it("includes those that were written down before there was a dog, or in the middle of an errand", () => {
    const { g, dog } = meet("fox", 700);
    const old = copy(g) as Partial<Game>;
    delete old.dog;
    for (const r of old.raiders!) delete (r as Partial<typeof r>).herd;
    const back = saved(old as Game);
    expect(back.dog).toMatchObject({ doing: "home", trips: 0 });
    expect(back.raiders[0].herd).toBe(0);
    set(g, 740);
    run(g, 20);
    const now = saved(g);
    expect(now.dog).toEqual(dog);
    run(g, 5 * HZ);
    run(now, 5 * HZ);
    expect(copy(now.dog)).toEqual(copy(g.dog));
    expect(now.raiders.map((r) => r.d)).toEqual(g.raiders.map((r) => r.d));
  });

  it("has somebody to show to a player with no pointer", () => {
    const { g } = meet("fox", 700);
    const thief = bring(g, "stoat", 300);
    expect(mostWanted(g)!.kind).toBe("fox");
    thief.loot = 1;
    expect(mostWanted(g)).toBe(thief);
    expect(mostWanted(bare(0))).toBeUndefined();
  });
});

describe("Bramble and the later raiders", () => {
  it("has a goat off the hay for good", () => {
    const g = round(bare(0));
    const bale = YARDS[0].bales[0];
    const r = bring(g, "goat", nearestLane(0, bale.x, bale.y).d - 20);
    until(g, () => isGrazing(r));
    r.herd = DRIVE;
    run(g, 2);
    expect(r.sated).toBe(true);
    until(g, () => r.goal < 0);
    expect(hayLeft(g, 0)).toBeGreaterThan(0);
  });

  it("cannot send a ferret with the golden egg down her burrow", () => {
    const g = round(bare(0));
    const { leaves } = burrowOf(0, 0)!;
    const r = bring(g, "ferret", leaves - 30);
    r.gold = true;
    g.golden = false;
    r.herd = DRIVE;
    until(g, () => r.d > leaves + 10);
    expect(r.off).toBe(0);
  });
});
