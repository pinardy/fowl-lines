import type { Bird, Game, Path, PathPoint, Raider, RaiderId, TrophyId, Way } from "./types";
import { halved } from "./honours";
import { lastBossOf } from "./plans";
import { RAIDERS } from "./raiders";
import { besideCrossing } from "./railway";
import { inRiver } from "./river";
import { HZ } from "./rounds";
import { heading, onFoot, pushedBack } from "./state";
import { YARDS, isAir, isLoft, pathOf, pointAt, toHenhouse } from "./yards";

// Trophies. Whoever holds a yard to the end keeps something its last boss has left behind, and can bring one of these
// along to any game that is begun after that. Each does one small thing, about as much as a perk from the market would, and
// all of that is here, asked for wherever it matters. In a game with no trophy, every one of these changes nothing.
//
// Which ones there are to pick from is never written down: it goes by which yards have been won. A raider's `token` is
// what the trophy has done to it, and `g.did` counts what is only done so many times a round.

export interface Trophy {
  id: TrophyId;
  /** Who left it behind. */
  boss: RaiderId;
  /** What it is called in the middle of a sentence. */
  name: string;
  /** One short sentence. */
  text: string;
}

/** In the order of the yards. */
export const TROPHIES: readonly Trophy[] = [
  { id: "claw", boss: "bruin", name: "Bruin's claw", text: "Swats one raider a round from the henhouse." },
  { id: "fish", boss: "heron", name: "Stilts' fish", text: "Every flyer has to carry one, and goes slower." },
  { id: "dust", boss: "moth", name: "Luna's dust", text: "Tricks are ready a quarter sooner." },
  { id: "mittens", boss: "lynx", name: "the twins' mittens", text: "One throw in eight comes out double." },
  { id: "tusk", boss: "boar", name: "Tusker's tusk", text: "Boots and pumpkins hit a quarter harder." },
  { id: "log", boss: "beaver", name: "Brook's log", text: "Raiders on foot trip over it, once each." },
  { id: "scarf", boss: "whitewolf", name: "Rime's scarf", text: "The first five raiders a round are chilled." },
  { id: "bell", boss: "queenie", name: "Queenie's bell", text: "Thieves have to wear it, and run off slower." },
  { id: "latch", boss: "billhook", name: "Billhook's latch", text: "Raiders have to wait at the henhouse door." },
  { id: "carrot", boss: "burdock", name: "Burdock's carrot", text: "Every tenth raider seen off drops 15 corn." },
  { id: "feather", boss: "gale", name: "Gale's feather", text: "The first hit on a raider blows it back." },
  { id: "whistle", boss: "stoker", name: "Stoker's whistle", text: "Bramble gets her breath back twice as fast." },
  { id: "spyglass", boss: "barnacle", name: "Barnacle's spyglass", text: "Every chicken reaches a little further." },
];

const BY_ID = new Map(TROPHIES.map((t) => [t.id, t]));
export const trophyOf = (id: TrophyId): Trophy => BY_ID.get(id)!;
export const isTrophy = (id: unknown): id is TrophyId => BY_ID.has(id as TrophyId);

/** What there is to be won in a yard, if it is one of those that can be. */
export const trophyIn = (map: number): Trophy | undefined => (YARDS[map] && map >= 0 ? TROPHIES.find((t) => t.boss === lastBossOf(map)) : undefined);
/** The trophies of the yards that have been won. */
export const trophiesFrom = (won: readonly boolean[]): TrophyId[] => won.flatMap((yes, map) => (yes && trophyIn(map)?.id) || []);

/** The sorts of game one can be brought to. Not to a friend's field, where what there is to beat is what they did there. */
const WAYS: readonly Way[] = ["yard", "field", "rush"];
export const canBring = (g: Pick<Game, "way" | "rival">): boolean => WAYS.includes(g.way) && !g.rival;

/** Brings one along to a game that is about to begin. */
export function bring(g: Game, id: TrophyId | null): Game {
  g.trophy = canBring(g) ? id : null;
  return g;
}

