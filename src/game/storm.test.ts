import { describe, expect, it } from "vitest";
import type { Game, Raider, RaiderId } from "./types";
import { sendEarly, sendRound, step } from "./engine";
import { newField } from "./fencing";
import { DARK, inDark, isDim } from "./ground";
import { CURLED_FOR } from "./hedgehog";
import { ownRound } from "./legs";
import { BOSS_SINGES, SINGES, STUNS } from "./lightning";
import { moveHim } from "./moving";
import { WAITING } from "./railway";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { NOTICED, USED_TO, hasMagpie, newScarecrow, standing } from "./scarecrow";
import { newSeason } from "./season";
import { setPieceOf } from "./setpieces";
import { BEAT, FADES, RING, WARNING, dread, isBrewing, isStormy, lastBolt, stormsNext } from "./storm";
import { bare, bring, copy, put, rich, run, saved, upTo, yardOf } from "./testing";
import { ROUNDS, YARDS, pathOf, pathsOf, pointAt } from "./yards";
import type { Way } from "./types";

const stormIn = (map: number): number => upTo(ROUNDS).find((n) => setPieceOf(map, n) === "storm") ?? 0;
const STORMY = YARDS.map((_, map) => map).filter(stormIn);
const MEADOW = yardOf("Long Meadow");
const ROUND = stormIn(MEADOW);

/** A place beside the path, and how far along that is level with it. */
const LEVEL = 700;
const at = pointAt(pathOf(MEADOW), LEVEL);
/** Room for a hen right beside him. */
const HEN = [at.x - at.dy * 60 + at.dx * 46, at.y + at.dx * 60 + at.dy * 46] as const;
const SPOT = { x: at.x - at.dy * 60, y: at.y + at.dx * 60 };

/** A yard on the eve of its storm, with him in it. */
const eve = (map = MEADOW, change: Partial<Game> = {}): Game => rich(map, { round: stormIn(map) - 1, scarecrow: map === MEADOW ? standing(SPOT) : newScarecrow(map), ...change });
/** A storm that nobody turns up to, or at any rate not for a long while. */
function storm(map = MEADOW, change: Partial<Game> = {}): Game {
  const g = eve(map, change);
  sendRound(g);
  g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
  g.events = [];
  return g;
}
/** Goes on until so many ticks before the next bolt. */
const nearly = (g: Game, before = 1) => run(g, BEAT - (g.storm % BEAT) - before);
/** Stands somebody so far along. */
const stand = (r: Raider, d: number) => {
  const { x, y } = pointAt(pathOf(MEADOW), d);
  Object.assign(r, { d, x, y, stunUntil: 0, balk: 1, wait: 1e6 });
};
/** Somebody put down beside him just before one, who has it all to feel. */
function struck(g: Game, kind: RaiderId, change: Partial<Raider> = {}, d = LEVEL): Raider {
  nearly(g, 3);
  const r = bring(g, kind, d, { hp: 1000 });
  stand(r, d);
  Object.assign(r, change);
  step(g);
  return r;
}

describe("the beat of a storm", () => {
  it("is the same from when its round begins, in every yard that has one", () => {
    expect(STORMY.length).toBeGreaterThan(5);
    for (const map of STORMY) {
      const g = storm(map);
      const bolts: number[] = [];
      for (let t = 1; t <= BEAT * 3 + 10; t++) for (const e of run(g, 1)) if (e.t === "bolt") bolts.push(t);
      expect(bolts, YARDS[map].name).toEqual([BEAT, BEAT * 2, BEAT * 3]);
    }
  });

  it("can be seen coming, and only for a moment", () => {
    const g = storm();
    run(g, BEAT - WARNING - 1);
    expect(dread(g)).toBe(0);
    let was = 0;
    for (let i = 0; i < WARNING; i++) {
      run(g, 1);
      expect(dread(g)).toBeGreaterThanOrEqual(was);
      was = dread(g);
    }
    expect(was).toBeGreaterThan(0.95);
    run(g, 1);
    expect(dread(g)).toBe(0);
    expect(lastBolt(g)).toEqual({ n: 1, ago: 0 });
  });

  it("goes on through whatever is sent on top of it, and is over with its own round", () => {
    const g = eve();
    sendRound(g);
    run(g, 100);
    expect(sendEarly(g)).toBe(true);
    run(g, 20);
    expect(g.storm).toBe(120);
    g.raiders = [];
    g.queue = [{ kind: "fox", at: 1e9, round: ROUND + 1, lane: 0 }];
    step(g);
    expect(g.round).toBe(ROUND);
    expect(g.phase).toBe("wave");
    expect(isStormy(g)).toBe(false);
    expect(isDim(g)).toBe(false);
    run(g, 1);
    expect(g.storm).toBe(0);
    expect(run(g, BEAT * 2).filter((e) => e.t === "bolt")).toEqual([]);
  });

  it("begins when it is sent early on top of another round, and not before", () => {
    const g = eve(MEADOW, { round: ROUND - 2 });
    sendRound(g);
    run(g, 200);
    expect([isStormy(g), stormsNext(g), isBrewing(g), g.storm]).toEqual([false, true, false, 0]);
    sendEarly(g);
    run(g, 30);
    expect([isStormy(g), g.storm]).toEqual([true, 30]);
  });

  it("leaves the last bolt to fade when it was that which ended it", () => {
    const g = storm();
    nearly(g, 3);
    const fox = bring(g, "fox", LEVEL);
    g.queue = [];
    stand(fox, LEVEL);
    fox.hp = 0.1;
    step(g);
    expect(g.phase).toBe("build");
    expect(lastBolt(g)).toEqual({ n: 1, ago: 0 });
    run(g, FADES + 2);
    expect(g.storm).toBe(0);
  });

  it("is kept in a saved game, and one from before there were storms has none until the next", () => {
    const g = eve();
    put(g, "henrietta", 790, 400);
    sendRound(g);
    run(g, BEAT + 40);
    const other = saved(g);
    expect(other).toEqual({ ...copy(g), events: [] });
    for (const game of [g, other]) run(game, BEAT * 3);
    expect({ ...copy(other), events: [] }).toEqual({ ...copy(g), events: [] });
    const old = copy(g) as Partial<Game>;
    delete old.storm;
    const back = revive(old as Game);
    expect(back.storm).toBe(0);
    run(back, BEAT);
    expect(back.events.some((e) => e.t === "bolt")).toBe(true);
  });
});

