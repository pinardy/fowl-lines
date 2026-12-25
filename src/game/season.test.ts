import { describe, expect, it } from "vitest";
import type { Game, Season } from "./types";
import { heldBack, tricksIn } from "./abilities";
import { place, sell, sellPrice, setAim, spotFor, upgrade } from "./birds";
import { playOn, sendRound, step } from "./engine";
import { newGame } from "./fresh";
import { canSit, sit } from "./hatch";
import { RULES } from "./honours";
import { EGGS_BACK, LEG, lastRound, legCorn, legRounds, ownRound, payIn, toughIn } from "./legs";
import { marketAfter } from "./market";
import { MAX_EGGS } from "./mischief";
import { isOn, whyNotEarly } from "./overlap";
import { PERKS } from "./perks";
import { revive } from "./revive";
import { rainsNext } from "./river";
import { kindsIn, queueFor, roundPay, toughness } from "./rounds";
import { warnings } from "./scout";
import { GUEST, LONG, canStand, choices, eggsNext, guestSpot, heldSoFar, isOver, newSeason, nextLeg, nextYard, routeOf, settle } from "./season";
import { setPieceOf } from "./setpieces";
import { bring, put, rich, round, saved } from "./testing";
import { useAbility, useKind } from "./tricks";
import { ROUNDS, YARDS } from "./yards";
import { readStore, record, slotOf } from "../ui/store";

/** How many yards there are in one. */
const all = Math.min(LONG, YARDS.length);
/** The leg of a season that is played in this yard. */
const legIn = (map: number, change: Partial<Game> = {}): Game => {
  // One that is not among those picked takes the place of the fifth.
  const picked = routeOf();
  const route = picked.includes(map) ? picked : picked.map((m, i) => (i === 4 ? map : m));
  const season = { route, leg: route.indexOf(map) };
  return { ...newGame(map, change.rules), season, corn: 1e6, ...change };
};
/** Sends the next round and has nobody turn up. */
function hold(g: Game) {
  expect(sendRound(g)).toBe(true);
  g.queue = [];
  step(g);
}
function holdLeg(g: Game): Game {
  while (g.phase === "build") {
    hold(g);
    g.owed = 0;
    g.offer = [];
  }
  expect(g.phase).toBe("won");
  return g;
}
/** Somewhere a kind of bird can go. */
function free(g: Game, kind: Parameters<typeof spotFor>[1]): [number, number] {
  for (let x = 100; x < 940; x += 20) for (let y = 110; y < 700; y += 20) if (spotFor({ ...g, rules: [], guest: null }, kind, x, y).ok) return [x, y];
  throw new Error(`nowhere for ${kind}`);
}

