import { describe, expect, it } from "vitest";
import type { Game, KitId } from "./types";
import { spotFor } from "./birds";
import { sendRound, step } from "./engine";
import { fencesLeft, layWhy, newField, setFences, tryFences } from "./fencing";
import { putThing, takeUp, thingsLeft, tryWithout } from "./kit";
import { FENCES, KIT, fenceBetween, pathsRound, postAt } from "./openfield";
import { codeOf, fieldFrom, hasBeaten, inFours, isOf, mendRival, rivalField, toBeat } from "./swap";
import { copy, put, saved, until } from "./testing";
import { bring } from "./trophies";
import { canSwing, swingWicket } from "./wicket";
import { YARDS, pathOf, pathsOf, pointAt } from "./yards";
import { carryOn, furthest, isRecord, playOf, readStore, record, slotOf } from "../ui/store";

const LETTERS = "0123456789ACDEFGHJKMNPQRTVWXY";
const down = (col: number, row: number, n: number) => Array.from({ length: n }, (_, i) => fenceBetween([col, row + i], [col, row + i + 1]));
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** These were made by the first version. They have to read just so in every one that comes after it, so nothing here is ever to be changed. */
const OLD: readonly (readonly [code: string, round: number, fences: readonly number[], kit: readonly (readonly [KitId, number, number])[]])[] = [
  ["1RC3G8WJ8H3J67N2", 0, [13, 31, 35, 38, 39, 41, 49, 54], [["hay", 730, 494]]],
  ["1N089A62ET5R", 3, [18, 35, 54, 55], [["mud", 155, 521]]],
  ["197RYT1718KYTFKQWQ", 7, [16, 18, 31, 39, 54], [["hay", 218, 341], ["hay", 266, 552]]],
  ["14WYEWPKG2AN4NE43P03", 12, [2, 3, 14, 29, 31, 34, 36, 39, 40, 41, 48, 54], [["pond", 260, 258], ["pond", 512, 654], ["pond", 638, 390], ["mud", 921, 264]]],
  ["13MPJKVMQC4EN5D43DPC", 14, [30, 31, 34, 46], [["pond", 764, 654], ["mud", 769, 438], ["mud", 841, 342], ["hay", 494, 143]]],
  ["2WH651VFNAK8XFXMCR0", 19, [8, 36, 50], [["pond", 386, 258], ["pond", 638, 522], ["mud", 919, 264], ["hay", 117, 323], ["gate", 449, 522]]],
  ["TJRXP9WJN6Y9HH3WYCY20F", 24, [], [["pond", 134, 390], ["pond", 764, 522], ["pond", 890, 654], ["mud", 918, 262], ["hay", 152, 201], ["hay", 317, 597], ["hay", 863, 182]]],
];

/** A field that somebody has laid out as they pleased, by the only ways there are to do it. */
function laid(round: number, rnd: () => number, goes: number = 70): Game {
  const g: Game = { ...newField(), scarecrow: null, round, sent: round };
  for (let i = 0; i < goes; i++) {
    const at = { x: 71 + rnd() * 880, y: 60 + rnd() * 660 };
    if (rnd() < 0.5) setFences(g, [Math.floor(rnd() * FENCES)], rnd() < 0.85);
    else if (rnd() < 0.15 && g.kit.length) takeUp(g, g.kit[Math.floor(rnd() * g.kit.length)]);
    else {
      const kind = KIT[Math.floor(rnd() * KIT.length)];
      const ways = pathsRound(g.fences, g.kit)!;
      const way = ways[Math.floor(rnd() * ways.length)];
      putThing(g, kind, kind === "mud" ? pointAt(way, rnd() * way.length) : at);
    }
  }
  return g;
}
/** One with everything in it. */
function full(): Game {
  const g: Game = { ...newField(), scarecrow: null, round: 14, sent: 14 };
  expect(setFences(g, [...down(6, 0, 4), ...down(5, 1, 4), ...down(4, 0, 4)], true)).toBe(true);
  const { x, y } = postAt([5, 2]);
  expect(putThing(g, "gate", { x, y: y + 66 })).toBe(true);
  expect(putThing(g, "mud", pointAt(pathOf(g.map), 700))).toBe(true);
  expect(putThing(g, "hay", { x: 300.4, y: 200.6 })).toBe(true);
  expect(putThing(g, "pond", { x: 200, y: 650 })).toBe(true);
  return g;
}