/** Makes sense of what a saved game says about its trophy. */
export function mendTrophy(g: Game) {
  bring(g, isTrophy(g.trophy) ? g.trophy : null);
  const { round, times } = g.did ?? {};
  g.did = Number.isFinite(round) && Number.isFinite(times) ? { round, times } : { round: 0, times: 0 };
}

const brought = (g: Game, id: TrophyId): boolean => g.trophy === id;

/** Whether it can still do something to somebody who came with this round, which it only does so many times for each. If it can, that is one of them. */
function onceMore(g: Game, round: number, most: number): boolean {
  // A straggler from a round before gets no more of it, once there has been one from the next.
  if (round < g.did.round || (round === g.did.round && g.did.times >= most)) return false;
  g.did = { round, times: round === g.did.round ? g.did.times + 1 : 1 };
  return true;
}

// What they do to the birds.

/** How much further everybody reaches, and how much harder what is heavy hits. */
const FURTHER = 1.08;
const HEAVIER = 1.25;
/** Asked by `restat`, straight after the perks. */
export function trophyStats(g: Game, { kind, s }: Bird) {
  if (brought(g, "spyglass")) s.range *= FURTHER;
  if (brought(g, "tusk") && (kind === "duke" || kind === "turkey")) s.dmg *= HEAVIER;
}

/** The share of her rest a bird needs after a trick, and Bramble after a run. */
export const trickRest = (g: Game): number => (brought(g, "dust") ? 0.75 : 1);
export const dogRest = (g: Game): number => (brought(g, "whistle") ? 0.5 : 1);

/** One throw in so many has another straight after it. */
const DOUBLES = 8;
/** Whether the throw that has just been made is one of them. They are spread out evenly, however fast she throws. */
export const isDouble = (g: Game): boolean => brought(g, "mittens") && Math.imul(g.nextId, 0x9e3779b1) >>> 0 < 0x100000000 / DOUBLES;

// What they do to the raiders.

/** The share of its pace somebody chilled keeps, and a boss. */
const CHILLED = 0.65;
const BOSS_CHILLED = 0.85;
/** How many are, in each round. */
const FIRST_FEW = 5;
/** The share of its pace a flyer keeps with a fish to carry, and a thief with a bell on. */
const LADEN = 0.8;
const BELLED = 0.6;
/** How far short of the end of the path the door is, and the ticks somebody waits there. */
const DOOR = 62;
export const RATTLES = Math.round(2.5 * HZ);
/** How far a swat sends somebody, how far in a tick, and the share of that for a boss. */
const SWAT = 420;
const FLUNG = 14;
const BOSS_SWAT = 0.25;

export const isChilled = (g: Game, r: Raider): boolean => brought(g, "scarf") && r.token > 0;
export const hasFish = (g: Game, { kind }: Raider): boolean => brought(g, "fish") && !!RAIDERS[kind].flies && !RAIDERS[kind].boss;
export const hasBell = (g: Game, r: Raider): boolean => brought(g, "bell") && heading(r) < 0;
/** Trying the latch. */
export const isRattling = (g: Game, r: Raider): boolean => brought(g, "latch") && r.token > 0 && r.token < RATTLES && atDoor(g, r);
const atDoor = (g: Game, r: Raider): boolean => heading(r) > 0 && !r.off && toHenhouse(g.map, r.lane, r.d) <= DOOR;

/** Somebody has just come out of the hedge. */
export function greet(g: Game, r: Raider) {
  if (brought(g, "scarf") && onceMore(g, r.round, FIRST_FEW)) r.token = 1;
}

/** What becomes of how far a raider would get this tick. */
export function trophyPace(g: Game, r: Raider, v: number): number {
  if (!g.trophy) return v;
  if (brought(g, "claw") && r.token > 0) {
    r.token--;
    return -Math.min(FLUNG, r.d);
  }
  if (isChilled(g, r)) return v * (RAIDERS[r.kind].boss ? BOSS_CHILLED : CHILLED);
  if (hasFish(g, r)) return v * LADEN;
  if (hasBell(g, r)) return v * BELLED;
  // Somebody who is held up by something else is not trying the door.
  if (brought(g, "latch") && v > 0 && r.token < RATTLES && atDoor(g, r)) {
    if (!r.token++) g.events.push({ t: "rattled", x: r.x, y: r.y });
    return 0;
  }
  return v;
}