describe("the rounds of a leg", () => {
  it("goes through nine yards at the most, once each and the easy ones first", () => {
    const more = [...YARDS, { ...YARDS[0], grade: "Medium" as const }, { ...YARDS[0], grade: "Hard" as const }, { ...YARDS[0], grade: "Hard" as const }];
    for (const yards of [YARDS, more, YARDS.slice(0, 5)])
      for (let seed = 1; seed < 40; seed++) {
        const route = routeOf(seed, yards);
        expect(route).toHaveLength(Math.min(LONG, yards.length));
        expect(new Set(route).size).toBe(route.length);
        const grades = route.map((map) => ["Easy", "Medium", "Hard"].indexOf(yards[map].grade));
        expect(grades).toEqual([...grades].sort());
        expect(yards[route[0]].grade).toBe("Easy");
        expect(routeOf(seed, yards)).toEqual(route);
      }
    // They are not the same ones every time, and in the end they all get a turn.
    expect(new Set(Array.from({ length: 200 }, (_, i) => routeOf(i + 1, more)).flat()).size).toBe(more.length);
  });

  it("picks ten of the yard's own, in order, and ends with its last", () => {
    for (const legs of [1, 7, 9, 12])
      for (let leg = 0; leg < legs; leg++) {
        const rounds = legRounds({ route: Array(legs).fill(0), leg });
        expect(rounds).toHaveLength(LEG);
        expect(rounds[LEG - 1]).toBe(ROUNDS);
        expect(rounds.every((r, i) => r >= 1 && (!i || r > rounds[i - 1]))).toBe(true);
      }
  });

  it("leaves an ordinary game just as it was", () => {
    const g = newGame(0);
    expect(lastRound(g)).toBe(ROUNDS);
    for (let n = 1; n <= ROUNDS + 20; n++) {
      expect(ownRound(g, n)).toBe(n);
      expect(payIn(g, n)).toBe(roundPay(n));
      expect(toughIn(g, n)).toBe(toughness(n));
    }
  });

  it("gets harder along the season, and pays for the rounds that are left out", () => {
    const route = routeOf();
    const last = route.map((map, leg) => toughIn({ ...newGame(map), season: { route, leg } }, LEG));
    expect(last).toEqual([...last].sort((a, b) => a - b));
    expect(last[0]).toBeLessThan(toughness(ROUNDS));
    for (const [leg, map] of route.entries()) {
      const season: Season = { route, leg };
      const g = { ...newGame(map), season };
      expect(legCorn(map, season)).toBeGreaterThanOrEqual(YARDS[map].corn);
      for (let n = 1; n < LEG; n++) expect(payIn(g, n)).toBeGreaterThan(roundPay(ownRound(g, n)));
      expect(payIn(g, LEG)).toBe(roundPay(ROUNDS));
    }
  });

  it("sends who comes in the yard's own round, counted as this one", () => {
    for (const map of routeOf()) {
      const g = legIn(map);
      g.round = g.sent = LEG - 1;
      sendRound(g);
      expect(g.sent).toBe(LEG);
      expect(g.queue.map((c) => c.kind)).toEqual(queueFor(map, ROUNDS, 0).map((c) => c.kind));
      expect(g.queue.every((c) => c.round === LEG)).toBe(true);
      expect(whyNotEarly(g)).toBe("The last round");
      const heads = kindsIn(map, ROUNDS);
      while (!g.raiders.length) step(g);
      expect(heads).toContain(g.raiders[0].kind);
    }
  });

  it("has the weather of the yard's own round", () => {
    for (const map of routeOf()) {
      const g = legIn(map);
      for (let n = 1; n <= LEG; n++) {
        const piece = setPieceOf(map, ownRound(g, n));
        g.round = n - 1;
        g.phase = "build";
        if (YARDS[map].river) expect(rainsNext(g)).toBe(ownRound(g, n) % 4 === 0);
        round(g);
        for (const one of ["fog", "moon"] as const) expect(isOn(g, one)).toBe(piece === one);
        expect(!!g.cart).toBe(piece === "cart");
        g.cart = null;
      }
    }
  });

  it("has two markets, and a last round that ends it", () => {
    const g = newSeason();
    expect(Array.from({ length: LEG }, (_, i) => i + 1).filter((n) => marketAfter(g, n))).toEqual([3, 6]);
    for (let i = 0; i < 3; i++) hold(g);
    expect(g).toMatchObject({ round: 3, owed: 1 });
    expect(g.offer.length).toBeGreaterThan(0);
    expect(holdLeg(g)).toMatchObject({ round: LEG, medals: [] });
    // There is no going on past it here.
    playOn(g);
    expect(g).toMatchObject({ phase: "won", onward: false });
  });

  it("only warns about those who have been met before if it matters", () => {
    const g = newSeason();
    const kinds = (met: string[]) => {
      const seen = new Set<string>();
      for (g.round = 0; g.round < LEG; g.round++) for (const w of warnings(g, met, new Set())) seen.add(w.kind);
      return seen;
    };
    expect(kinds([]).size).toBeGreaterThan(5);
    const met = YARDS.flatMap((_, map) => Array.from({ length: ROUNDS }, (_, i) => kindsIn(map, i + 1)).flat());
    const late = kinds(met);
    expect(late.has("badger")).toBe(false);
    expect(late.has("reynard")).toBe(true);
  });
});