describe("a code", () => {
  it("says the same field back, whatever has been put in it", () => {
    const rnd = dice(17);
    const seen = new Set<KitId>();
    for (let i = 0; i < 90; i++) {
      const g = laid(Math.floor(rnd() * 30), rnd);
      const code = codeOf(g);
      expect(code).not.toBe("");
      const { field, why } = fieldFrom(code);
      expect(why).toBe("");
      expect(field).toEqual({ fences: g.fences, kit: g.kit, round: g.round });
      for (const k of g.kit) seen.add(k.kind);
      // In no order but its own, and the same after it has been written down.
      expect(codeOf({ ...g, fences: [...g.fences].reverse(), kit: [...g.kit].reverse() })).toBe(code);
      expect(codeOf(saved(g))).toBe(code);
      for (const c of code) expect(LETTERS).toContain(c);
      expect(code.length).toBeLessThan(50);
    }
    expect(seen.size).toBe(KIT.length);
  });

  it("is short", () => {
    expect(codeOf({ fences: down(6, 0, 4), kit: [], round: 0 }).length).toBeLessThan(12);
    expect(codeOf(full()).length).toBeLessThan(24);
  });

  it("can be had for anything there can be, as far as it goes", () => {
    const g = laid(99, dice(5), 400);
    expect(g.kit.length).toBeGreaterThan(12);
    expect(fieldFrom(codeOf(g)).field).toEqual({ fences: g.fences, kit: g.kit, round: 99 });
    expect(fieldFrom(codeOf({ ...full(), round: 140 })).field?.round).toBe(99);
    // No way through, or more than there could have been by then.
    expect(codeOf({ fences: down(6, 0, 5), kit: [], round: 9 })).toBe("");
    expect(codeOf({ fences: [...down(6, 0, 4), ...down(5, 1, 4), ...down(4, 0, 4)], kit: [], round: 1 })).toBe("");
  });

  it("does not mind how it is typed, or what is round it", () => {
    const g = full();
    const code = codeOf(g);
    const four = inFours(code).join(" ");
    const seen = code.replace(/0/g, "o").replace(/1/g, "l").replace(/2/g, "z").replace(/5/g, "s").replace(/8/g, "b").replace(/V/g, "u");
    const typed = [code, code.toLowerCase(), four, `  ${four.toLowerCase()}\n`, inFours(code).join("-"), four.replace(/ /g, "\u00a0"), seen, seen.toUpperCase()];
    const sent = [`https://example.com/fowl-lines/#field=${code}`, `Can you beat round 14? https://example.com/#field=${code} Good luck!`, `Fowl Lines. Can you beat round 14? Code: ${four}`];
    for (const text of [...typed, ...sent]) expect([text, fieldFrom(text).code]).toEqual([text, code]);
  });

  it("goes on being good for ever", () => {
    for (const [code, round, fences, kit] of OLD) {
      const { field, why } = fieldFrom(code);
      expect([code, why]).toEqual([code, ""]);
      expect(field!.round).toBe(round);
      expect(field!.fences).toEqual(fences);
      expect(field!.kit.map((k) => [k.kind, Math.round(k.x), Math.round(k.y)])).toEqual(kit);
      expect(codeOf(field!)).toBe(code);
    }
  });
});

describe("a code that has gone wrong", () => {
  const code = codeOf(full());
  const bad = (text: unknown) => {
    const read = fieldFrom(text as string);
    expect([text, read.field, read.code]).toEqual([text, null, ""]);
    expect(read.why.length).toBeLessThan(40);
    expect(read.why).not.toMatch(/[<>&]/);
    return read.why;
  };

  it("is found out if any one letter is another, or two have changed places", () => {
    for (let i = 0; i < code.length; i++) {
      for (const c of LETTERS) if (c !== code[i]) bad(code.slice(0, i) + c + code.slice(i + 1));
      if (i && code[i] !== code[i - 1]) bad(code.slice(0, i - 1) + code[i] + code[i - 1] + code.slice(i + 1));
    }
  });

  it("is found out if some of it is missing, or there is more", () => {
    for (let i = 1; i < code.length; i++) {
      bad(code.slice(0, i));
      bad(code.slice(i));
      bad(code.slice(0, i) + code.slice(i + 1));
    }
    for (const c of LETTERS) bad(code + c);
    bad(`0${code}`);
    bad(code + code);
  });

  it("is refused whatever it is, in one short line, and at once", () => {
    for (const text of [undefined, null, 7, {}, [], ["A"], () => 1]) bad(text);
    for (const text of ["", " ", "\n", "-", "#field=", "https://example.com/#field="]) expect(bad(text)).toBe("");
    const nonsense = ["<img src=x onerror=alert(1)>", "<script>alert(1)</script>", `<b>${code}</b>`, "🐔🐓🥚", `${code}🐔`, "ГДЕ КУРЫ", "ひよこ", "ÅÄÖ", "ａｂｃ", "ıſß", "\u0000", "\ud800", "%00", "%E0%A4%A", "__proto__", "constructor", "NaN", "-1", "1e9", "0", "00000", "0x10", "{}", "https://example.com/", "javascript:alert(1)", `${code}!`];
    for (const text of nonsense) expect(bad(text)).not.toBe("");
    const from = performance.now();
    for (const c of ["Y", "0", " ", "🐔", "9"]) for (const n of [110, 111, 4000, 1e6]) bad(c.repeat(n));
    expect(performance.now() - from).toBeLessThan(2000);
  });

  it("never brings anything down, and never makes a field that is not one", () => {
    const rnd = dice(99);
    // With the check put right, as somebody up to something would.
    const checked = (n: bigint): string => {
      let left = n * 841n + (n % 839n);
      let out = "";
      for (; left > 0n; left /= 29n) out = LETTERS[Number(left % 29n)] + out;
      return out;
    };
    let good = 0;
    for (let i = 0; i < 1500; i++) {
      let n = 0n;
      for (let j = Math.floor(rnd() * 34); j >= 0; j--) n = n * 65536n + BigInt(Math.floor(rnd() * 65536));
      // Half of them for short, so that some have a chance.
      if (i % 2) n %= 10n ** 18n;
      const text = checked((n / 8n) * 8n + 1n);
      const { field, code } = fieldFrom(text);
      if (!field) continue;
      good++;
      expect(code).toBe(text);
      const paths = pathsRound(field.fences, field.kit)!;
      expect(paths[0].length).toBeGreaterThan(880);
      expect(field.fences.length).toBeLessThanOrEqual(8 + field.round);
      expect(field.kit.length).toBeLessThanOrEqual(1 + field.round / 4);
      expect(field.kit.filter((k) => k.kind === "gate").length).toBeLessThan(2);
      for (const k of field.kit) expect([Number.isFinite(k.x), Number.isFinite(k.y)]).toEqual([true, true]);
    }
    expect(good).toBeGreaterThan(5);
  });

  it("says so if it is from a game newer than this one", () => {
    let left = 12345n * 8n + 2n;
    left = left * 841n + (left % 839n);
    let text = "";
    for (; left > 0n; left /= 29n) text = LETTERS[Number(left % 29n)] + text;
    expect(bad(text)).toBe("That code is from a newer game");
  });
});

