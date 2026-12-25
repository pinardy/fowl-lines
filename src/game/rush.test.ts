import { describe, expect, it } from "vitest";
import type { Game } from "./types";
import { canMove, spotFor } from "./birds";
import { loseEggs } from "./mischief";
import { sendEarly, sendRound, step } from "./engine";
import { lastRound, payIn } from "./legs";
import { marketAfter } from "./market";
import { RAIDERS } from "./raiders";
import { headsIn, kindsIn } from "./rounds";
import { BOUTS, LINE_UP, bossTakes, calledOut, groundFor, isFallow, isPlanted, isShowGround, saysOf } from "./rush";
import { rainsIn } from "./river";
import { warnings } from "./scout";
import { UNDER, comesOut } from "./sea";
import { setPieceOf } from "./setpieces";
import { newRush } from "./showground";
import { isFlying } from "./state";
import { crossingOf } from "./strays";
import { bring, copy, put, round, run, saved, until } from "./testing";
import { YARDS, isField } from "./yards";

/** A rush with corn for anything and nobody in the way, with so many bosses seen off already. */
function rush(n: number = 0): Game {
  const g: Game = { ...newRush(), corn: 1e6, scarecrow: null };
  for (let i = 0; i < n; i++) hold(g);
  return g;
}
/** Has the next boss seen off as he comes out. */
function hold(g: Game) {
  sendRound(g);
  g.queue = [];
  g.raiders = [];
  step(g);
}
const isBossy = (kind: keyof typeof RAIDERS) => !!RAIDERS[kind].boss;

describe("the fights", () => {
  it("bring on every last boss there is", () => {
    const seen = new Set(Array.from({ length: BOUTS }, (_, i) => kindsIn(groundFor(i + 1), i + 1)).flat());
    for (const kind of Object.keys(RAIDERS) as (keyof typeof RAIDERS)[]) if (isBossy(kind)) expect(seen).toContain(kind);
  });

  it("are one boss at a time, or a pair, and then all of them", () => {
    LINE_UP.forEach((boss, i) => {
      const n = i + 1;
      const kinds = kindsIn(groundFor(n), n).filter(isBossy);
      if (n < BOUTS) expect(kinds).toEqual([boss]);
      else expect(kinds.length).toBeGreaterThan(10);
      expect(saysOf(n)).not.toBe("");
      expect(calledOut(n)).not.toBe("");
    });
    expect(headsIn(groundFor(1), 1)[0][0]).toBe("reynard");
  });

  it("are all on ground of the same shape, which no list of yards ever comes across", () => {
    const [first, ...rest] = Array.from({ length: BOUTS }, (_, i) => groundFor(i + 1));
    for (const map of rest) for (const what of ["lanes", "ponds", "bales", "trees", "river", "beds", "scarecrow"] as const) expect(YARDS[map][what]).toEqual(YARDS[first][what]);
    expect(YARDS.every((yard) => yard.name !== YARDS[first].name)).toBe(true);
    for (const map of [first, ...rest]) {
      expect(isShowGround(map)).toBe(true);
      expect(isField(map)).toBe(false);
      for (let n = 0; n <= BOUTS; n++) {
        expect(rainsIn(map, n)).toBe(false);
        expect(setPieceOf(map, n)).toBeNull();
      }
    }
    for (let i = 0; i < YARDS.length; i++) expect(isShowGround(i)).toBe(false);
    expect(isShowGround(-40)).toBe(false);
  });
});