describe("a bolt of lightning", () => {
  it("stuns whoever is near him, on foot or on the wing, and hurts them a little", () => {
    for (const kind of ["fox", "magpie", "bucket", "hawk", "goat"] as const) {
      const g = storm();
      const r = struck(g, kind);
      expect(r.stunUntil - g.tick, kind).toBe(STUNS * HZ);
      expect(r.hp, kind).toBeCloseTo(1000 * (1 - SINGES));
      const { d } = r;
      run(g, STUNS * HZ - 1);
      expect(r.d, kind).toBe(d);
      run(g, HZ * 2);
      expect(r.d, kind).toBeGreaterThan(d);
    }
  });

  it("does nothing to anybody further off, and reaches past where flyers go round him", () => {
    expect(RING).toBeGreaterThan(NOTICED + 20);
    const g = storm();
    const far = struck(g, "fox", {}, LEVEL + 260);
    expect(Math.hypot(far.x - SPOT.x, far.y - SPOT.y)).toBeGreaterThan(RING + 20);
    expect([far.stunUntil, far.hp]).toEqual([0, 1000]);
  });

  it("is less to a boss", () => {
    const g = storm();
    const bruin = struck(g, "bruin");
    expect(bruin.stunUntil - g.tick).toBe(STUNS * 0.4 * HZ);
    expect(bruin.hp).toBeCloseTo(1000 * (1 - BOSS_SINGES));
  });

  it("does not reach underground, down a burrow, under the sea or into a tunnel", () => {
    for (const [kind, change] of [["mole", {}], ["ferret", { off: 1 }], ["stoker", { off: WAITING }]] as [RaiderId, Partial<Raider>][]) {
      const g = storm();
      const r = struck(g, kind, change);
      expect([r.stunUntil, r.hp], kind).toEqual([0, 1000]);
    }
    const g = storm();
    expect(struck(g, "mole", { shownUntil: 1e9 }).stunUntil).toBeGreaterThan(0);
  });

  it("stuns a hedgehog, rolled up or not, and does not make him roll up", () => {
    const g = storm();
    const hog = struck(g, "hedgehog");
    expect(hog.stunUntil).toBeGreaterThan(g.tick);
    expect([hog.curls, hog.curlUntil]).toEqual([0, 0]);
    const h = storm();
    const ball = struck(h, "hedgehog", { curls: 1, curlUntil: 1e5 + CURLED_FOR });
    expect(ball.stunUntil).toBeGreaterThan(h.tick);
    expect(ball.hp).toBeCloseTo(1000 * (1 - SINGES));
    expect(ball.overUntil).toBe(0);
  });

  it("never touches a bird, not even one under a raccoon's arm", () => {
    const g = eve();
    const hen = put(g, "henrietta", ...HEN);
    sendRound(g);
    g.queue = [{ kind: "fox", at: 1e9, round: g.sent, lane: 0 }];
    nearly(g, 3);
    const raccoon = bring(g, "raccoon", LEVEL, { hp: 1000 });
    stand(raccoon, LEVEL);
    raccoon.bird = { ...copy(hen), id: 999 };
    const before = [hen.hp, hen.stunUntil];
    step(g);
    expect(raccoon.stunUntil).toBeGreaterThan(g.tick);
    expect([hen.hp, hen.stunUntil]).toEqual(before);
    expect([raccoon.bird.hp, raccoon.bird.stunUntil]).toEqual(before);
  });

  it("pays for whoever it sees off", () => {
    const g = storm();
    const { corn, seenOff } = g;
    struck(g, "fox", { hp: 1 });
    expect(g.seenOff).toBe(seenOff + 1);
    expect(g.corn).toBeGreaterThan(corn);
  });

  it("strikes him where he has been moved to", () => {
    const g = eve();
    expect(moveHim(g, 540, 480)).toBe(true);
    sendRound(g);
    const [bolt] = run(g, BEAT).filter((e) => e.t === "bolt");
    expect(bolt).toMatchObject({ x: 540, y: 480, hit: true });
  });

  it("strikes something else if there is no scarecrow, and stuns nobody", () => {
    const g = storm(MEADOW, { scarecrow: null });
    const fox = struck(g, "fox");
    expect(g.events.filter((e) => e.t === "bolt")).toMatchObject([{ hit: false }]);
    expect([fox.stunUntil, fox.hp]).toEqual([0, 1000]);
  });
});

