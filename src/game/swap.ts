import type { Game, KitId, Laid, Path, Point, RuleId } from "./types";
import { hayWhy, newField, setLay } from "./fencing";
import { FROM_DOOR, FROM_HEDGE, endsOf, gateIn, lieWith, pathsRound, postAt, tidyKit } from "./openfield";
import { STEP, YARDS, pointAt } from "./yards";

// An open field as a short code, for a friend to play the way round that somebody built, and hold it for longer.
//
// A code says which fences are up, what else has been put down, and how many rounds were held. Nothing in it says who made
// it. The raiders in a field are always the same ones, so there is no call for its seed, which only says what the market has.
//
// All of it is one big number. Each part is a set of places out of all that there are, and there is a way of counting
// through every such set, so the number of the one it is says it all, with nothing to spare and in no order that could be
// another. That number is written in 29 letters, with two more to check it by.
//
// **A code has to be good for ever**, so how one is read must never change. That goes for the numbers just below, which are
// this file's own and not anybody else's. If something about them has to be different, that is version 2, and version 1
// stays as it is beside it. The letters, the check and the place the version has are the same in every one.
//
// It comes from a stranger, and may be anything at all. So it is read as if it were nonsense until it is shown not to be,
// and in the end the field it makes is written out again, and has to come to the same code.

/** No letter that could be taken for another. One that somebody types all the same is taken for what they saw. */
const LETTERS = "0123456789ACDEFGHJKMNPQRTVWXY";
const TAKEN_FOR: Record<string, string> = { O: "0", I: "1", L: "1", Z: "2", S: "5", B: "8", U: "V" };
const BASE = LETTERS.length;
/** What is left over by this is the check. It is the biggest prime there is room for in two letters, so one wrong letter, or two the wrong way round, never gets by. */
const CHECK = 839;
/** Longer than this it cannot be a code, and nor can a message with one in it be longer than that. */
const LONGEST = 110;
const MESSAGE = 4000;

const VERSION = 1;
const VERSIONS = 8;
/** Rounds held are from 0 to one less than this. */
const ROUNDS_SAID = 100;
/** Places there are for a fence, or for a gate in the place of one, and for a pond, one for each square. */
const FENCE_PLACES = 58;
const ACROSS = 7;
const DOWN = 5;
/** Where the middle of a bale can be, to the nearest unit. */
const HAY = { x0: 106, y0: 100, wide: 829, high: 591 };
/** Mud goes by the points of the path. The way with the gate open comes after the one with it shut. It would take more yard than there is to have this many. */
const MUD_PLACES = 2400;
/** The most fences and other things that anybody can have who has held so many rounds. */
const mostFences = (round: number): number => 8 + round;
const mostThings = (round: number): number => 1 + Math.floor(round / 4);
/** How far apart two patches of mud and two bales are at least, less a little for what is lost to whole units. */
const MUD_APART = 119;
const HAY_APART = 52;

/** What is in a code. */
export interface Swapped {
  fences: number[];
  kit: Laid[];
  /** How many rounds its maker held. */
  round: number;
}

// Counting through sets. Those of the same size go in order of their biggest, and then of their next biggest, and so on.

/** In how many ways so many can be picked out of `n`. */
function ways(n: number, some: number): bigint {
  if (some > n) return 0n;
  let out = 1n;
  for (let i = 0; i < some; i++) out = (out * BigInt(n - i)) / BigInt(i + 1);
  return out;
}
/** Which of the sets as big as it is this one is. */
const setNumber = (set: readonly number[]): bigint => [...set].sort((a, b) => a - b).reduce((sum, at, i) => sum + ways(at, i + 1), 0n);
/** The set of so many out of `places` that has this number. */
function setOf(number: bigint, some: number, places: number): number[] {
  const out: number[] = [];
  for (let i = some; i > 0; i--) {
    let [low, high] = [0, places];
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (ways(mid, i) <= number) low = mid;
      else high = mid;
    }
    number -= ways(low, i);
    out.unshift(low);
  }
  return out;
}

