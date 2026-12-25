import type { Bird, Coming, FlockId, Game, Point, RaiderId } from "./types";
import { sendRound, step } from "./engine";
import { FLOCK } from "./flock";
import { doTricks, mend, mindGate, setOut } from "./foxflock";
import { newGame } from "./fresh";
import { RAIDERS } from "./raiders";
import { HZ, queueFor } from "./rounds";
import { feetOf } from "./state";
import { YARDS, toHenhouse } from "./yards";

// Being the fox. The yard has a flock in it already (foxflock.ts), and the player sends the raiders: five raids in a night,
// each a line of them put together beforehand and paid for in shinies. Everybody does just what they do in any other game,
// which this is, underneath: a raid is a round of it. The further a raider gets, the more there is to spend on the next raid.
// While they are out there are two things to do. A howl has everybody run, and a boo makes a few birds see stars.
//
// A night is not written down anywhere, only how many eggs came of it.

/** Raids in a night. */
export const RAIDS = 5;
/** What there is to spend on each, before what the last one brought in. */
const ALLOWED = [28, 40, 58, 84, 110];
/** What sort of raiding it is. This is a night's; two players have their own (see duel.ts). */
export interface Terms {
  raids: number;
  /** What there is to spend on each, before what the last one brought in. */
  allowed: readonly number[];
  /** For each raid, the raid of a night that it is like, which is what says who has turned up. */
  like: readonly number[];
  /** Corn for whoever looks after the flock, to begin with and after each raid. Then it is wide awake, and does its tricks. Null if it sees to itself. */
  corn: readonly number[] | null;
}
const NIGHT: Terms = { raids: RAIDS, allowed: ALLOWED, like: [1, 2, 3, 4, 5], corn: null };
/** The share of its price that a raider brings in by getting all the way. */
const BRINGS = 0.5;
/** The shares of the eggs that are worth a star. */
const STARS = [0.25, 0.5, 0.8];

/** Who can be sent: how many of them come at a tap, what that costs, and which raid they first turn up for. */
export interface Bunch {
  kind: RaiderId;
  many: number;
  cost: number;
  from: number;
}
export const PACK: readonly Bunch[] = [
  { kind: "fox", many: 4, cost: 4, from: 1 },
  { kind: "weasel", many: 3, cost: 4, from: 1 },
  { kind: "bucket", many: 2, cost: 4, from: 1 },
  { kind: "magpie", many: 3, cost: 4, from: 1 },
  { kind: "mole", many: 2, cost: 8, from: 2 },
  { kind: "skunk", many: 1, cost: 3, from: 2 },
  { kind: "hawk", many: 1, cost: 4, from: 3 },
  { kind: "badger", many: 1, cost: 5, from: 3 },
  { kind: "raccoon", many: 1, cost: 6, from: 4 },
  { kind: "sow", many: 1, cost: 14, from: 4 },
  { kind: "wolf", many: 1, cost: 7, from: 5 },
  { kind: "ratking", many: 1, cost: 10, from: 5 },
];
export const bunchOf = (kind: RaiderId): Bunch => PACK.find((p) => p.kind === kind)!;
/** Each bunch of a kind after the first costs this much more than the one before it, so that a mixed line goes further. The big ones go up by more. */
const dearer = ({ cost }: Bunch): number => Math.max(2, Math.floor(cost / 3));
/** Bunches of a kind in the line. */
const inLine = (n: Night, kind: RaiderId): number => n.line.reduce((sum, lot) => sum + (lot.kind === kind ? lot.n : 0), 0);
/** What one more bunch of a kind costs now. */
export const costNow = (n: Night, kind: RaiderId): number => bunchOf(kind).cost + inLine(n, kind) * dearer(bunchOf(kind));

/** What one raider is worth. Somebody nobody paid for, like a piglet, is worth nothing. */
const worthOf = (kind: RaiderId): number => {
  const bunch = PACK.find((p) => p.kind === kind);
  return bunch ? bunch.cost / bunch.many : 0;
};