describe("the magpie on his arm", () => {
  it("is gone with the first bolt, and never comes back", () => {
    const g = storm(MEADOW, { scarecrow: { ...standing(SPOT), rounds: USED_TO } });
    expect(hasMagpie(g.scarecrow!)).toBe(true);
    nearly(g);
    expect(hasMagpie(g.scarecrow!)).toBe(true);
    step(g);
    expect(hasMagpie(g.scarecrow!)).toBe(false);
    g.scarecrow!.rounds = 40;
    expect(hasMagpie(saved(g).scarecrow!)).toBe(false);
  });

  it("may still come if she was not there to be frightened", () => {
    const g = storm();
    run(g, BEAT);
    g.scarecrow!.rounds = USED_TO;
    expect(hasMagpie(g.scarecrow!)).toBe(true);
  });
});

describe("the dark in a storm", () => {
  it("is as hard to see in as fog, but not by a lantern, and goes with the storm", () => {
    const g = eve();
    const [dot, near, far] = [put(g, "dot", 790, 400), put(g, "henrietta", 790, 340), put(g, "henrietta", 540, 480)];
    const whole = far.s.range;
    sendRound(g);
    expect([inDark(g, near), inDark(g, far), inDark(g, dot)]).toEqual([false, true, false]);
    expect(far.s.range).toBeCloseTo(whole * (1 - DARK));
    g.queue = [];
    step(g);
    expect(g.phase).toBe("build");
    expect(far.s.range).toBe(whole);
  });
});

describe("where there are storms", () => {
  it("is in an open field and a season as well", () => {
    const field = newField();
    field.round = 11;
    expect(stormsNext(field)).toBe(true);
    sendRound(field);
    expect(run(field, BEAT).some((e) => e.t === "bolt")).toBe(true);
    // In a leg of ten rounds it is the yard's own round that counts, and not the number of it.
    const g = newSeason([], 1);
    g.map = MEADOW;
    const [n] = upTo(10).filter((n) => ownRound(g, n) === ROUND);
    g.round = n - 1;
    expect(stormsNext(g)).toBe(true);
    g.round = n;
    expect(stormsNext(g)).toBe(false);
  });

  it("is in no other way of playing", () => {
    for (const way of ["puzzle", "fox", "duel", "rush"] satisfies Way[]) {
      const g = eve(MEADOW, { way });
      expect(isBrewing(g)).toBe(false);
      g.phase = "wave";
      g.sent = ROUND;
      expect([isStormy(g), isDim(g)]).toEqual([false, false]);
      g.queue = [{ kind: "fox", at: 1e9, round: ROUND, lane: 0 }];
      expect(run(g, BEAT * 2).filter((e) => e.t === "bolt")).toEqual([]);
      expect(g.storm).toBe(0);
    }
  });

  it("can hold a whole round with him anywhere he may stand", () => {
    for (const map of STORMY) {
      const g = eve(map, { eggs: 2000 });
      const path = pathsOf(map)[0];
      const mid = pointAt(path, path.length / 2);
      for (const side of [60, -60, 80, -80]) if (moveHim(g, mid.x - mid.dy * side, mid.y + mid.dx * side)) break;
      put(g, "tom", path.xs[Math.floor(path.n * 0.6)], path.ys[Math.floor(path.n * 0.6)]);
      sendRound(g);
      for (let i = 0; i < HZ * 200 && g.phase === "wave"; i++) step(g);
      expect(g.phase, YARDS[map].name).toBe("build");
      expect(JSON.stringify(copy(g))).not.toContain("null,null");
    }
  });
});

it("is nothing to a yard that has not got one now", () => {
  const g = bare();
  sendRound(g);
  run(g, 600);
  expect(g.storm).toBe(0);
});