/** How many there are of each thing. */
type Shape = Record<KitId, number>;
let shapes: Shape[] | null = null;
/** Every such count there can be, the fewest things first. */
function allShapes(): readonly Shape[] {
  if (shapes) return shapes;
  shapes = [];
  for (let all = 0; all <= mostThings(ROUNDS_SAID - 1); all++)
    for (let gate = 0; gate <= Math.min(1, all); gate++)
      for (let pond = 0; pond <= all - gate; pond++) for (let mud = 0; mud <= all - gate - pond; mud++) shapes.push({ pond, mud, hay: all - gate - pond - mud, gate });
  return shapes;
}

// Reading a number from the bottom up, and writing one the other way about.

type Digit = readonly [value: bigint, outOf: bigint];
/** A number that is small as a rule, four bits at a time, each with a fifth to say whether there are more. */
function small(n: number): Digit[] {
  const more = n >= 16;
  return [[BigInt((n % 16) * 2 + (more ? 1 : 0)), 32n], ...(more ? small(n >> 4) : [])];
}
class Reader {
  constructor(public left: bigint) {}
  take(outOf: bigint): bigint {
    const got = this.left % outOf;
    this.left /= outOf;
    return got;
  }
  small(): number {
    let out = 0;
    for (let by = 1; by < 1e6; by *= 16) {
      const got = Number(this.take(32n));
      out += (got >> 1) * by;
      if (!(got & 1)) return out;
    }
    return -1;
  }
}

/** The place in a square's middle. */
const squareNumber = ({ x, y }: Point): number => {
  const [a, b] = [postAt([0, 0]), postAt([1, 1])];
  return Math.floor((y - a.y) / (b.y - a.y)) * ACROSS + Math.floor((x - a.x) / (b.x - a.x));
};
const middleOf = (square: number): Point => {
  const [a, b] = [postAt([square % ACROSS, Math.floor(square / ACROSS)]), postAt([(square % ACROSS) + 1, Math.floor(square / ACROSS) + 1])];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
};
const within = (n: number, wide: number): number => Math.max(0, Math.min(wide - 1, Math.round(n)));
const hayNumber = ({ x, y }: Point): number => within(y - HAY.y0, HAY.high) * HAY.wide + within(x - HAY.x0, HAY.wide);
const hayAt = (n: number): Point => ({ x: HAY.x0 + (n % HAY.wide), y: HAY.y0 + Math.floor(n / HAY.wide) });

/** The middle of the mud at a point of a path. It keeps off both ends, where it may be between two points. */
const mudOn = (path: Path, i: number): Point => {
  const { x, y } = pointAt(path, Math.max(FROM_HEDGE, Math.min(path.length - FROM_DOOR, i * STEP)));
  return { x, y };
};
const firstMud = Math.floor(FROM_HEDGE / STEP);
const lastMud = (path: Path): number => Math.ceil((path.length - FROM_DOOR) / STEP);

/** The place that a patch of mud has among all there are along the paths. */
function mudNumber(paths: readonly Path[], mud: Point): number {
  let best = 0;
  let near = Infinity;
  let before = 0;
  for (const path of paths) {
    for (let i = firstMud; i <= lastMud(path); i++) {
      const at = mudOn(path, i);
      const gap = (at.x - mud.x) ** 2 + (at.y - mud.y) ** 2;
      if (gap < near) [near, best] = [gap, before + i];
    }
    before += path.n;
  }
  return best;
}
function mudAt(paths: readonly Path[], n: number): Point | null {
  for (const path of paths) {
    if (n < path.n) return n >= firstMud && n <= lastMud(path) ? mudOn(path, n) : null;
    n -= path.n;
  }
  return null;
}

