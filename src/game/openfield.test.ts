import { describe, expect, it } from "vitest";
import type { Game } from "./types";
import { canTakeBack, letGo, move, place, takeBack } from "./birds";
import { sendRound, step } from "./engine";
import { FIRST_FENCES, MORE_FENCES, fencesLeft, lay, newField, setFences, tryFences } from "./fencing";
import { medalsFor } from "./honours";
import { FIELD_ROUNDS, lastRound } from "./legs";
import { ACROSS, COLS, DOWN, FENCES, ROWS, endsOf, fenceBetween, fencesIn, fieldWith, nearestFence, pathRound, postAt, tidy } from "./openfield";
import { queueFor } from "./rounds";
import { strawSpot } from "./moving";
import { copy, put, run, saved, until } from "./testing";
import { PATH_HALF, YARDS, isField, nearestOn, pathOf } from "./yards";
import { readStore, record, slotOf } from "../ui/store";

/** A line of fences going down from one post, or across from it. */
const down = (col: number, row: number, n: number) => Array.from({ length: n }, (_, i) => fenceBetween([col, row + i], [col, row + i + 1]));
const across = (col: number, row: number, n: number) => Array.from({ length: n }, (_, i) => fenceBetween([col + i, row], [col + i + 1, row]));
/** One that goes up and down between fences. */
const COMB = [...down(6, 0, 4), ...down(5, 1, 4), ...down(4, 0, 4), ...down(2, 1, 4), ...down(1, 0, 4)];
/** A field with nobody in it and corn for anything, that has got to a round. */
const field = (round = 0, change: Partial<Game> = {}): Game => ({ ...newField(), scarecrow: null, corn: 1e6, round, sent: round, ...change });
const long = (fences: readonly number[]) => pathRound(fences)!.length;

describe("the yard an open field is", () => {
  it("is never found by anybody who counts or lists the yards", () => {
    const before = { long: YARDS.length, keys: Object.keys(YARDS), all: YARDS.map((y) => y.name) };
    const map = fieldWith(COMB)!;
    expect(isField(map)).toBe(true);
    expect(YARDS[map].lanes).toHaveLength(2);
    expect(YARDS.length).toBe(before.long);
    expect(Object.keys(YARDS)).toEqual(before.keys);
    expect(YARDS.map((y) => y.name)).toEqual(before.all);
    expect([...YARDS].some((y) => y.name === YARDS[map].name)).toBe(false);
    expect(YARDS.findIndex((y) => y.air !== undefined)).toBe(-1);
  });

  it("has one number for the same fences, whatever order they went up in", () => {
    expect(fieldWith([...COMB].reverse())).toBe(fieldWith(COMB));
    expect(fieldWith([])).not.toBe(fieldWith(COMB));
  });

  it("uses its numbers again, and never shows the path of the fences that had one before", () => {
    const seen = new Set<number>();
    for (let a = 0; a < FENCES; a++)
      for (const b of [3, 17, 40]) {
        const map = fieldWith([a, b]);
        if (map === null) continue;
        seen.add(map);
        expect(fencesIn(map)).toEqual(tidy([a, b]));
        expect(pathOf(map).length).toBe(long([a, b]));
      }
    expect(seen.size).toBeLessThanOrEqual(40);
  });
});

describe("the way round the fences", () => {
  it("gets longer with a fence across it, and goes back when that comes down", () => {
    const straight = long([]);
    expect(long(down(4, 0, 4))).toBeGreaterThan(straight);
    expect(long(COMB)).toBeGreaterThan(straight * 2.5);
    expect(long([])).toBe(straight);
  });

  it("keeps clear of every fence and of the pond", () => {
    for (const fences of [[], down(6, 0, 4), COMB, [...across(1, 2, 3), ...down(4, 2, 2), ...across(5, 3, 2)]]) {
      const path = pathRound(fences)!;
      const [pond] = YARDS[fieldWith(fences)!].ponds;
      for (const id of fences) {
        const [a, b] = endsOf(id).map(postAt);
        for (let t = 0; t <= 1; t += 0.1) expect(nearestOn(path, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t).gap).toBeGreaterThan(PATH_HALF);
      }
      for (let i = 0; i < path.n; i++) expect(((path.xs[i] - pond.x) / pond.rx) ** 2 + ((path.ys[i] - pond.y) / pond.ry) ** 2).toBeGreaterThan(1);
    }
  });

  it("is none at all when they close the field off", () => {
    expect(pathRound(down(4, 0, ROWS))).toBeNull();
    expect(pathRound(across(0, 2, COLS))).toBeNull();
    expect(fieldWith(down(4, 0, ROWS))).toBeNull();
  });

  it("is worked out in no time", () => {
    const from = performance.now();
    for (let i = 0; i < 100; i++) pathRound([...COMB, i % FENCES]);
    // A tenth of what there is between one picture and the next would be 1.6.
    expect((performance.now() - from) / 100).toBeLessThan(8);
  });
});

