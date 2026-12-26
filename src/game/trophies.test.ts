import { describe, expect, it } from "vitest";
import type { Game, RaiderId, TrophyId } from "./types";
import { readStore, record } from "../ui/store";
import { spotFor } from "./birds";
import { hurt } from "./blows";
import { BREATHER, dogOf, sendDog } from "./dog";
import { sendRound, step } from "./engine";
import { newField } from "./fencing";
import { newGame } from "./fresh";
import { lastBossOf } from "./plans";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { nextLeg, newSeason } from "./season";
import { newRush } from "./showground";
import { bare, bring as send, copy, names, put, rich, round, run, saved, until } from "./testing";
import { useAbility } from "./tricks";
import { RATTLES, TROPHIES, bring, isDouble, isRattling, logsIn, trophiesFrom, trophyIn } from "./trophies";
import { YARDS, isAir, isLoft, pathOf, pointAt } from "./yards";

const EVERY = TROPHIES.map((t) => t.id);
const MAPS = YARDS.map((y, i): [string, number] => [y.name, i]);

/** A yard with a round going on and nobody in it, and this trophy. */
const having = (trophy: TrophyId | null, map: number = 0, change: Partial<Game> = {}): Game => round(rich(map, { trophy, ...change }));
/** How far somebody gets in so many ticks from `d`, with a trophy and without. */
function paces(trophy: TrophyId, kind: RaiderId, d = 300, change: object = {}): [number, number] {
  return [trophy, null].map((it) => {
    const g = having(it);
    const r = send(g, kind, d);
    Object.assign(r, change);
    const from = r.d;
    run(g, 60);
    return Math.abs(r.d - from);
  }) as [number, number];
}

describe("the trophies", () => {
  it("are one for every yard, each from its last boss", () => {
    const from = YARDS.map((_, map) => trophyIn(map)!);
    expect(from.every(Boolean)).toBe(true);
    expect(new Set(from.map((t) => t.id)).size).toBe(YARDS.length);
    from.forEach((t, map) => expect(t.boss).toBe(lastBossOf(map)));
    expect(TROPHIES.every((t) => RAIDERS[t.boss].boss)).toBe(true);
    for (const map of [-1, YARDS.length, 0.5]) expect(trophyIn(map)).toBeUndefined();
  });

  it("are said in a few words each", () => {
    for (const { text } of TROPHIES) expect(text.split(" ").length).toBeLessThanOrEqual(9);
  });

  it("come along to a yard, a season, an open field and a rush, and to nothing else", () => {
    for (const g of [newGame(3), newSeason([], 1), newField([], 1), newRush([], 1)]) expect(bring(g, "scarf").trophy).toBe("scarf");
    for (const way of ["puzzle", "fox", "duel"] as const) expect(bring({ ...newGame(0), way }, "scarf").trophy).toBeNull();
    expect(newGame(0).trophy).toBeNull();
  });

  it("stay with a season from one yard to the next", () => {
    const g = bring(newSeason([], 5), "tusk");
    g.phase = "won";
    expect(nextLeg(g, 0, 6).trophy).toBe("tusk");
  });

  it("are written down with a game, and dropped if they make no sense", () => {
    const g = having("log");
    g.did = { round: 3, times: 2 };
    expect(saved(g)).toMatchObject({ trophy: "log", did: { round: 3, times: 2 } });
    for (const trophy of ["crown", 7, {}, undefined, "toString"]) expect(saved({ ...g, trophy } as unknown as Game).trophy).toBeNull();
    expect(saved({ ...g, way: "duel" } as Game).trophy).toBeNull();
    for (const did of [null, 4, { round: "x", times: 1 }, {}]) expect(saved({ ...g, did } as unknown as Game).did).toEqual({ round: 0, times: 0 });
    const { trophy: _, did: __, ...old } = newGame(0);
    expect(saved(old as Game)).toMatchObject({ trophy: null, did: { round: 0, times: 0 } });
  });
});

describe("what is kept about them", () => {
  it("goes by the yards that have been won, in an old save too", () => {
    const s = readStore({ best: [30, 12], won: [true, false, true] });
    expect(trophiesFrom(s.won)).toEqual(["claw", "dust"]);
    expect(s.trophy).toBeNull();
    const g = { ...newGame(6), round: 30 };
    expect(trophiesFrom(record(s, g).won!)).toEqual(["claw", "dust", "scarf"]);
  });

  it("lets one be brought only from a yard that was won", () => {
    const won = [true, false, true];
    expect(readStore({ won, trophy: "dust" }).trophy).toBe("dust");
    for (const trophy of ["fish", "crown", 3, null, ["dust"], {}]) expect(readStore({ won, trophy } as never).trophy).toBeNull();
    expect(readStore({ trophy: "claw" }).trophy).toBeNull();
  });
});