/** Ticks from one raider to the next, and how much longer everybody behind a wait hangs back. */
const APART = Math.round(0.5 * HZ);
export const WAIT = 3 * HZ;
/** The most places there are in the line, with the same kind one after another counting as one. */
export const MOST = 9;

/** How long everybody runs for at a howl, and how long a boo lasts and how far it carries. */
const RUN_FOR = Math.round(1.5 * HZ);
const BOO_FOR = 4 * HZ;
export const BOO_REACH = 75;
export type Trick = "howl" | "boo";
/** Ticks until each can be done again. */
export const RESTS: Record<Trick, number> = { howl: 18 * HZ, boo: 12 * HZ };

/** So many bunches of a kind to go one after another, or a wait. */
export type Lot = { kind: RaiderId; n: number } | { kind: null; n: number };

/** What came of a raid, to be told before the next. */
export interface News {
  eggs: number;
  /** Shinies brought in. */
  won: number;
  /** The birds who are new, or have done something about themselves. */
  birds: { id: number; kind: FlockId }[];
}

export interface Night {
  g: Game;
  terms: Terms;
  /** Shinies to spend. */
  purse: number;
  /** Who is to go, in order. */
  line: Lot[];
  rest: Record<Trick, number>;
  /** Everybody who has gone in this raid, and the furthest they got, as a share of the way. */
  gone: { id: number; kind: RaiderId; far: number }[];
  /** How much trouble each kind has been, and corn the flock has over. */
  trouble: Partial<Record<RaiderId, number>>;
  kept: number;
  /** The eggs there were when the raid began. */
  eggs: number;
  news: News | null;
  over: boolean;
}

export function newNight(map: number): Night {
  const g: Game = { ...newGame(map), way: "fox" };
  setOut(g);
  return nightIn(g, NIGHT);
}

/** The raiding of a yard, before any of it. */
export function nightIn(g: Game, terms: Terms): Night {
  return { g, terms, purse: terms.allowed[0], line: [], rest: { howl: 0, boo: 0 }, gone: [], trouble: {}, kept: 0, eggs: g.eggs, news: null, over: false };
}

/** Which raid it is, or is about to be. */
export const raidOf = (n: Night): number => Math.min(n.terms.raids, n.g.round + 1);
/** Eggs got clean away with so far. */
export const eggsOf = (n: Night): number => n.g.eggsLost;
/** The stars for so many eggs out of a yard, and the eggs each of them takes. */
export const goals = (map: number): number[] => STARS.map((share) => Math.ceil(YARDS[map].eggs * share));
export const starsFor = (map: number, eggs: number): number => goals(map).filter((goal) => eggs >= goal).length;

/** Whoever could be sent by now. */
export const packFor = (raid: number) => PACK.filter((p) => p.from <= raid);
export const packOf = ({ terms }: Night, raid: number) => packFor(terms.like[raid - 1] ?? 0);

/** The lot that one more of a kind would go in with: the last of them, or once the line is full, any more of the same. */
function lotFor(n: Night, kind: RaiderId | null): Lot | undefined {
  const last = n.line[n.line.length - 1];
  if (last?.kind === kind) return last;
  return n.line.length < MOST ? undefined : [...n.line].reverse().find((lot) => kind && lot.kind === kind);
}

/** Whether there is room and money for one more of a kind, or for a wait. */
export function canAdd(n: Night, kind: RaiderId | null): boolean {
  if (n.over || n.g.phase !== "build") return false;
  const last = n.line[n.line.length - 1];
  if (n.line.length >= MOST && !lotFor(n, kind)) return false;
  if (kind === null) return !!last && !(last.kind === null && last.n >= 3);
  return n.purse >= costNow(n, kind) && packOf(n, raidOf(n)).some((p) => p.kind === kind);
}