describe("from one leg to the next", () => {
  it("carries the eggs over, with a few back, and leaves the corn", () => {
    const g = holdLeg(newSeason(["swift"], 5));
    Object.assign(g, { eggs: 9, eggsLost: 11, seenOff: 70, corn: 5000 });
    const next = nextLeg(g, 0, 6);
    expect(next).toMatchObject({ eggs: 9 + EGGS_BACK, eggsLost: 11, seenOff: 70, rules: ["swift"], round: 0, phase: "build", guest: null, map: g.season!.route[1], towers: [], perks: [] });
    expect(next.corn).toBe(legCorn(next.map, next.season!));
    expect(heldSoFar(next)).toBe(LEG);
    g.eggs = MAX_EGGS - 1;
    expect(eggsNext(g)).toBe(MAX_EGGS);
  });

  it("brings one bird along, with her rosettes and her tally, for nothing", () => {
    const g = newSeason();
    g.corn = 1e6;
    const duke = put(g, "duke", ...free(g, "duke"), [2, 1]);
    duke.tally = 42;
    setAim(g, duke.id, "strong");
    holdLeg(g);
    let next = nextLeg(g, duke.id, 2);
    expect(next.guest).toMatchObject({ id: GUEST, kind: "duke", up: [2, 1], tally: 42, aim: "strong", spent: 0 });
    // Written down and read again while she waits.
    next = saved(next);
    const { corn } = next;
    const at = free(next, "duke");
    expect(settle(next, 5, 5)).toBeNull();
    expect(next.corn).toBe(corn);
    expect(next.guest).not.toBeNull();
    const b = settle(next, ...at)!;
    expect(b).toMatchObject({ kind: "duke", up: [2, 1], tally: 42, aim: "strong", spent: 0 });
    expect(b.id).toBeGreaterThan(0);
    expect(b.s.dmg).toBe(duke.s.dmg);
    expect(next).toMatchObject({ corn, guest: null });
    expect(settle(next, ...at)).toBeNull();
    // She is no way to bring corn along.
    expect(sellPrice(b, next)).toBe(0);
    sell(next, b.id);
    expect(next.corn).toBe(corn);
  });

  it("brings Tom along with all the health he has earned", () => {
    const g = newSeason();
    g.corn = 1e6;
    const tom = put(g, "tom", ...free(g, "tom"), [2, 0]);
    tom.hp = 1;
    const next = nextLeg(holdLeg(g), tom.id, 2);
    const b = settle(next, ...free(next, "tom"))!;
    expect(b.hp).toBe(b.s.hp);
    expect(b.s.hp).toBe(tom.s.hp);
  });

  it("counts her in for Two of a kind, but always leaves room for her", () => {
    const g = newSeason(["pairs"]);
    g.corn = 1e6;
    const pip = put(g, "pip", ...free(g, "pip"));
    const next = nextLeg(holdLeg(g), pip.id, 2);
    next.corn = 1e6;
    put(next, "pip", ...free(next, "pip"));
    const at = free(next, "pip");
    expect(place(next, "pip", ...at)).toBeNull();
    expect(guestSpot(next, ...at).ok).toBe(true);
    expect(settle(next, ...at)).not.toBeNull();
    expect(place(next, "pip", ...free(next, "pip"))).toBeNull();
  });

  it("does not offer anybody who could not stand in the next yard, or who is outdone", () => {
    for (const map of YARDS.keys()) {
      expect(canStand(map, "henrietta")).toBe(true);
      expect(canStand(map, "puddles")).toBe(YARDS[map].ponds.length > 0 || !!YARDS[map].river || !!YARDS[map].sea);
    }
    const g = newSeason();
    g.corn = 1e6;
    const best = put(g, "pip", ...free(g, "pip"), [2, 1]);
    best.tally = 5;
    put(g, "pip", ...free(g, "pip"), [1, 1]);
    const blue = put(g, "pip", ...free(g, "pip"), [0, 2]);
    const veteran = put(g, "pip", ...free(g, "pip"));
    veteran.tally = 9;
    put(g, "shelly", ...free(g, "shelly"));
    put(g, "puddles", ...free(g, "puddles"));
    const ids = choices(g).map((c) => c.bird.id);
    expect(ids).toContain(best.id);
    expect(ids).toContain(blue.id);
    expect(ids).toContain(veteran.id);
    expect(ids).toHaveLength(4);
    // Whoever came along can go on, put down or not.
    holdLeg(g);
    const next = holdLeg(nextLeg(g, best.id, 2));
    expect(choices(next).map((c) => c.bird.id)).toEqual([GUEST]);
    expect(nextLeg(next, GUEST, 3).guest).toMatchObject({ kind: "pip", up: [2, 1], tally: 5 });
  });

  it("can be held to the very end", () => {
    let g = newSeason();
    for (let leg = 1; leg < all; leg++) {
      holdLeg(g);
      expect(isOver(g)).toBe(false);
      expect(nextYard(g)).toBe(g.season!.route[leg]);
      g = nextLeg(g, 0, leg);
    }
    holdLeg(g);
    expect(isOver(g)).toBe(true);
    expect(heldSoFar(g)).toBe(all * LEG);
    const won = newGame(0);
    won.phase = "won";
    expect(isOver(won)).toBe(false);
  });
});