describe("Bruin's claw", () => {
  it("sends the first one at the henhouse back up the path, and not the next", () => {
    const g = having("claw");
    const long = pathOf(0, 0).length;
    const r = send(g, "fox", long - 3);
    const eggs = g.eggs;
    expect(names(until(g, () => r.token > 0))).toContain("swat");
    until(g, () => !r.token);
    expect(r.d).toBeLessThan(long - 380);
    expect(g.eggs).toBe(eggs);
    until(g, () => !g.raiders.includes(r));
    expect(g.eggs).toBeLessThan(eggs);
  });

  it("does it once a round, however late somebody from an old one is", () => {
    const g = having("claw");
    const long = pathOf(0, 0).length;
    const swats = (of: number) => {
      const r = send(g, "fox", long - 3);
      r.round = of;
      return names(until(g, () => r.token > 0 || !g.raiders.includes(r))).includes("swat");
    };
    expect([swats(4), swats(4), swats(5), swats(4), swats(5), swats(6)]).toEqual([true, false, true, false, false, true]);
  });

  it("hardly moves a boss", () => {
    const g = having("claw");
    const long = pathOf(0, 0).length;
    const r = send(g, "bruin", long - 3);
    until(g, () => r.token > 0);
    until(g, () => !r.token);
    expect(r.d).toBeGreaterThan(long - 130);
  });
});

describe("the ones that slow somebody", () => {
  it("Stilts' fish does it to whoever flies, but not a boss, nor on foot", () => {
    const [with_, without] = paces("fish", "magpie");
    expect(with_ / without).toBeCloseTo(0.8, 1);
    for (const kind of ["fox", "gale"] as const) {
      const [a, b] = paces("fish", kind);
      expect(a).toBeCloseTo(b, 5);
    }
  });

  it("Queenie's bell does it to a thief on the way out", () => {
    const [with_, without] = paces("bell", "fox", 500, { loot: 1 });
    expect(with_ / without).toBeCloseTo(0.6, 1);
    const [a, b] = paces("bell", "fox");
    expect(a).toBeCloseTo(b, 5);
  });

  it("Rime's scarf does it to the first five of a round", () => {
    const g = rich(0, { trophy: "scarf" });
    sendRound(g);
    g.queue = Array.from({ length: 7 }, () => ({ kind: "fox" as const, at: g.tick, round: 1, lane: 0 }));
    step(g);
    expect(g.raiders.map((r) => r.token)).toEqual([1, 1, 1, 1, 1, 0, 0]);
    const from = g.raiders.map((r) => r.d);
    run(g, 60);
    const gone = g.raiders.map((r, i) => r.d - from[i]);
    expect(gone[0] / gone[6]).toBeCloseTo(0.65, 1);
    g.queue = [{ kind: "fox", at: g.tick, round: 2, lane: 0 }];
    step(g);
    expect(g.raiders.at(-1)!.token).toBe(1);
  });
});

describe("Billhook's latch", () => {
  it("keeps everybody at the door for a moment, once each", () => {
    const g = having("latch");
    const long = pathOf(0, 0).length;
    const r = send(g, "fox", long - 80);
    until(g, () => isRattling(g, r));
    const at = r.d;
    let waited = 0;
    until(g, () => !g.raiders.includes(r) || (r.d === at && ++waited < 0));
    expect(waited).toBeGreaterThanOrEqual(RATTLES - 2);
    expect(waited).toBeLessThanOrEqual(RATTLES + 1);
  });
});

describe("the ones for birds and dogs", () => {
  it("Barnacle's spyglass has everybody reach further, and Tusker's tusk is for boots and pumpkins", () => {
    const stats = (trophy: TrophyId | null, kind: "duke" | "henrietta") => {
      const g = having(trophy);
      const b = put(g, kind, 300, 300);
      return b.s;
    };
    expect(stats("spyglass", "henrietta").range / stats(null, "henrietta").range).toBeCloseTo(1.08);
    expect(stats("tusk", "duke").dmg / stats(null, "duke").dmg).toBeCloseTo(1.25);
    expect(stats("tusk", "henrietta")).toEqual(stats(null, "henrietta"));
  });

  it("Luna's dust has a trick ready a quarter sooner", () => {
    const rest = (trophy: TrophyId | null) => {
      const g = having(trophy);
      const at = pointAt(pathOf(0, 0), 400);
      const b = put(g, "henrietta", ...near(g, at.x, at.y), [2, 0]);
      send(g, "wolf", 400);
      expect(useAbility(g, b.id)).toBe(true);
      return b.rest;
    };
    expect(rest("dust") / rest(null)).toBeCloseTo(0.75);
  });

  it("Stoker's whistle halves Bramble's breather", () => {
    const g = having("whistle");
    const dog = dogOf(g)!;
    const r = send(g, "sow", 700, { hp: 1e6 });
    const at = pointAt(pathOf(0, 0), 740);
    expect(sendDog(g, at)).toBe(true);
    Object.assign(dog, { x: at.x, y: at.y });
    until(g, () => dog.doing === "back");
    expect(dog.rest).toBe((BREATHER * HZ) / 2);
    expect(r.hp).toBeGreaterThan(0);
  });

  it("the twins' mittens double one throw in eight", () => {
    const g = having("mittens");
    let doubles = 0;
    for (let i = 0; i < 8000; i++) if (isDouble({ ...g, nextId: i })) doubles++;
    expect(doubles / 8000).toBeCloseTo(1 / 8, 2);
    const thrown = (trophy: TrophyId | null) => {
      const game = having(trophy);
      const at = pointAt(pathOf(0, 0), 400);
      put(game, "henrietta", ...near(game, at.x, at.y));
      const r = send(game, "bruin", 340, { hp: 1e6 });
      return names(run(game, 60 * 60, () => (r.d = 400))).filter((t) => t === "throw").length;
    };
    expect(thrown("mittens") / thrown(null)).toBeCloseTo(1.125, 1);
  });
});

