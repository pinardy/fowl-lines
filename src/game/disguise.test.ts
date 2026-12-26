import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game, Raider, RaiderId, Up } from "./types";
import { pickTarget } from "./aim";
import { spotFor } from "./birds";
import { blast, crow, honey, hurt, shove, stun } from "./blows";
import { IN_VIEW, DISGUISE, EVERY, FROM, REWARD, SURPRISE, disguisedIn, dressedIn, pullOff } from "./disguise";
import { sendDog } from "./dog";
import { sendEarly, sendRound, step } from "./engine";
import { newField } from "./fencing";
import { FLOCK_ORDER } from "./flock";
import { newGame } from "./fresh";
import { LEG, ownRound } from "./legs";
import { bestRun, roll } from "./pumpkins";
import { RAIDERS } from "./raiders";
import { revive } from "./revive";
import { headsIn, queueFor } from "./rounds";
import { STOP, standing } from "./scarecrow";
import { warningKey, warnings } from "./scout";
import { newSeason } from "./season";
import { setPieceOf } from "./setpieces";
import { isStaring } from "./peacock";
import { nightFlight } from "./sorties";
import { useAbility } from "./tricks";
import { bring, copy, names, put, rich, round, run, saved, until, upTo } from "./testing";
import { ROUNDS, YARDS, pathOf } from "./yards";

const all = YARDS.map((_, map) => map);
/** A round on, in an empty yard. */
const yard = (map: number = 0, change: Partial<Game> = {}): Game => round(rich(map, change));
/** Brings one out with his costume on. */
function hen(g: Game, d: number, kind: RaiderId = "fox", hp = 1000): Raider {
  const r = bring(g, kind, d, { hp });
  r.hen = true;
  g.events = [];
  return r;
}
/** Puts a bird down as near to a raider as there is room. */
function beside(g: Game, r: Raider, kind: FlockId, up: Up = [0, 0]): Bird {
  let best = Infinity;
  let at = { x: 0, y: 0 };
  for (let x = r.x - 120; x <= r.x + 120; x += 4)
    for (let y = r.y - 120; y <= r.y + 120; y += 4) {
      const gap = Math.hypot(x - r.x, y - r.y);
      if (gap < best && spotFor(g, kind, x, y).ok) [best, at] = [gap, { x, y }];
    }
  return put(g, kind, at.x, at.y, up);
}
/** Moves a raider back from beside Hector to where a pumpkin will have got on to the path, and has it follow that round the corner. */
function downTheRun(b: Bird, r: Raider) {
  b.s = { ...b.s, bends: 1 };
  r.d -= 100;
}
const UPS: Up[] = [
  [0, 0],
  [3, 0],
  [0, 3],
];