describe("what is kept about seasons", () => {
  it("keeps a season and an ordinary game side by side", () => {
    const [game, away] = [newGame(1), newSeason()];
    hold(away);
    const s = readStore({ game, away });
    expect(s.game).toMatchObject({ map: 1, season: null });
    expect(s.away).toMatchObject({ round: 1, season: { leg: 0, route: away.season!.route } });
    expect([slotOf(s.game!), slotOf(s.away!)]).toEqual(["game", "away"]);
  });

  it("loads a game and a store from before there were any", () => {
    const { season: _, guest: __, ...old } = newGame(2);
    const g = revive(old as Game);
    expect(g).toMatchObject({ season: null, guest: null });
    const s = readStore({ best: [30], won: [true], game: old as Game });
    expect(s.game).toMatchObject({ map: 2, season: null });
    expect(s).toMatchObject({ away: null, season: { best: 0, won: false, ruled: [] } });
  });

  it("lets go of a season that makes no sense", () => {
    for (const season of [null, { route: [0, 99], leg: 0 }, { route: [1, 0], leg: 0 }, { route: "x", leg: 0 }])
      expect(readStore({ away: { ...newGame(0), season } as unknown as Game }).away).toBeNull();
  });

  it("does not count towards the yard's own record", () => {
    const blank = readStore({});
    let g = holdLeg(newSeason(["keeps"]));
    let s = { ...blank, ...record(blank, g) };
    expect(s).toMatchObject({ best: blank.best, won: blank.won, medals: blank.medals, ruled: blank.ruled, season: { best: LEG, won: false, ruled: [] } });
    for (let leg = 1; leg < all; leg++) g = holdLeg(nextLeg(g, 0, leg));
    s = { ...s, ...record(s, g) };
    expect(s.season).toEqual({ best: all * LEG, won: true, ruled: ["keeps"] });
    expect(record(s, newSeason()).season).toEqual(s.season);
    expect(readStore(s).season).toEqual(s.season);
  });
});

describe("no tricks", () => {
  it("has nobody do one", () => {
    expect(RULES.map((r) => r.id)).toContain("notricks");
    for (const rules of [[], ["notricks"]] as Game["rules"][]) {
      const g = round(rich(0, { rules }));
      const b = put(g, "tom", ...free(g, "tom"), [2, 0]);
      bring(g, "fox", 200);
      const can = !rules.length;
      expect(tricksIn(g)).toHaveLength(can ? 1 : 0);
      expect(heldBack(g, b)).toBe(can ? null : "unearned");
      expect(PERKS.find((p) => p.id === "encore")!.use!(g)).toBe(can);
      if (can) continue;
      expect(useAbility(g, b.id)).toBe(false);
      expect(useKind(g, "tom")).toBe(false);
      // Her rosettes are as good as ever.
      expect(upgrade(g, b.id, 0)).toBe(true);
    }
  });
});

/** A Henrietta in the first place there is for one. */
const henIn = (g: Game) => {
  for (let x = 100; x < 940; x += 20) for (let y = 110; y < 700; y += 20) if (spotFor(g, "henrietta", x, y).ok) return put(g, "henrietta", x, y);
  throw new Error("nowhere to put her");
};

describe("an egg under a hen in a season", () => {
  it("can be given in time to hatch before the leg is over, and is not one the nests would make up for later", () => {
    const g = newSeason([], 3);
    Object.assign(g, { corn: 1000, round: 1, sent: 1 });
    const hen = henIn(g);
    expect(canSit(g, hen)).toBe(false);
    g.round = g.sent = 2;
    expect(canSit(g, hen)).toBe(true);
    g.round = g.sent = 7;
    expect(canSit(g, hen)).toBe(false);
    g.round = g.sent = 6;
    expect(sit(g, hen.id)).toBe(true);
    Object.assign(g, { phase: "won", round: 10 });
    expect(nextLeg(g, hen.id, 4)).toMatchObject({ sat: 1, eggs: Math.min(30, g.eggs + 3) });
  });

  it("does not make way for the bird who came along, though they are the same kind", () => {
    const g = newSeason([], 3);
    g.corn = 1000;
    const hen = henIn(g);
    g.phase = "won";
    const next = nextLeg(g, hen.id, 4);
    next.gift = "henrietta";
    const spot = henIn(newGame(next.map));
    expect(settle(next, spot.x, spot.y)).not.toBeNull();
    expect(next).toMatchObject({ gift: "henrietta", guest: null });
  });
});