describe("a friend's field", () => {
  const theirs = (g: Game = full()) => rivalField(fieldFrom(codeOf(g)).field!, [], 5);

  it("lies just as its maker's does, down to the last point of the path", () => {
    const rnd = dice(3);
    for (let i = 0; i < 25; i++) {
      const g = i ? laid(Math.floor(rnd() * 26), rnd) : full();
      const f = theirs(g);
      expect(f.fences).toEqual(g.fences);
      expect(f.kit).toEqual(g.kit);
      expect(pathsOf(f.map).map((p) => [...p.xs, ...p.ys])).toEqual(pathsOf(g.map).map((p) => [...p.xs, ...p.ys]));
      expect(copy(YARDS[f.map])).toEqual(copy(YARDS[g.map]));
    }
  });

  it("goes the same way in every tick of a round", () => {
    const maker = { ...full(), corn: 5000, seed: 1 };
    const f = theirs(maker);
    // In the same round, with the same birds, and with whatever else a friend starts afresh the same.
    const friend: Game = { ...f, round: 14, sent: 14, corn: 5000, seed: 1, scarecrow: null };
    for (const g of [maker, friend]) {
      put(g, "henrietta", 300, 201, [1, 0]);
      const { x, y } = pointAt(pathOf(g.map), 300);
      const at = [60, -60].flatMap((by) => [{ x: x + by, y }, { x, y: y + by }]).find((at) => spotFor(g, "pip", at.x, at.y).ok)!;
      put(g, "pip", at.x, at.y);
      sendRound(g);
    }
    for (let i = 0; i < 60 * 40; i++) {
      if (i === 60 * 9) for (const g of [maker, friend]) expect(swingWicket(g)).toBe(true);
      for (const g of [maker, friend]) step(g);
      if (i % 30) continue;
      expect(copy(friend.raiders)).toEqual(copy(maker.raiders));
      expect([friend.eggs, friend.corn, friend.seenOff]).toEqual([maker.eggs, maker.corn, maker.seenOff]);
    }
    expect(maker.seenOff + maker.raiders.filter((r) => r.hp < r.max).length).toBeGreaterThan(0);
  });

  it("has everything there from the first round, and begins like any other", () => {
    const f = theirs();
    const mine = newField();
    expect([f.round, f.corn, f.eggs, f.phase, f.towers.length]).toEqual([0, mine.corn, mine.eggs, "build", 0]);
    expect(f.fences.length).toBeGreaterThan(8);
    expect(f.scarecrow).not.toBeNull();
    expect(toBeat(f)).toBe(14);
    expect(canSwing(f)).toBe(true);
    put(f, "henrietta", 300, 201);
    expect(f.towers).toHaveLength(1);
  });

  it("cannot be laid out another way", () => {
    const f = { ...theirs(), round: 18, sent: 18 };
    expect(fencesLeft(f) + thingsLeft(f)).toBeGreaterThan(0);
    const before = copy(f);
    expect(layWhy(f)).not.toBe("");
    expect(setFences(f, [f.fences[0]], false)).toBe(false);
    expect(setFences(f, down(1, 0, 1), true)).toBe(false);
    expect(tryFences(f, [f.fences[0]], false).why).toBe(layWhy(f));
    for (const kind of KIT) expect(putThing(f, kind, { x: 300, y: 330 })).toBe(false);
    expect(tryWithout(f, f.kit[0]).why).toBe(layWhy(f));
    expect(takeUp(f, f.kit[0])).toBe(false);
    expect(copy(f)).toEqual(before);
  });

  it("has been beaten once it has been held for longer, and not before", () => {
    const f = theirs({ ...full(), round: 14 });
    for (const [round, still] of [[0, 14], [13, 14], [14, 14], [15, 0], [20, 0]] as const) {
      f.round = round;
      expect([round, toBeat(f), hasBeaten(f)]).toEqual([round, still, !still]);
    }
    expect(hasBeaten({ ...full(), rival: null })).toBe(false);
    expect(hasBeaten({ ...f, rival: { round: 0 } })).toBe(false);
  });

  it("is sent on with whichever round was better", () => {
    const f = theirs();
    const code = codeOf(full());
    expect(codeOf({ ...f, round: 3 })).toBe(code);
    expect(fieldFrom(codeOf({ ...f, round: 17 })).field?.round).toBe(17);
    expect(isOf({ ...f, round: 17 }, code)).toBe(true);
    expect(isOf({ ...f, rival: null }, code)).toBe(false);
    expect(isOf(null, code)).toBe(false);
  });
});