describe("who comes dressed as a hen, and when", () => {
  it("is in a handful of rounds of every yard, the same ones each time, and there is no end to them", () => {
    for (const map of all) {
      const rounds = upTo(ROUNDS).filter((n) => dressedIn(map, n));
      expect(rounds.length, YARDS[map].name).toBeGreaterThanOrEqual(3);
      expect(rounds.length).toBeLessThanOrEqual(6);
      expect(rounds[0]).toBeGreaterThanOrEqual(FROM);
      expect(rounds[0]).toBeLessThan(FROM + EVERY);
      expect(upTo(60).filter((n) => n > ROUNDS && dressedIn(map, n)).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("is never one with a boss in it or anything else on, and there is somebody there to wear it", () => {
    for (const map of [...all, newField().map])
      for (const n of upTo(60)) {
        const dressed = dressedIn(map, n);
        if (!dressed) continue;
        const heads = headsIn(map, n);
        expect(setPieceOf(map, n)).toBe(null);
        expect(heads.some(([kind]) => RAIDERS[kind].boss)).toBe(false);
        expect(heads.find(([kind]) => kind === dressed.kind)![1]).toBeGreaterThan(Math.max(...dressed.which));
      }
  });

  it("gives a costume to somebody who was coming anyway", () => {
    for (const map of all) {
      const g = { ...newGame(map), round: upTo(ROUNDS).find((n) => dressedIn(map, n))! - 1 };
      sendRound(g);
      const dressed = disguisedIn(g, g.sent)!;
      const costumes = g.queue.filter((c) => c.hen);
      expect(costumes.map((c) => c.kind)).toEqual(dressed.which.map(() => dressed.kind));
      expect(g.queue.map(({ hen, ...c }) => c)).toEqual(queueFor(map, g.sent, 0));
      until(g, () => g.raiders.some((r) => r.hen));
    }
  });

  it("goes by a yard's own rounds in a season", () => {
    let some = 0;
    for (const seed of upTo(12)) {
      const g = newSeason([], seed);
      for (const n of upTo(LEG)) {
        expect(disguisedIn(g, n)).toEqual(dressedIn(g.map, ownRound(g, n)));
        if (disguisedIn(g, n)) some++;
      }
    }
    expect(some).toBeGreaterThan(5);
  });

  it("is only in a yard, a field and a game for two on the same side", () => {
    const n = upTo(ROUNDS).find((n) => dressedIn(0, n))!;
    const inWay = (way: string) => {
      const g = { ...newGame(0), round: n - 1, way } as Game;
      sendRound(g);
      return g.queue.some((c) => c.hen);
    };
    expect(["yard", "field", "team"].map(inWay)).toEqual([true, true, true]);
    expect(["puzzle", "fox", "duel", "rush"].map((way) => disguisedIn({ ...newGame(0), way } as Game, n))).toEqual([null, null, null, null]);
    expect(upTo(20).some((n) => disguisedIn(newField(), n))).toBe(true);
  });

  it("comes with its own round when that is sent early", () => {
    const n = upTo(ROUNDS).find((n) => dressedIn(0, n))!;
    const g = { ...newGame(0), round: n - 2 };
    sendRound(g);
    expect(g.queue.some((c) => c.hen)).toBe(false);
    expect(sendEarly(g)).toBe(true);
    expect(g.queue.filter((c) => c.hen).every((c) => c.round === n)).toBe(true);
    expect(g.queue.some((c) => c.hen)).toBe(true);
  });
});

describe("what the birds make of a raider dressed as a hen", () => {
  // The rest are here to go off or to stand in the way, or light him up, and do not pick anybody.
  const aiming = FLOCK_ORDER.filter((kind) => !["tom", "shelly", "pepper", "dot", "wren", "goldie", "peacock"].includes(kind));

  it("is nothing at all: nobody throws, swoops, crows, runs or rolls at him, whatever she has learnt", () => {
    for (const kind of aiming)
      for (const up of UPS) {
        const g = yard();
        const r = hen(g, 700, kind === "puddles" ? "badger" : "fox");
        r.stunUntil = 1e9;
        if (kind === "puddles") {
          // There is no water by the path here, so she is asked about somebody who is.
          const pond = YARDS[1].ponds[0];
          const wet = yard(1);
          const her = put(wet, "puddles", pond.x, pond.y, up);
          const him = hen(wet, 300);
          Object.assign(him, { x: her.x + 30, y: her.y + 30 });
          expect(pickTarget(wet, her)).toBe(null);
          him.hen = false;
          expect(pickTarget(wet, her)).toBe(him);
          continue;
        }
        const b = beside(g, r, kind, up);
        if (kind === "turkey") downTheRun(b, r);
        const said = names(run(g, 240));
        expect(r.hen, `${kind} ${up}`).toBe(true);
        expect(r.hp).toBe(1000);
        expect([g.shots.length, g.pumpkins.length, b.out]).toEqual([0, 0, null]);
        expect(said.filter((t) => ["throw", "honk", "crow", "roll", "swoop"].includes(t))).toEqual([]);
        if (up[0] || up[1]) {
          expect(useAbility(g, b.id), `${kind}'s trick`).toBe(false);
          expect([b.rest, r.hen]).toEqual([0, true]);
        }
        // As soon as it is off him she is after him.
        pullOff(g, r.id);
        let i = 0;
        for (; i < 600 && r.hp >= 1000 && !r.slowUntil && !r.shoved; i++) step(g);
        expect(i, `${kind} ${up}`).toBeLessThan(600);
      }
  });

  it("is nothing to Percy, who does not put his tail up for a hen, nor give her the full show", () => {
    const g = yard();
    const r = hen(g, 700);
    const b = beside(g, r, "peacock", [2, 0]);
    expect(names(run(g, 60))).not.toContain("fan");
    expect(useAbility(g, b.id)).toBe(false);
    pullOff(g, r.id);
    expect(names(run(g, 5))).toContain("fan");
    expect(isStaring(g, r)).toBe(true);
    // One who is dressed up strolls past the full show that is on for somebody else.
    const other = hen(g, 600);
    // He was not dressed yet as he came in, and has had a look.
    Object.assign(other, { d: r.d, gazeUntil: 0, seenUntil: 0 });
    bring(g, "fox", 650);
    expect(useAbility(g, b.id)).toBe(true);
    run(g, 5);
    expect([other.hen, isStaring(g, other)]).toEqual([true, false]);
  });

  it("picks somebody else, though he is further on and tougher", () => {
    const g = yard();
    const r = hen(g, 720, "badger");
    const other = bring(g, "fox", 660, { hp: 500 });
    const b = beside(g, r, "henrietta");
    for (const aim of ["first", "last", "strong", "close"] as const) expect(pickTarget(g, { ...b, aim })).toBe(other);
    // Pinned goes to the toughest there is, near or far.
    const ziggy = put(g, "ziggy", 500, 400, [2, 0]);
    expect(useAbility(g, ziggy.id)).toBe(true);
    expect([r.stunUntil, r.hen]).toEqual([0, true]);
    expect(other.stunUntil).toBeGreaterThan(g.tick);
  });

  it("goes by him with what was meant for somebody else, as do a stone on its way from one to the next, a boot that bounces and a swarm", () => {
    const g = yard();
    const other = bring(g, "fox", 700, { hp: 1e6 });
    const r = hen(g, 710);
    other.stunUntil = r.stunUntil = 1e9;
    const b = beside(g, other, "ziggy");
    run(g, 300);
    expect(other.hp).toBeLessThan(1e6);
    expect([r.hen, r.hp]).toEqual([true, 1000]);
    // Bees go on to the nearest who has none, and there is only him.
    g.towers = [];
    honey(g, other, { ...b.s, slow: 0.5, slowFor: 5, sting: 1, swarm: 1 });
    hurt(g, other, 1e7);
    expect([r.slowUntil, r.hen]).toEqual([0, true]);
  });

  it("does not have goslings run at him, nor count him for a night flight or a pumpkin", () => {
    const g = yard();
    const prey = bring(g, "fox", 700, { hp: 1e6 });
    const r = hen(g, 730);
    prey.stunUntil = r.stunUntil = 1e9;
    const b = beside(g, prey, "goose", [0, 3]);
    b.s = { ...b.s, brood: 2, splash: 0, haul: 0 };
    run(g, 300);
    expect(b.out!.held).toBe(true);
    expect(b.out!.brood.map((one) => one.prey)).toEqual([0, 0]);
    expect(r.hen).toBe(true);
    g.raiders = [r];
    expect(nightFlight(g, beside(g, r, "owl", [2, 0]))).toBe(false);
    expect(bestRun(g, beside(g, r, "turkey"), true)).toBe(null);
  });
});

describe("how the costume comes off", () => {
  it("does when he is tapped, for a little corn, and he stands there long enough to be hit", () => {
    const g = yard();
    const r = hen(g, 700);
    const { corn } = g;
    expect(pullOff(g, r.id)).toBe(true);
    expect(g.corn).toBe(corn + REWARD);
    expect(g.events).toEqual([{ t: "unmasked", x: r.x, y: r.y, n: REWARD }]);
    const { d } = r;
    beside(g, r, "henrietta");
    run(g, SURPRISE - 1);
    expect(r.d).toBe(d);
    expect(r.hp).toBeLessThan(1000);
    run(g, 5);
    expect(r.d).toBeGreaterThan(d);
    // Once is all there is, and it cannot be done to anybody else.
    expect(pullOff(g, r.id)).toBe(false);
    expect(pullOff(g, 999)).toBe(false);
    expect(pullOff(g, bring(g, "fox", 300).id)).toBe(false);
  });

  it("does in the light of a lantern, and not in the light of one that is out", () => {
    const g = yard();
    const r = hen(g, 700);
    const dot = beside(g, r, "dot");
    dot.dimUntil = g.tick + 60;
    run(g, 30);
    expect(r.hen).toBe(true);
    dot.dimUntil = 0;
    const { corn } = g;
    step(g);
    expect([r.hen, r.caught > g.tick, g.corn]).toEqual([false, true, corn]);
  });

  it("does not until he is well clear of the hedge, though there is a lantern right by it", () => {
    const g = yard();
    const r = hen(g, IN_VIEW - 60);
    beside(g, r, "dot");
    run(g, 20);
    expect([r.hen, r.lit]).toEqual([true, true]);
    until(g, () => !r.hen, 60 * 5);
    expect(r.d).toBeGreaterThan(IN_VIEW);
    expect(r.d).toBeLessThan(IN_VIEW + 5);
  });

  it("does when anything hits him, and it does him as much harm as anybody", () => {
    const hits: [string, (g: Game, r: Raider) => void][] = [
      ["blast", (g, r) => blast(g, r.x, r.y, 30, 10, { air: false, under: false })],
      ["stun", (g, r) => stun(g, r, 1)],
      ["shove", (g, r) => shove(g, r, 10)],
      ["honey", (g, r) => honey(g, r, { ...put(g, "clover", 700, 300).s })],
      ["pumpkin", (g, r) => {
        const b = beside(g, r, "turkey");
        downTheRun(b, r);
        r.hen = false;
        const run = bestRun(g, b, true)!;
        r.hen = true;
        roll(g, b, run, b.s, false);
        until(g, () => r.hp < 1000, 300);
      }],
      ["crow", (g, r) => {
        const b = beside(g, r, "rusty");
        const other = bring(g, "fox", r.d - 10, { hp: 100 });
        expect(crow(g, b, 200, 10)).toBe(true);
        expect(other.shoved).toBeGreaterThan(0);
      }],
    ];
    for (const [what, hit] of hits) {
      const g = yard();
      const r = hen(g, 700);
      g.events = [];
      hit(g, r);
      expect(r.hen, what).toBe(false);
      expect(g.events.filter((e) => e.t === "unmasked")).toMatchObject([{ n: 0 }]);
    }
    const g = yard();
    const r = hen(g, 700);
    hurt(g, r, 10);
    expect(r.hp).toBe(990);
  });

  it("does when he treads on Shelly, or walks into Tom", () => {
    const g = yard();
    const r = hen(g, 500);
    const tom = put(g, "tom", pathOf(0).xs[150], pathOf(0).ys[150]);
    until(g, () => !r.hen, 1200);
    expect(tom.hp).toBe(tom.s.hp);
    until(g, () => tom.hp < tom.s.hp, 600);
    const mine = yard();
    const him = hen(mine, 500);
    const shelly = put(mine, "shelly", pathOf(0).xs[150], pathOf(0).ys[150]);
    shelly.age = 1e5;
    expect(names(until(mine, () => !him.hen, 1200))).toContain("boom");
  });

  it("does once he is off with the golden egg, and he is after eggs like anybody else", () => {
    const g = yard(0, { golden: true });
    const r = hen(g, pathOf(0).length - 10);
    const { eggs } = g;
    until(g, () => !r.hen, 600);
    expect([r.gold, g.eggs]).toEqual([true, eggs - RAIDERS.fox.eggs]);
    const plain = yard();
    hen(plain, pathOf(0).length - 10);
    until(plain, () => !plain.raiders.length, 600);
    expect(plain.eggs).toBe(eggs - RAIDERS.fox.eggs);
  });
});

describe("what else he does with it on", () => {
  const goes = (r: Raider, g: Game): number => {
    const { d } = r;
    run(g, 60);
    return r.d - d;
  };

  it("strolls, slower than a fox, and no faster if he is a weasel", () => {
    const fox = yard();
    const pace = goes(hen(fox, 300), fox);
    expect(pace).toBeLessThan(RAIDERS.fox.speed);
    expect(pace).toBeGreaterThan(RAIDERS.fox.speed * 0.7);
    const weasel = yard();
    expect(goes(hen(weasel, 300, "weasel"), weasel)).toBeCloseTo(pace);
    const badger = yard();
    expect(goes(hen(badger, 300, "badger"), badger)).toBeCloseTo(RAIDERS.badger.speed);
  });

  it("stops short at the scarecrow, and is herded by Bramble, with it on", () => {
    const g = yard();
    const r = hen(g, 500);
    const { xs, ys } = pathOf(0);
    g.scarecrow = standing({ x: xs[150], y: ys[150] - 70 });
    until(g, () => r.balk > 0, 900);
    expect(r.balk).toBe(g.tick + STOP * 60);
    expect(r.hen).toBe(true);
    const dogs = yard();
    const him = hen(dogs, 900);
    expect(sendDog(dogs, him)).toBe(true);
    until(dogs, () => him.herd > 0, 900);
    const { d } = him;
    run(dogs, 60);
    expect(him.d).toBeLessThan(d);
    expect(him.hen).toBe(true);
  });

  it("leaves the vegetables and the corn cart alone", () => {
    const garden = YARDS.findIndex((y) => y.beds);
    const g = yard(garden);
    const r = hen(g, 100);
    const plants = [...g.beds];
    until(g, () => r.d > 700, 3000);
    expect([g.beds, r.hen]).toEqual([plants, true]);
  });

  it("can be pulled off with the yard stopped, and is written down with the game", () => {
    const g = yard();
    const r = hen(g, 500);
    const again = saved(g);
    expect(again.raiders).toEqual(g.raiders);
    const { tick } = again;
    expect(pullOff(again, r.id)).toBe(true);
    expect(again.tick).toBe(tick);
    const later = saved(again);
    expect(later.raiders[0].caught).toBe(tick + SURPRISE);
    for (const one of [again, later]) run(one, 300);
    expect(copy(later.raiders)).toEqual(copy(again.raiders));
    // One in the hedge still has it on when the page is read again.
    const n = upTo(ROUNDS).find((n) => dressedIn(0, n))!;
    const sent = { ...newGame(0), round: n - 1 };
    sendRound(sent);
    expect(saved(sent).queue).toEqual(sent.queue);
  });

  it("is on nobody in a game from before there were any", () => {
    const g = copy(yard());
    bring(g, "fox", 500);
    const old = copy(g) as unknown as { raiders: Partial<Raider>[] };
    for (const r of old.raiders) {
      delete r.hen;
      delete r.caught;
    }
    const mended = revive(old as unknown as Game);
    expect(mended.raiders.map((r) => [r.hen, r.caught])).toEqual([[false, 0]]);
    run(mended, 60);
    expect(mended.raiders[0].d).toBeGreaterThan(500);
  });

  it("sees every yard's first one all the way home, in every yard, with nobody there to stop him", () => {
    for (const map of all) {
      const g = yard(map);
      const { kind } = dressedIn(map, upTo(ROUNDS).find((n) => dressedIn(map, n))!)!;
      const r = hen(g, 0, kind);
      until(g, () => !g.raiders.includes(r), 60 * 240);
      expect(g.eggs, YARDS[map].name).toBeLessThan(YARDS[map].eggs);
    }
  });
});

describe("the warning about him", () => {
  const n = upTo(ROUNDS).find((n) => dressedIn(0, n))!;
  const about = (g: Game, met: string[] = [], read = new Set<string>()) => warnings(g, met, read).filter((w) => w.hen);

  it("is given once, before the first there is, and does not hold anything up", () => {
    const g = newGame(0);
    expect(about({ ...g, round: n - 3 })).toEqual([]);
    expect(about({ ...g, round: n - 2 })).toMatchObject([{ round: n, next: false }]);
    const [w] = about({ ...g, round: n - 1 });
    expect(w).toMatchObject({ kind: "fox", round: n, next: true, wait: false, bring: [] });
    expect(about({ ...g, round: n - 1 }, [DISGUISE])).toEqual([]);
    expect(about({ ...g, round: n - 1 }, [], new Set([warningKey(w)]))).toEqual([]);
    expect(about({ ...g, round: n - 1, way: "duel" })).toEqual([]);
  });

  it("is not mistaken for the one about whoever is wearing it", () => {
    expect(warningKey({ kind: "weasel", round: 9, hen: true })).not.toBe(warningKey({ kind: "weasel", round: 9 }));
  });
});