describe("a boss rush", () => {
  it("changes the weather as soon as a boss has gone, and leaves everybody where they are", () => {
    const g = rush();
    const birds = [put(g, "henrietta", 560, 480), put(g, "dot", 690, 480), put(g, "puddles", 450, 405)];
    const at = birds.map((b) => [b.x, b.y]);
    for (let n = 1; n <= BOUTS; n++) {
      expect(g.map).toBe(groundFor(n));
      expect(g.beds.some((left) => left > 0)).toBe(isPlanted(n));
      expect(isFallow(g)).toBe(!isPlanted(n));
      hold(g);
      expect(g.round).toBe(n);
      expect(birds.map((b) => [b.x, b.y])).toEqual(at);
    }
    expect(g.phase).toBe("won");
  });

  it("is over after the last of them, with no markets, no dares and nobody sent early", () => {
    const g = rush();
    expect(lastRound(g)).toBe(BOUTS);
    for (let n = 1; n < BOUTS; n++) {
      sendRound(g);
      expect(sendEarly(g)).toBe(false);
      expect(marketAfter(g, n)).toBe(false);
      g.queue = [];
      g.raiders = [];
      step(g);
      expect(g).toMatchObject({ phase: "build", offer: [], owed: 0, dare: null });
    }
  });

  it("pays for each boss, a little more each time", () => {
    const g = rush();
    // That pays as well, for as long as it is there.
    g.golden = false;
    const was = g.corn;
    hold(g);
    expect(g.corn - was).toBe(payIn(g, 1));
    for (let n = 2; n <= BOUTS; n++) expect(payIn(g, n)).toBeGreaterThan(payIn(g, n - 1));
  });

  it("has every boss take ten eggs, a twin half of that, and one of the crowd in the last fight fewer", () => {
    expect(bossTakes({ kind: "burdock", round: 2 })).toBe(10);
    expect(bossTakes({ kind: "lynx", round: 8 })).toBe(5);
    expect(bossTakes({ kind: "burdock", round: BOUTS })).toBeLessThan(5);
    expect(bossTakes({ kind: "bruin", round: BOUTS })).toBe(10);
    const g = round(rush(2));
    const boar = bring(g, "boar", 1900);
    until(g, () => !g.raiders.includes(boar));
    expect(g.eggs).toBe(10);
    loseEggs(g, 10);
    expect(g.eggs).toBe(0);
  });

  it("makes a boss as tough as his fight says, and one of the crowd a good deal less", () => {
    const g = rush(BOUTS - 1);
    sendRound(g);
    until(g, () => g.raiders.some((r) => r.kind === "reynard"));
    const extra = g.raiders.find((r) => r.kind === "reynard")!;
    const last = bring(g, "bruin", 100);
    expect(last.max).toBeGreaterThan(extra.max * 4);
  });

  it("only ever warns of who is next, in a few words", () => {
    const g = rush();
    for (let n = 1; n <= BOUTS; n++) {
      const all = warnings(g, Object.keys(RAIDERS), new Set());
      expect(all[0]).toMatchObject({ kind: LINE_UP[n - 1], next: true, text: saysOf(n) });
      expect(all.every((w) => w.round === n)).toBe(true);
      hold(g);
    }
  });

  it("lets nobody be moved but those on the bank", () => {
    const g = rush();
    expect(canMove(g, put(g, "henrietta", 540, 480))).toBe(false);
    expect(canMove(g, put(g, "henrietta", 792, 480))).toBe(true);
  });

  it("comes back as it was, between bosses and in the middle of one", () => {
    const g = rush(6);
    put(g, "ziggy", 560, 480);
    g.events = [];
    expect(saved(g)).toEqual(copy(g));
    sendRound(g);
    run(g, 60 * 12);
    const back = saved(g);
    expect(back.map).toBe(g.map);
    for (const one of [g, back]) {
      one.events = [];
      run(one, 60 * 20);
    }
    expect(copy(back.raiders)).toEqual(copy(g.raiders));
    expect([back.eggs, back.corn, back.round]).toEqual([g.eggs, g.corn, g.round]);
  });

  it("goes the same way every time", () => {
    const [a, b] = [rush(4), rush(4)];
    for (const g of [a, b]) {
      put(g, "ziggy", 560, 480);
      sendRound(g);
      run(g, 60 * 40);
    }
    expect(copy(a)).toEqual(copy(b));
  });
});

describe("everybody still being himself", () => {
  it("has Barnacle swim up the river and start again from the ford", () => {
    const g = round(rush(4));
    const him = bring(g, "barnacle", 1500, { hp: 400 });
    him.hp = 200;
    until(g, () => him.off === UNDER);
    const ford = comesOut(g.map)!;
    expect(him.d).toBeCloseTo(ford, 0);
    until(g, () => him.off === 0);
    expect(him.d).toBeLessThan(ford + 40);
    // He was before it when he was hurt, so it does him no good.
    const other = bring(g, "barnacle", 300, { hp: 400 });
    other.hp = 200;
    until(g, () => other.off === UNDER);
    expect(other.d).toBeLessThan(400);
  });

  it("has Stilts over the pond, Gale in the air, Rime's ice and Brook's flood", () => {
    const heron = round(rush(3));
    const stilts = bring(heron, "heron", crossingOf(heron.map, 0)!.leaves - 20);
    until(heron, () => stilts.off > 0);
    const windy = round(rush(6));
    const gale = bring(windy, "gale", 300);
    until(windy, () => isFlying(windy, gale), 60 * 30);
    const wet = round(rush(8));
    bring(wet, "beaver", 200);
    until(wet, () => wet.dam > wet.tick);
    hold(wet);
    expect(wet.dam).toBe(0);
    const white = rush(9);
    sendRound(white);
    until(white, () => white.glaze.length > 0);
    hold(white);
    expect(white.glaze).toEqual([]);
  });

  it("has room for a flock on the grass, on the path and on the water", () => {
    const g = rush();
    let grass = 0;
    for (let x = 100; x < 940; x += 42) for (let y = 110; y < 700; y += 42) if (spotFor(g, "henrietta", x, y).ok) grass++;
    expect(grass).toBeGreaterThan(80);
    expect(spotFor(g, "puddles", 450, 405).ok).toBe(true);
    expect(spotFor(g, "tom", 630, 400).ok).toBe(true);
  });
});