describe("a friend's field that is written down", () => {
  const friend = () => rivalField(fieldFrom(codeOf(full())).field!, [], 5);

  it("has no trophy in it, not even one that was written down there", () => {
    expect(bring(friend(), "scarf").trophy).toBeNull();
    expect(saved({ ...friend(), trophy: "scarf" }).trophy).toBeNull();
    expect(saved(bring(newField(), "scarf")).trophy).toBe("scarf");
  });

  it("is kept apart from the player's own, and either can be gone on with", () => {
    const [mine, theirs] = [full(), friend()];
    put(theirs, "henrietta", 300, 201);
    expect([slotOf(mine), slotOf(theirs)]).toEqual(["open", "visit"]);
    const store = readStore(copy({ open: { ...mine, map: -999 }, visit: { ...theirs, map: -998 } }));
    expect(store.open?.rival).toBeNull();
    expect(store.visit?.rival).toEqual({ round: 14 });
    expect(store.visit?.towers).toHaveLength(1);
    expect(store.visit?.fences).toEqual(theirs.fences);
    // Not in one another's place.
    expect(readStore(copy({ open: theirs, visit: mine }))).toMatchObject({ open: null, visit: null });
  });

  it("goes on just as it would have, in the middle of a round", () => {
    const g = { ...friend(), corn: 5000 };
    put(g, "henrietta", 300, 201);
    sendRound(g);
    for (let i = 0; i < 500; i++) step(g);
    const back = carryOn(g);
    for (let i = 0; i < 600; i++) for (const one of [g, back]) step(one);
    expect(copy(back.raiders)).toEqual(copy(g.raiders));
    expect(back.rival).toEqual({ round: 14 });
  });

  it("is no record of the player's own, nor does it win anything", () => {
    const g = { ...friend(), round: 19, sent: 19 };
    sendRound(g);
    Object.assign(g, { queue: [], raiders: [] });
    until(g, (g) => g.phase !== "wave");
    expect(g.phase).toBe("won");
    expect(g.medals).toEqual([]);
    const store = readStore({});
    expect(record(store, g)).toEqual({});
    expect(furthest(store, g)).toBe(14);
    expect(isRecord(furthest(store, g), g)).toBe(true);
  });

  it("begins again as the same field", () => {
    const g = { ...friend(), round: 16 };
    const again = playOf(g)!.begin([], 9, 0, g);
    expect(again).toMatchObject({ round: 0, seed: 9, rival: { round: 14 }, fences: g.fences, kit: g.kit });
  });

  it("does not trouble a game from before there were any", () => {
    const { rival, ...old } = copy(full());
    expect(rival).toBeNull();
    expect(saved(old as Game).rival).toBeNull();
    expect(saved({ ...old, rival: { round: 9 }, way: "yard", map: 0 } as Game).rival).toBeNull();
    for (const round of [NaN, -1, 1.5, 100, "9", null, {}]) expect(mendRival({ way: "field", rival: { round } as Game["rival"] })).toBeNull();
    expect(mendRival({ way: "field", rival: "yes" as unknown as Game["rival"] })).toBeNull();
  });
});