describe("the posts", () => {
  it("have one fence between each two that are next to each other, and its number says which", () => {
    for (let id = 0; id < FENCES; id++) {
      const [a, b] = endsOf(id);
      expect(fenceBetween(a, b)).toBe(id);
      expect(fenceBetween(b, a)).toBe(id);
      const [p, q] = [postAt(a), postAt(b)];
      expect(nearestFence({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })).toBe(id);
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBe(p.y === q.y ? ACROSS : DOWN);
    }
    expect(fenceBetween([0, 0], [1, 0])).toBe(-1);
    expect(fenceBetween([0, 0], [0, 1])).toBe(-1);
    expect(fenceBetween([1, 1], [2, 2])).toBe(-1);
  });
});

describe("putting fences up", () => {
  it("costs nothing, but there are only so many, and one more for each round", () => {
    const g = field();
    const { corn } = g;
    expect(fencesLeft(g)).toBe(FIRST_FENCES);
    expect(setFences(g, COMB.slice(0, FIRST_FENCES), true)).toBe(true);
    expect(fencesLeft(g)).toBe(0);
    expect(tryFences(g, [COMB[FIRST_FENCES]], true).why).toBe("No fences left");
    expect(setFences(g, [COMB[FIRST_FENCES]], true)).toBe(false);
    expect(g.corn).toBe(corn);
    g.round++;
    expect(fencesLeft(g)).toBe(MORE_FENCES);
    expect(setFences(g, [COMB[0]], false)).toBe(true);
    expect(fencesLeft(g)).toBe(MORE_FENCES + 1);
  });

  it("can always be undone, even if there are more up than there should be", () => {
    const g = field(0, { fences: [...COMB] });
    g.map = fieldWith(COMB)!;
    expect(fencesLeft(g)).toBe(0);
    expect(setFences(g, [COMB[0]], true)).toBe(false);
    expect(setFences(g, [COMB[0]], false)).toBe(true);
  });

  it("cannot close the last way through, and changes nothing if it is tried", () => {
    const g = field();
    setFences(g, down(6, 0, 4), true);
    const { map } = g;
    expect(tryFences(g, down(6, 4, 1), true)).toMatchObject({ path: null, why: "Leave a way through" });
    expect(setFences(g, down(6, 4, 1), true)).toBe(false);
    expect(g.map).toBe(map);
    expect(g.fences).toEqual(down(6, 0, 4));
  });

  it("is only done between rounds", () => {
    const g = field();
    sendRound(g);
    expect(setFences(g, [COMB[0]], true)).toBe(false);
    expect(tryFences(g, [COMB[0]], true).why).toBe("Not during a round");
  });

  it("is only shown until it is done", () => {
    const g = field();
    put(g, "tom", 700, 285);
    const was = copy(g);
    const { path } = tryFences(g, down(6, 0, 4), true);
    expect(copy(g)).toEqual(was);
    setFences(g, down(6, 0, 4), true);
    expect(pathOf(g.map).length).toBe(path!.length);
  });

  it("will not send the path through a bird, until she has been moved", () => {
    const g = field();
    const hen = put(g, "henrietta", 890, 450);
    expect(tryFences(g, down(6, 0, 4), true)).toMatchObject({ why: "Henrietta is in the way", bird: hen });
    expect(setFences(g, down(6, 0, 4), true)).toBe(false);
    expect(move(g, hen.id, 700, 420)).toBe(true);
    expect(setFences(g, down(6, 0, 4), true)).toBe(true);
    expect([hen.x, hen.y]).toEqual([700, 420]);
  });

  it("takes those who stand on the path along with it, and leaves them room", () => {
    const g = field(6);
    const three = [put(g, "tom", 700, 285), put(g, "shelly", 640, 290), put(g, "tom", 580, 295)];
    for (const change of [down(6, 0, 4), down(5, 1, 4), down(4, 0, 4)]) {
      expect(setFences(g, change, true)).toBe(true);
      const path = pathOf(g.map);
      for (const b of three) {
        const { gap, d } = nearestOn(path, b.x, b.y);
        expect(gap).toBeLessThan(4);
        expect(Math.abs(d - b.d)).toBeLessThan(8);
        for (const o of three) if (o !== b) expect(Math.hypot(o.x - b.x, o.y - b.y)).toBeGreaterThanOrEqual(39);
      }
    }
  });

  it("has the scarecrow step aside", () => {
    const g: Game = { ...newField(), scarecrow: { ...newField().scarecrow!, x: 890, y: 420 } };
    expect(setFences(g, down(6, 0, 4), true)).toBe(true);
    expect(nearestOn(pathOf(g.map), g.scarecrow!.x, g.scarecrow!.y).gap).toBeGreaterThan(PATH_HALF);
    expect(strawSpot(g, g.scarecrow!.x, g.scarecrow!.y).ok).toBe(true);
  });
});