describe("Burdock's carrot", () => {
  it("comes from every tenth one", () => {
    const g = having("carrot");
    const paid = Array.from({ length: 20 }, () => {
      const r = send(g, "fox", 300);
      const before = g.events.length;
      hurt(g, r, 1e4);
      return g.events.slice(before).some((e) => e.t === "corn" && e.n === 15);
    });
    expect(paid.flatMap((yes, i) => (yes ? [i + 1] : []))).toEqual([10, 20]);
  });
});

describe("Gale's feather", () => {
  it("blows somebody back at the first hit only, and a boss hardly", () => {
    for (const [kind, by] of [["wolf", 45], ["bruin", 12]] as const) {
      const g = having("feather");
      const r = send(g, kind, 400, { hp: 1e4 });
      const at = r.d;
      hurt(g, r, 1);
      expect(at - r.d).toBeCloseTo(by);
      hurt(g, r, 1);
      expect(at - r.d).toBeCloseTo(by);
    }
  });
});

describe("Brook's log", () => {
  it.each(MAPS)("lies on every path that is walked in %s, and nowhere else", (_, map) => {
    const g = having("log", map);
    const logs = logsIn(g);
    const walked = YARDS[map].lanes.map((_, lane) => lane).filter((lane) => !isAir(map, lane) && !isLoft(map, lane));
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.length).toBeLessThanOrEqual(walked.length);
    for (const lane of walked) {
      const d = pathOf(map, lane).length - 420;
      // Whichever way the gate would have sent it.
      const r = Object.assign(send(g, "fox", 10), { lane, d });
      until(g, () => r.token > 0 || !g.raiders.includes(r));
      expect(logs.some((at) => Math.hypot(at.x - r.x, at.y - r.y) < 6)).toBe(true);
      expect(r.stunUntil).toBeGreaterThan(g.tick);
      g.raiders = [];
    }
    expect(logsIn(having(null, map))).toEqual([]);
  });

  it("is only tripped over once, and never by a boss or a flyer", () => {
    for (const [kind, trips] of [["fox", 1], ["bruin", 0], ["magpie", 0]] as const) {
      const g = having("log");
      const long = pathOf(0, 0).length;
      const r = send(g, kind, long - 260);
      const seen = names(run(g, 60 * 8, () => r.token && r.d > long - 150 && (r.d = long - 260)));
      expect(seen.filter((t) => t === "tripped").length).toBe(trips);
    }
  });
});

describe("a whole round with each of them", () => {
  it.each(MAPS)("goes to its end in %s, and comes back the same from being written down", (_, map) => {
    for (const id of EVERY) {
      let g = bring({ ...bare(map), eggs: 500, round: 9, sent: 9 }, id);
      sendRound(g);
      run(g, 60 * 7);
      const back = saved(g);
      run(g, 60 * 3);
      run(back, 60 * 3);
      const plain = (one: Game) => copy({ ...one, events: [] });
      expect(plain(back)).toEqual(plain(g));
      for (const r of g.raiders) expect([r.d, r.x, r.y].every(Number.isFinite)).toBe(true);
    }
  });
});

/** Somewhere near a place that a hen can go. */
function near(g: Game, x: number, y: number): [number, number] {
  for (let far = 40; far < 120; far += 10)
    for (let a = 0; a < 12; a++) {
      const at: [number, number] = [x + Math.cos(a / 2) * far, y + Math.sin(a / 2) * far];
      if (spotFor(g, "henrietta", ...at).ok) return at;
    }
  throw new Error("no room");
}