/** Puts one more on the end of the line, or with its own kind if there is no more room. Nobody has gone yet, so it can be undone for all it cost. */
export function add(n: Night, kind: RaiderId | null): boolean {
  if (!canAdd(n, kind)) return false;
  const lot = lotFor(n, kind);
  if (kind) n.purse -= costNow(n, kind);
  if (lot) lot.n++;
  else n.line.push({ kind, n: 1 } as Lot);
  return true;
}

/** Takes one out of a place in the line. */
export function drop(n: Night, at: number): boolean {
  const lot = n.line[at];
  if (!lot || n.g.phase !== "build") return false;
  lot.n--;
  // What it cost is what another one would, now that it is gone.
  if (lot.kind) n.purse += costNow(n, lot.kind);
  if (lot.n > 0) return true;
  n.line.splice(at, 1);
  // Those either side of it may be the same.
  const [a, b] = [n.line[at - 1], n.line[at]];
  if (a && b && a.kind === b.kind) {
    a.n += b.n;
    n.line.splice(at, 1);
  }
  return true;
}

/** The line as the raiders of a round, each on a path that the yard would have sent somebody like that along. */
function queueOf(n: Night): Coming[] {
  const { map, tick } = n.g;
  const round = n.g.round + 1;
  const { loft } = YARDS[map];
  const ways = [...new Set(queueFor(map, round, 0).map((c) => c.lane))].filter((lane) => lane !== loft);
  const queue: Coming[] = [];
  let at = tick + APART;
  let i = 0;
  for (const { kind, n: many } of n.line)
    for (let k = 0; k < many * (kind ? bunchOf(kind).many : 1); k++) {
      if (!kind) {
        at += WAIT;
        continue;
      }
      const up = loft !== undefined && (RAIDERS[kind].climbs || RAIDERS[kind].flies);
      queue.push({ kind, at, round, lane: up ? loft : (ways[i++ % ways.length] ?? 0) });
      at += APART;
    }
  return queue;
}

/** Puts the corn of whoever looks after the flock out of sight. It is no business of a fox's, and it is all there again after the raid. */
export function putAway(n: Night) {
  if (!n.terms.corn) return;
  n.kept += n.g.corn;
  n.g.corn = 0;
}

/** Lets them go. */
export function letGo(n: Night): boolean {
  if (n.over || !n.line.some((lot) => lot.kind) || !sendRound(n.g, queueOf(n))) return false;
  Object.assign(n, { line: [], rest: { howl: 0, boo: 0 }, gone: [], eggs: n.g.eggs, news: null });
  putAway(n);
  return true;
}

/** Everybody runs. Honey, mud and a shove are nothing to somebody at a run, though a Tom still is. */
export function howl(n: Night): boolean {
  const { g } = n;
  if (g.phase !== "wave" || n.rest.howl > 0 || !g.raiders.length) return false;
  for (const r of g.raiders) if (!r.windup) r.dash = Math.max(r.dash, RUN_FOR);
  n.rest.howl = RESTS.howl;
  g.events.push({ t: "dash" });
  return true;
}

/** Whether a bird could be made to jump. Nothing frightens Tom. */
const jumps = (b: Bird): boolean => b.kind !== "tom";

/** The bird it would do most good to frighten: the one with the most raiders in reach, by what they are worth. Null if there is nobody near anybody. */
export function bestBoo({ g }: Night): Bird | null {
  let best: Bird | null = null;
  let top = 0;
  for (const b of g.towers) {
    if (!jumps(b) || b.stunUntil > g.tick) continue;
    let sum = 0;
    for (const r of g.raiders) if (Math.hypot(r.x - b.x, r.y - b.y) <= (b.s.range || 0)) sum += RAIDERS[r.kind].corn;
    sum *= b.spent;
    if (sum <= top) continue;
    top = sum;
    best = b;
  }
  return best;
}