describe("who comes", () => {
  it("is on the ground if it walks, and goes straight over if it flies", () => {
    const map = fieldWith(COMB)!;
    const queue = Array.from({ length: FIELD_ROUNDS }, (_, i) => queueFor(map, i + 1, 0)).flat();
    for (const { kind, lane } of queue) expect([kind, lane]).toEqual([kind, ["magpie", "hawk", "rook", "cuckoo"].includes(kind) ? YARDS[map].air : 0]);
    expect(queue.some((c) => c.lane === YARDS[map].air)).toBe(true);
    expect(pathOf(map, YARDS[map].air).length).toBeLessThan(long([]));
  });

  it("is the same whatever fences are up, and ends with Bruin", () => {
    const [a, b] = [fieldWith([])!, fieldWith(COMB)!];
    for (let n = 1; n <= FIELD_ROUNDS + 12; n++) {
      expect(queueFor(b, n, 0)).toEqual(queueFor(a, n, 0));
      expect(queueFor(a, n, 0).length).toBeGreaterThan(0);
    }
    expect(queueFor(a, FIELD_ROUNDS, 0).some((c) => c.kind === "bruin")).toBe(true);
    expect(lastRound(field())).toBe(FIELD_ROUNDS);
  });

  it("takes everything if nobody is there to stop it, and it ends", () => {
    const g = field();
    for (let i = 0; i < 12 && g.phase !== "lost"; i++) {
      sendRound(g);
      until(g, (g) => g.phase !== "wave", 60 * 400);
    }
    expect(g.phase).toBe("lost");
    expect(medalsFor(g)).toEqual([]);
  });

  it("wins nothing but the field", () => {
    const g = field(FIELD_ROUNDS - 1);
    sendRound(g);
    g.queue = [];
    g.raiders = [];
    until(g, (g) => g.phase !== "wave");
    expect(g.phase).toBe("won");
    expect(medalsFor(g)).toEqual([]);
    const store = { ...readStore({}), open: g };
    const { field: held, ...rest } = record(store, g);
    expect(held).toEqual({ best: FIELD_ROUNDS, won: true });
    expect(rest).toEqual({});
  });
});

describe("a field that is written down", () => {
  const begun = () => {
    const g = field(12);
    setFences(g, COMB, true);
    put(g, "henrietta", 700, 420, [1, 0]);
    put(g, "tom", 890, 400);
    return g;
  };

  it("is laid out again from its fences, whatever number it had", () => {
    const g = begun();
    for (const map of [g.map, -999, 0, 1e6]) {
      const back = saved({ ...g, map });
      expect(back.fences).toEqual(g.fences);
      expect(pathOf(back.map).length).toBe(pathOf(g.map).length);
      expect(isField(back.map)).toBe(true);
    }
    expect(lay({ map: 3, fences: down(4, 0, ROWS) }).fences).toEqual([]);
  });

  it("goes on in the middle of a round just as it would have", () => {
    const g = begun();
    sendRound(g);
    run(g, 60 * 8);
    const back = saved(g);
    for (let i = 0; i < 60 * 6; i++) {
      step(g);
      step(back);
    }
    expect(copy(back.raiders)).toEqual(copy(g.raiders));
    expect(back.eggs).toBe(g.eggs);
  });

  it("comes back out of the browser in a place of its own", () => {
    const g = begun();
    expect(slotOf(g)).toBe("open");
    const store = readStore(copy({ best: [], open: { ...g, map: -999 } }));
    expect(store.game).toBeNull();
    expect(store.open?.fences).toEqual(g.fences);
    expect(readStore({ best: [], game: { ...copy(g), way: "yard", map: -999 } }).game).toBeNull();
  });

  it("does not trouble a game from before there were fences", () => {
    const { fences, ...old } = copy(begun());
    expect(fences.length).toBeGreaterThan(0);
    const back = saved({ ...old, way: "yard", map: 0 } as Game);
    expect(back.map).toBe(0);
    expect(back.fences).toEqual([]);
  });
});

describe("a sale that is undone after the path has moved", () => {
  it("puts one who stands on it back on it where it is now", () => {
    const g = field();
    const tom = put(g, "tom", 700, 285);
    const sold = letGo(g, tom.id)!;
    setFences(g, down(6, 0, 4), true);
    expect(takeBack(g, sold)).toBe(true);
    expect(nearestOn(pathOf(g.map), tom.x, tom.y).gap).toBeLessThan(4);
  });

  it("cannot be done if the path is where she was, until it is moved off", () => {
    const g = field();
    const sold = letGo(g, put(g, "henrietta", 890, 450).id)!;
    setFences(g, down(6, 0, 4), true);
    expect(canTakeBack(g, sold)).toBe(false);
    expect(takeBack(g, sold)).toBe(false);
    setFences(g, down(6, 0, 4), false);
    expect(takeBack(g, sold)).toBe(true);
  });
});

it("lets any bird be moved between rounds, and none during one", () => {
  const g = field();
  const hen = place(g, "henrietta", 700, 420)!;
  expect(move(g, hen.id, 300, 200)).toBe(true);
  sendRound(g);
  expect(move(g, hen.id, 700, 420)).toBe(false);
});