/** The code for a field, whether or not anybody could play it. */
function write({ fences, kit, round }: Swapped): string {
  const of = (kind: KitId): Laid[] => kit.filter((k) => k.kind === kind);
  const [pond, mud, hay, gate] = [of("pond"), of("mud"), of("hay"), of("gate")];
  const shape = allShapes().findIndex((s) => s.pond === pond.length && s.mud === mud.length && s.hay === hay.length && s.gate === gate.length);
  const paths = pathsRound(fences, kit);
  if (shape < 0 || !paths) return "";
  const parts: Digit[] = [
    [BigInt(VERSION), BigInt(VERSIONS)],
    [BigInt(round), BigInt(ROUNDS_SAID)],
    ...small(shape),
    [setNumber(pond.map(squareNumber)), ways(ACROSS * DOWN, pond.length)],
    [setNumber(gate.map((k) => gateIn([k]))), ways(FENCE_PLACES, gate.length)],
    [setNumber(mud.map((k) => mudNumber(paths, k))), ways(MUD_PLACES, mud.length)],
    [setNumber(hay.map(hayNumber)), ways(HAY.wide * HAY.high, hay.length)],
  ];
  // The fences go on top, where a small number takes up no room, the ones with fewest of them first.
  let n = setNumber(fences);
  for (let fewer = 0; fewer < fences.length; fewer++) n += ways(FENCE_PLACES, fewer);
  for (const [value, outOf] of parts.reverse()) n = n * outOf + value;
  let left = n * BigInt(BASE ** 2) + (n % BigInt(CHECK));
  let out = "";
  for (; left > 0n; left /= BigInt(BASE)) out = LETTERS[Number(left % BigInt(BASE))] + out;
  return out;
}

/** What would be wrong with a field, if it came from somebody who is up to something. */
function isGood({ fences, kit, round }: Swapped): boolean {
  if (fences.length > mostFences(round) || kit.length > mostThings(round)) return false;
  if (fences.includes(gateIn(kit)) || tidyKit(kit).length !== kit.length) return false;
  const paths = pathsRound(fences, kit);
  if (!paths) return false;
  const apart = (kind: KitId, by: number): boolean => {
    const all = kit.filter((k) => k.kind === kind);
    return all.every((a, i) => all.slice(i + 1).every((b) => Math.hypot(a.x - b.x, a.y - b.y) >= by));
  };
  if (!apart("mud", MUD_APART) || !apart("hay", HAY_APART)) return false;
  const lie = lieWith(paths, kit);
  const up = [...fences, ...kit.filter((k) => k.kind === "gate").map((k) => gateIn([k]))];
  // A bale from before they went by whole units may be half of one out.
  const hasRoom = ({ x, y }: Point): boolean => [0, -1, 1].some((dx) => [0, -1, 1].some((dy) => !hayWhy(lie, up, { x: x + dx, y: y + dy })));
  return kit.every((k) => k.kind !== "hay" || hasRoom(k));
}

const NO_CODE = "No field has that code";
const NEWER = "That code is from a newer game";
type Read = { field: Swapped; code: string; why: "" } | { field: null; code: ""; why: string };
const no = (why: string): Read => ({ field: null, code: "", why });