/** At the henhouse. Returns whether it is sent flying instead of getting in. A boss does not go far. */
export function swatted(g: Game, r: Raider): boolean {
  if (!brought(g, "claw") || !onceMore(g, r.round, 1)) return false;
  const by = SWAT * (RAIDERS[r.kind].boss ? BOSS_SWAT : 1);
  r.token = Math.round(by / FLUNG);
  r.shoved += by;
  r.dash = r.windup = 0;
  g.events.push({ t: "swat", x: r.x, y: r.y, r: 70 });
  return true;
}

/** How far the first hit blows somebody back, and a boss. */
const GUST = 45;
const BOSS_GUST = 12;
/** Somebody is about to be hurt. */
export function blowBack(g: Game, r: Raider) {
  if (!brought(g, "feather") || r.token || r.off || r.dash > 0) return;
  const by = RAIDERS[r.kind].boss ? BOSS_GUST : GUST;
  r.token = 1;
  r.d = pushedBack(g, r, by);
  r.shoved += by;
  g.events.push({ t: "puffed", x: r.x, y: r.y });
}

/** One raider in so many drops a carrot, worth this much. */
const TENTH = 10;
const CARROT = 15;
/** Somebody has just been seen off, and counted. */
export function dropCarrot(g: Game, r: Raider) {
  if (!brought(g, "carrot") || g.seenOff % TENTH) return;
  const n = halved(g, CARROT);
  g.corn += n;
  if (n) g.events.push({ t: "corn", x: r.x, y: r.y, n });
}

// The log.

/** Seconds somebody is on the floor. */
const SPRAWL = 1.3;
/** How far from the henhouse it lies, and how much straight path it wants on either side. */
const LOG_AT = [210, 230, 190, 250, 170, 270, 290, 310];
const STRAIGHT = 34;
const lies = new WeakMap<Path, number>();
/** How far along a path the log is, or -1 if there is none on it, as nobody walks there. */
function logOn(map: number, lane: number): number {
  if (isAir(map, lane) || isLoft(map, lane)) return -1;
  const path = pathOf(map, lane);
  let d = lies.get(path);
  if (d === undefined) {
    const fits = (at: number): boolean => {
      const here = pointAt(path, at);
      return at > STRAIGHT && besideCrossing(map, lane, at) === at && !inRiver(map, here.x, here.y) && [-STRAIGHT, STRAIGHT].every((by) => pointAt(path, at + by).dx * here.dx + pointAt(path, at + by).dy * here.dy > 0.95);
    };
    d = path.length - (LOG_AT.find((far) => fits(path.length - far)) ?? LOG_AT[0]);
    lies.set(path, d);
  }
  return d;
}

/** Where the log lies, and which way the path runs there: once on every path, and once where they have all come together. */
export function logsIn(g: Game): PathPoint[] {
  const all: PathPoint[] = [];
  if (!brought(g, "log")) return all;
  for (const [lane] of YARDS[g.map].lanes.entries()) {
    const d = logOn(g.map, lane);
    if (d < 0) continue;
    const at = pointAt(pathOf(g.map, lane), d);
    if (!all.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < 40)) all.push(at);
  }
  return all;
}

/** Whether somebody who was at `was` has just met the log. A boss steps over it. */
export function trip(g: Game, r: Raider, was: number) {
  if (!brought(g, "log") || r.token || RAIDERS[r.kind].boss || heading(r) < 0 || !onFoot(g, r)) return;
  const at = logOn(g.map, r.lane);
  if (at < 0 || was >= at || r.d < at) return;
  r.token = 1;
  r.stunUntil = Math.max(r.stunUntil, g.tick + Math.round(SPRAWL * HZ));
  g.events.push({ t: "tripped", x: r.x, y: r.y });
}
