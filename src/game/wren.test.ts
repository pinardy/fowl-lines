import { describe, expect, it } from "vitest";
import type { Bird, FlockId, Game } from "./types";
import { ABILITIES, heldBack, tricksIn } from "./abilities";
import { canMove, canTakeBack, letGo, move, place, salePrice, sellPrice, spotFor, takeBack, upgrade } from "./birds";
import { hurt } from "./blows";
import { sendRound, step } from "./engine";
import { FLOCK, FLOCK_ORDER } from "./flock";
import { newGame } from "./fresh";
import { hatchling } from "./hatch";
import { CONSOLATION } from "./raccoon";
import { revive } from "./revive";
import { HZ } from "./rounds";
import { canStand, guestSpot, newSeason, nextLeg, settle } from "./season";
import { birdOf, everyBird, withRiders } from "./state";
import { useAbility, useKind } from "./tricks";
import { canCarry, hostOf } from "./wren";
import { bring, copy, put, rich, round, run, saved, until } from "./testing";
import { YARDS, isField, pathOf, pointAt } from "./yards";

// Wren, who sits on somebody else.

const SPOT = [790, 330] as const;
/** Within reach of a raccoon who has come some way. */
const { x, y, dx, dy } = pointAt(pathOf(0, 0), 600);
const BY = [Math.round(x - dy * 46), Math.round(y + dx * 46)] as const;
/** A bird with her on it. */
function pair(g: Game = rich(), kind: FlockId = "henrietta", up: [number, number] = [0, 0], [x, y]: readonly [number, number] = SPOT): { host: Bird; her: Bird } {
  const host = put(g, kind, x, y);
  return { host, her: put(g, "wren", x, y, up) };
}

describe("where she goes", () => {
  it("is on a bird's back, and nowhere else", () => {
    const g = rich();
    expect(spotFor(g, "wren", ...SPOT)).toMatchObject({ ok: false, why: "Wren rides on another bird" });
    const { host, her } = pair(g);
    expect(host.rider).toBe(her);
    expect(hostOf(g, her)).toBe(host);
    expect(g.towers).toEqual([host]);
    expect(everyBird(g)).toEqual([host, her]);
    expect(birdOf(g, her.id)).toBe(her);
    expect([her.x, her.y]).toEqual([host.x, host.y]);
  });

  it("is only on those she is some use to, and one to a back", () => {
    const g = rich();
    pair(g);
    expect(spotFor(g, "wren", ...SPOT)).toMatchObject({ ok: false, why: "Henrietta has one already" });
    put(g, "goldie", 540, 400);
    expect(spotFor(g, "wren", 540, 400)).toMatchObject({ ok: false, why: "Goldie has no use for her" });
    expect(FLOCK_ORDER.filter((kind) => !canCarry(kind)).sort()).toEqual(["goldie", "pepper", "shelly", "tom", "wren"]);
    // If one she could have is near enough as well, it is that one she means.
    put(g, "pip", 588, 400);
    expect(spotFor(g, "wren", 550, 400).ok).toBe(true);
  });

  it("is never in anybody's way", () => {
    const g = rich();
    pair(g);
    expect(g.towers).toHaveLength(1);
    expect(place(g, "pip", SPOT[0] - 60, SPOT[1])).not.toBe(null);
  });

  it("is on another bird whenever that is wanted between rounds, and not during one", () => {
    const g = rich();
    const { host, her } = pair(g);
    const duke = put(g, "duke", 600, 330);
    expect(canMove(g, her)).toBe(true);
    expect(canMove(g, host)).toBe(false);
    const { corn } = g;
    expect(move(g, her.id, 600, 330)).toBe(true);
    expect(duke.rider).toBe(her);
    expect(host.rider).toBe(null);
    expect(g.corn).toBe(corn);
    round(g);
    expect(canMove(g, her)).toBe(false);
  });
});