/** The part of a message that would be the code: the end of a link, or what comes after a colon, or else all of it. */
function codeIn(text: string): string {
  const link = /[#&?]field=([0-9a-z-]*)/i.exec(text);
  return link ? link[1] : text.slice(text.lastIndexOf(":") + 1);
}

/** The field that a code stands for, or a line to say why there is none. It can be given anything at all. */
export function fieldFrom(text: string): Read {
  if (typeof text !== "string" || text.length > MESSAGE) return no(NO_CODE);
  const typed = codeIn(text).replace(/[\s-]/g, "");
  if (!typed) return no("");
  if (typed.length > LONGEST || !/^[0-9A-Za-z]+$/.test(typed)) return no(NO_CODE);
  const code = [...typed.toUpperCase()].map((c) => TAKEN_FOR[c] ?? c).join("");
  let all = 0n;
  for (const c of code) all = all * BigInt(BASE) + BigInt(LETTERS.indexOf(c));
  const said = new Reader(all);
  const check = said.take(BigInt(BASE ** 2));
  if (code[0] === LETTERS[0] || check !== said.left % BigInt(CHECK)) return no(NO_CODE);
  const version = Number(said.take(BigInt(VERSIONS)));
  if (version !== VERSION) return no(version > VERSION ? NEWER : NO_CODE);
  const field = readFirst(said);
  // There is only one code for a field, so whatever else would come to the same one is not it.
  return field && isGood(field) && write(field) === code ? { field, code, why: "" } : no(NO_CODE);
}

/** The rest of a code of version 1. */
function readFirst(said: Reader): Swapped | null {
  const round = Number(said.take(BigInt(ROUNDS_SAID)));
  const shape = allShapes()[said.small()];
  if (!shape) return null;
  const set = (some: number, places: number): number[] => setOf(said.take(ways(places, some)), some, places);
  const kit: Laid[] = [];
  for (const n of set(shape.pond, ACROSS * DOWN)) kit.push({ kind: "pond", ...middleOf(n) });
  for (const n of set(shape.gate, FENCE_PLACES)) {
    const [a, b] = endsOf(n).map(postAt);
    kit.push({ kind: "gate", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  }
  const mud = set(shape.mud, MUD_PLACES);
  for (const n of set(shape.hay, HAY.wide * HAY.high)) kit.push({ kind: "hay", ...hayAt(n) });
  let some = 0;
  for (; some <= FENCE_PLACES && said.left >= ways(FENCE_PLACES, some); some++) said.left -= ways(FENCE_PLACES, some);
  if (some > FENCE_PLACES) return null;
  const fences = setOf(said.left, some, FENCE_PLACES);
  // Where the mud is hangs on which way the path goes, so there has to be one.
  const paths = pathsRound(fences, kit);
  if (!paths) return null;
  for (const n of mud) {
    const at = mudAt(paths, n);
    if (!at) return null;
    kit.push({ kind: "mud", ...at });
  }
  return { fences, kit: tidyKit(kit), round };
}

type Field = Pick<Game, "fences" | "kit" | "round"> & Partial<Pick<Game, "rival">>;
/**
 * The code for a field and how long it has been held, or nothing if there cannot be one. One that came from a friend goes
 * on with their round, until it has been held for longer.
 */
export function codeOf({ fences, kit, round, rival }: Field): string {
  const code = write({ fences: [...fences], kit: [...kit], round: Math.min(ROUNDS_SAID - 1, Math.max(round, rival?.round ?? 0)) });
  return fieldFrom(code).field ? code : "";
}

/** A code as it is shown, a few letters at a time. */
export const inFours = (code: string): string[] => code.match(/.{1,4}/g) ?? [];

/** A new game in a friend's field, all of it there from the start. It is the maker's, so it stays as it is. */
export function rivalField({ fences, kit, round }: Swapped, rules: readonly RuleId[] = [], seed: number = 1): Game {
  const g = newField(rules, seed);
  const paths = pathsRound(fences, kit);
  if (paths) setLay(g, { fences: [...fences], kit: [...kit], path: paths[0], open: paths[1] ?? null, why: "", bird: null, at: null });
  g.rival = { round };
  return g;
}
/** The same one from the start again. */
export const rivalAgain = (g: Game, rules: readonly RuleId[], seed: number): Game => rivalField({ fences: g.fences, kit: g.kit, round: g.rival?.round ?? 0 }, rules, seed);

/** Whether a game that is kept is of the field in a code, and against the same round. */
export const isOf = (g: Game | null, code: string): boolean => !!g?.rival && codeOf({ ...g, round: 0 }) === code;

/** The round there is still to beat, or 0 if there is none, or it has been beaten. */
export const toBeat = (g: Game): number => (g.rival && g.round <= g.rival.round ? g.rival.round : 0);
export const hasBeaten = (g: Game): boolean => !!g.rival?.round && g.round > g.rival.round;

/** What a field is called. */
export const nameOf = (g: Game): string => (g.rival ? "Friend's field" : YARDS[g.map].name);

/** Whose field a game that was written down is, if that makes any sense. */
export function mendRival({ way, rival }: Pick<Game, "way" | "rival">): Game["rival"] {
  const round = rival?.round;
  return way === "field" && typeof round === "number" && Number.isInteger(round) && round >= 0 && round < ROUNDS_SAID ? { round } : null;
}