/** Boo. A bird and those right beside her see stars for a bit. With nobody picked, it is whoever it would do most good to. Returns where it was. */
export function boo(n: Night, bird: Bird | null = bestBoo(n)): Point | null {
  const { g } = n;
  if (g.phase !== "wave" || n.rest.boo > 0 || !bird || !jumps(bird)) return null;
  const at = feetOf(bird);
  for (const b of g.towers) if (jumps(b) && Math.hypot(b.x - bird.x, b.y - bird.y) <= BOO_REACH) b.stunUntil = Math.max(b.stunUntil, g.tick + BOO_FOR);
  n.rest.boo = RESTS.boo;
  return at;
}

/** Writes down how far everybody has got. */
function follow(n: Night) {
  const { g } = n;
  const known = new Map(n.gone.map((one) => [one.id, one]));
  for (const r of g.raiders) {
    const far = 1 - toHenhouse(g.map, r.lane, r.d) / toHenhouse(g.map, r.lane, 0);
    const one = known.get(r.id);
    if (one) one.far = Math.max(one.far, far);
    else n.gone.push({ id: r.id, kind: r.kind, far });
  }
}

/** The raid is over: counts what it brought in, and has the flock mend itself, unless that was the last. */
function settle(n: Night) {
  const { g } = n;
  const eggs = n.eggs - g.eggs;
  const won = Math.round(n.gone.reduce((sum, { kind, far }) => sum + worthOf(kind) * far * BRINGS, 0));
  n.news = { eggs, won, birds: [] };
  // Nobody is paid for seeing raiders off, or whoever was doing well would only do better.
  if (n.terms.corn) {
    g.corn = n.kept + (n.terms.corn[g.round] ?? 0);
    n.kept = 0;
  }
  if (g.round >= n.terms.raids || g.phase === "lost") {
    n.over = true;
    return;
  }
  n.purse += n.terms.allowed[g.round] + won;
  if (n.terms.corn) return;
  // What has happened before is not forgotten all at once.
  for (const kind of Object.keys(n.trouble) as RaiderId[]) n.trouble[kind]! *= 0.4;
  for (const { kind, far } of n.gone) {
    const as = kind === "piglet" ? "sow" : kind;
    n.trouble[as] = (n.trouble[as] ?? 0) + (worthOf(kind) || 1) * far * far + (far > 0.98 ? 2 * RAIDERS[kind].eggs : 0);
  }
  const worst = (Object.keys(n.trouble) as RaiderId[]).filter((kind) => n.trouble[kind]! > 0.5).sort((a, b) => n.trouble[b]! - n.trouble[a]!);
  const { birds, left } = mend(g, g.round, worst, eggs, n.kept);
  n.kept = left;
  n.news.birds = birds.map(({ id, kind }) => ({ id, kind }));
}

/** Moves the night on by one tick. */
export function stepNight(n: Night) {
  const { g } = n;
  if (n.over) return;
  const busy = g.phase === "wave";
  // Reynard sees to his own running.
  if (busy) for (const r of g.raiders) if (r.dash > 0 && !RAIDERS[r.kind].boss) r.dash--;
  mindGate(g);
  if (n.terms.corn) doTricks(g);
  step(g);
  if (!busy) return;
  for (const trick of ["howl", "boo"] as const) if (n.rest[trick] > 0) n.rest[trick]--;
  follow(n);
  // It is over when it is a round held, or when there is not an egg left, which is how a yard is lost.
  if (g.phase !== "wave") settle(n);
}

/** For whoever cannot see the pictures. */
export const nameOf = (kind: RaiderId | null): string => (kind ? RAIDERS[kind].name : "Wait");

/** The raiders from the pack that a kind of bird can do next to nothing about. */
export function missesOf(kind: FlockId): RaiderId[] {
  const def = FLOCK[kind];
  if (kind === "duke" || kind === "clover" || kind === "goose") return ["magpie", "hawk", ...(kind === "duke" ? [] : ["mole" as const])];
  if (kind === "tom" || kind === "turkey") return ["mole", "magpie", "hawk"];
  if (kind === "dot") return ["badger", "sow"];
  return def.shot === "egg" || def.shot === "stone" ? ["bucket", "mole"] : ["mole"];
}