describe("what she does", () => {
  it("makes her bird quicker, and nobody else", () => {
    const g = rich();
    const host = put(g, "henrietta", ...SPOT);
    const other = put(g, "pip", 600, 330);
    const [rate, his] = [host.s.rate, other.s.rate];
    const her = put(g, "wren", ...SPOT);
    expect(host.s.rate).toBeCloseTo(rate * (1 + her.s.rally));
    expect(other.s.rate).toBeCloseTo(his);
    letGo(g, her.id);
    expect(host.s.rate).toBeCloseTo(rate);
  });

  it("does it for each kind who will have her", () => {
    for (const kind of FLOCK_ORDER.filter(canCarry)) {
      const at: readonly [number, number] = FLOCK[kind].ground === "water" ? [740, 460] : SPOT;
      const g = rich();
      const host = put(g, kind, ...at);
      const { rate, every } = host.s;
      put(g, "wren", ...at);
      expect(rate ? host.s.rate > rate : host.s.every < every, kind).toBe(true);
    }
  });

  it("has her bird put twice as much out with her trick, for a while", () => {
    const shots = (trick: boolean) => {
      const g = round(rich());
      const { her } = pair(g, "henrietta", [2, 0]);
      bring(g, "fox", 380, { hp: 1e5 });
      if (trick) expect(useAbility(g, her.id)).toBe(true);
      return run(g, (ABILITIES.wren!.lasts ?? 0) * HZ).filter((e) => e.t === "throw").length;
    };
    expect(shots(true)).toBeGreaterThan(shots(false) * 1.3);
  });

  it("gets her bird out of a daze with the trick, and does not let one happen with the second blue step", () => {
    const g = round(rich());
    const { host, her } = pair(g, "henrietta", [2, 0]);
    bring(g, "fox", 380, { hp: 1e5 });
    host.stunUntil = g.tick + 600;
    expect(heldBack(g, her)).toBeNull();
    expect(useKind(g, "wren")).toBe(true);
    expect(host.stunUntil).toBeLessThanOrEqual(g.tick);
    const h = round(rich());
    const two = pair(h, "henrietta", [0, 2]);
    two.host.stunUntil = h.tick + 600;
    run(h, 2);
    expect(two.host.stunUntil).toBeLessThanOrEqual(h.tick);
  });

  it("has a button for the trick, like anybody", () => {
    const g = round(rich());
    pair(g, "henrietta", [2, 0]);
    expect(tricksIn(g).map((t) => t.kind)).toContain("wren");
  });
});

describe("when her bird", () => {
  it("is sold, she flies to the nearest one who can have her, and undoing it brings her back", () => {
    const g = rich();
    const { host, her } = pair(g, "henrietta", [1, 0]);
    const near = put(g, "pip", 690, 330);
    put(g, "duke", 560, 330);
    const { corn } = g;
    expect(salePrice(g, host)).toBe(sellPrice(host, g));
    const sold = letGo(g, host.id)!;
    expect(near.rider).toBe(her);
    expect(g.corn).toBe(corn + sold.paid);
    expect(takeBack(g, sold)).toBe(true);
    expect(g.corn).toBe(corn);
    expect(near.rider).toBe(null);
    expect(host.rider).toBe(her);
  });

  it("is the only one there is, she is sold along with it, and comes back along with it", () => {
    const g = rich();
    const { host, her } = pair(g);
    const { corn } = g;
    const price = sellPrice(host, g) + sellPrice(her, g);
    expect(salePrice(g, host)).toBe(price);
    const sold = letGo(g, host.id)!;
    expect(g.corn).toBe(corn + price);
    expect(everyBird(g)).toEqual([]);
    expect(takeBack(g, sold)).toBe(true);
    expect(host.rider).toBe(her);
    expect(g.corn).toBe(corn);
  });

  it("has somebody else on its back by then, she cannot be had back", () => {
    const g = rich();
    const { her } = pair(g);
    const sold = letGo(g, her.id)!;
    expect(canTakeBack(g, sold)).toBe(true);
    put(g, "wren", ...SPOT);
    expect(canTakeBack(g, sold)).toBe(false);
    expect(takeBack(g, sold)).toBe(false);
  });

  it("is carried off by the raccoon, she goes too, and is put back too", () => {
    const g = rich();
    const { host, her } = pair(g, "henrietta", [0, 0], BY);
    round(g);
    const r = bring(g, "raccoon", 520, { hp: 500 });
    until(g, () => r.bird === host);
    expect(g.towers).toEqual([]);
    expect(everyBird(g)).toContain(her);
    expect(saved(g).raiders.find((o) => o.bird)!.bird!.rider!.kind).toBe("wren");
    hurt(g, r, 1e9, { through: true });
    until(g, () => g.towers.includes(host));
    expect(host.rider).toBe(her);
  });

  it("is taken for good, she lets go if there is anybody to go to, and is paid for if there is not", () => {
    for (const alone of [true, false]) {
      const g = rich();
      const { host, her } = pair(g, "henrietta", [0, 0], BY);
      round(g);
      const r = bring(g, "raccoon", 520, { hp: 1e6 });
      until(g, () => r.bird === host);
      const pip = alone ? null : put(g, "pip", 540, 400);
      r.d = 4;
      const { corn } = g;
      until(g, () => !r.bird);
      expect(g.corn - corn).toBe(Math.floor((host.spent + (alone ? her.spent : 0)) * CONSOLATION));
      if (pip) expect(pip.rider).toBe(her);
      else expect(everyBird(g)).toEqual([]);
    }
  });

  it.each(["goose", "owl"] as const)("is the %s, she goes out with it and comes home", (kind) => {
    const g = rich();
    const { host, her } = pair(g, kind);
    round(g);
    bring(g, "fox", 380, { hp: 60 });
    until(g, () => !!host.out, 20 * HZ);
    expect(host.rider).toBe(her);
    run(g, 30);
    if (kind === "goose") expect(Math.hypot(her.x - host.out!.x, her.y - host.out!.y)).toBeLessThan(8);
    until(g, () => !host.out, 60 * HZ);
    run(g, 2);
    expect(Math.hypot(her.x - host.x, her.y - host.y)).toBeLessThan(8);
  });

  it("gets more steps on its rosette, she makes the most of those too", () => {
    const g = rich();
    const { host, her } = pair(g, "duke");
    const plain = rich();
    const alone = put(plain, "duke", ...SPOT, [3, 1]);
    const h = rich();
    const both = put(h, "duke", ...SPOT, [3, 1]);
    put(h, "wren", ...SPOT);
    expect(both.s.rate).toBeCloseTo(alone.s.rate * (1 + her.s.rally));
    for (const path of [0, 0, 0, 1]) expect(upgrade(g, host.id, path)).toBe(true);
    expect(host.s).toEqual(both.s);
    expect(host.rider).toBe(her);
  });
});

describe("the rest of the rules", () => {
  it("count her as one of the two there may be of a kind", () => {
    const g = rich(0, { rules: ["pairs"] });
    pair(g);
    put(g, "pip", 580, 400);
    put(g, "wren", 580, 400);
    put(g, "duke", 520, 480);
    expect(place(g, "wren", 520, 480)).toBe(null);
  });

  it("let her out of an egg like anybody else, for nothing", () => {
    const kinds = new Set(Array.from({ length: 600 }, (_, seed) => hatchling({ ...newGame(0), seed, sat: 1 })));
    expect(kinds).toContain("wren");
    expect(kinds).toContain("turkey");
    const g = rich(0, { gift: "wren" });
    put(g, "henrietta", ...SPOT);
    const { corn } = g;
    expect(place(g, "wren", ...SPOT)).not.toBe(null);
    expect(g.corn).toBe(corn);
    expect(g.gift).toBe(null);
  });

  it("have her along to the next yard, with a bird to sit on or none yet", () => {
    let g: Game = { ...newSeason(), corn: 1e6 };
    for (const map of YARDS.keys()) expect(canStand(map, "wren")).toBe(true);
    let host: Bird | null = null;
    for (let x = 120; x < 940 && !host; x += 20) for (let y = 130; y < 690 && !host; y += 20) host = place(g, "henrietta", x, y);
    const her = put(g, "wren", host!.x, host!.y, [2, 0]);
    g.phase = "won";
    g = nextLeg(g, her.id, 5);
    expect(g.guest?.kind).toBe("wren");
    // There is nobody there for her yet.
    expect(guestSpot(g, 500, 400)).toMatchObject({ ok: false });
    let first: Bird | null = null;
    g.corn = 1e6;
    for (let x = 120; x < 940 && !first; x += 20) for (let y = 130; y < 690 && !first; y += 20) first = place(g, "henrietta", x, y);
    expect(settle(g, first!.x, first!.y)).toBeTruthy();
    expect(first!.rider).toMatchObject({ kind: "wren", up: [2, 0] });
  });

  it("have her written down along with her bird, and an old game without either read", () => {
    const g = round(rich());
    const { her } = pair(g, "duke", [2, 0]);
    const h = saved(g);
    expect(h.towers[0].rider).toMatchObject({ id: her.id, kind: "wren", up: [2, 0] });
    expect(h.towers[0].rider!.s).toEqual(her.s);
    const old = copy(rich()) as Game;
    put(old, "henrietta", ...SPOT);
    const before = copy(old) as Game;
    for (const b of before.towers) delete (b as Partial<Bird>).rider;
    delete (before as Partial<Game>).pumpkins;
    const now = revive(before);
    expect(now.towers[0].rider).toBe(null);
    sendRound(now);
    for (let i = 0; i < 300; i++) step(now);
    expect(withRiders(now.towers)).toHaveLength(1);
    expect(isField(now.map)).toBe(false);
  });
});
