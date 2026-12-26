import type { Game, LostChick, Raider, Way } from "./types";
import { FLOCK } from "./flock";
import { between } from "./fork";
import { SLIDE, underfoot } from "./frost";
import { isHatching } from "./hatch";
import { isHuddled } from "./hedgehog";
import { halved, isFull } from "./honours";
import { ownRound } from "./legs";
import { RAIDERS } from "./raiders";
import { LAMPS, besideCrossing, crossingsOf, dueAt } from "./railway";
import { WADE, isUp, isWading } from "./river";
import { HZ } from "./rounds";
import { cartLane, setPieceOf } from "./setpieces";
import { heading, onFoot, raiderOf } from "./state";
import { faceAlong, isAir, isLoft, nearestLane, pathOf, pathsOf, pointAt } from "./yards";

// The lost chick, who comes in by the hedge and wanders down the path among the raiders. She is in no hurry, and stops to look
// at things, until somebody on foot is close behind her. Then she runs for it, but there are plenty who are quicker. Whoever
// catches her turns round and makes for the hedge with her on his back. Seen off on the way, he puts her down and she goes
// on from there. Through the hedge with her, and she is lost again, which costs nothing else.
//
// Home safely she joins the flock: there is a Pip to be put down for nothing, as there is for an egg that has hatched. If there
// is an egg on the go already, or as many Pips as there may be, she brings what a Pip costs in corn instead.

/** The sorts of game she does not come in. */
const NOT_IN: readonly Way[] = ["puzzle", "fox", "duel", "rush"];
/** Whether she comes with a round of this game. */
export const bringsChick = (g: Game, round: number): boolean => !NOT_IN.includes(g.way) && setPieceOf(g.map, ownRound(g, round)) === "chick";

/** Who she is once she is home. */
export const JOINS = "pip";

/** Units a second she goes: with nobody near, with somebody after her, and once there is nobody left to be afraid of. */
const STROLL = 24;
const RUN = 32;
const SKIP = 112;
/** How near behind her somebody has to be for her to run, and how far off before she stops running. */
const SCARED = 70;
const CALM = 125;
/** How near she goes behind somebody who has got ahead of her. */
const SHY = 42;
/** Nobody picks her up this near the hedge, or there would be no time to see him off. Once he has, he keeps this share of his speed. */
const TOO_SOON = 560;
export const PIGGYBACK = 0.33;
/** How near he has to be to pick her up, behind her and in front. */
const REACH = 15;
const PAST = 6;
/** Ticks nobody picks her up for when she has just been put down, and that it takes her to get back to the middle of the path. */
const SAFE = Math.round(2.5 * HZ);
const TUMBLE = 18;
/** Ticks she hops about for by the henhouse door. */
export const CHEERS = 80;
/** From one thing she stops to look at to the next, and the ticks she looks for: so much, and up to so much more. */
const APART = [130, 150] as const;
const LOOKS = [70, 70] as const;
/** How near the path the scarecrow has to be for her to stop and look at him. */
const HIM = 84;
/** How far from the end of the path the henhouse door is, and how near it she does not stop any more. */
const DOOR = 34;
const NEARLY = 110;
/** How far short of a crossing she waits for a train, and how far either side of one she does not stop. */
const KERB = [36, 62] as const;

/** A number up to `n` that is always the same for the same round and place. */
const chance = (c: LostChick, n: number): number => (c.round * 31 + Math.floor(c.d) * 17) % n;

/** Somebody on foot and on the way in, whom she would not care to meet. */
const isScary = (g: Game, r: Raider): boolean => r.hp > 0 && heading(r) > 0 && onFoot(g, r);

/** Whether somebody would pick her up, if she were there. Bosses have bigger things in mind, and a rat king has his hands full. */
function takes(g: Game, r: Raider): boolean {
  const { boss, flies, digs } = RAIDERS[r.kind];
  if (boss || flies || digs || r.kind === "ratking" || !isScary(g, r)) return false;
  // Nor does anybody who is seeing stars, or busy with something else.
  return r.stunUntil <= g.tick && r.balk <= g.tick && r.windup <= 0 && r.herd <= 0 && !r.leap && r.table < 0 && r.goal < 0 && !r.astray && !isHuddled(g, r);
}

/** Puts her where she has got to. */
function park(g: Game, c: LostChick) {
  const at = pointAt(pathOf(g.map, c.lane), c.d);
  c.x = at.x + c.ox;
  c.y = at.y + c.oy;
  c.face = faceAlong(at, 1, c.face);
}

/** Where she stops next. She will not go by a scarecrow without a look at him. */
function nextStop(g: Game, c: LostChick): number {
  const far = c.d + APART[0] + chance(c, APART[1]);
  const path = pathOf(g.map, c.lane);
  const him = g.scarecrow;
  const isBy = (d: number) => {
    const { x, y } = pointAt(path, d);
    return !!him && Math.hypot(him.x - x, him.y - y) < HIM;
  };
  if (!isBy(c.d)) for (let d = c.d + 8; d < far; d += 8) if (isBy(d)) return d;
  return far;
}

/** Sends her out. If there is one about still, that one is home. */
export function sendChick(g: Game, round: number) {
  seeHome(g);
  const c: LostChick = { round, lane: cartLane(g.map, ownRound(g, round)), d: 0, v: 0, x: 0, y: 0, ox: 0, oy: 0, face: -1, doing: "walk", t: 0, next: 0, by: 0, safe: 0 };
  c.next = nextStop(g, c);
  park(g, c);
  g.chick = c;
}

/** She is home, wherever she had got to, and whoever had her has put her down. */
export function seeHome(g: Game) {
  const c = g.chick;
  if (!c || c.doing === "home") return;
  const r = raiderOf(g, c.by);
  if (r) r.chick = false;
  const joins = !isHatching(g) && !isFull(g, JOINS);
  const n = joins ? 0 : halved(g, FLOCK[JOINS].cost);
  if (joins) g.gift = JOINS;
  g.corn += n;
  Object.assign(c, { by: 0, doing: "home", t: 0, v: 0 });
  g.events.push({ t: "chickHome", x: c.x, y: c.y, n });
}

/** Put down again, wherever that was. It takes her a moment to find her feet, and she is not left on a railway line. */
function putDown(g: Game, c: LostChick) {
  const { x, y } = c;
  Object.assign(c, { by: 0, doing: "run", t: 0, safe: g.tick + SAFE, ox: 0, oy: 0 });
  keepToPath(g, c);
  c.d = Math.min(pathOf(g.map, c.lane).length, besideCrossing(g.map, c.lane, c.d));
  const at = pointAt(pathOf(g.map, c.lane), c.d);
  Object.assign(c, { ox: x - at.x, oy: y - at.y });
  c.next = nextStop(g, c);
  g.events.push({ t: "letGo", x, y });
}

/** Finds her the nearest bit of path, if the one she was on is not where it was: somebody has moved the fences. */
function keepToPath(g: Game, c: LostChick) {
  const path = pathsOf(g.map)[c.lane];
  if (path && !isLoft(g.map, c.lane) && !isAir(g.map, c.lane)) {
    const at = pointAt(path, c.d);
    if (Math.hypot(at.x + c.ox - c.x, at.y + c.oy - c.y) < SHY) return;
  }
  const { lane, d } = nearestLane(g.map, c.x, c.y);
  Object.assign(c, { lane, d, ox: 0, oy: 0 });
}

/** Whether she is by a crossing with a train on its way, and has the sense to wait for it. */
const waits = (g: Game, c: LostChick): boolean => crossingsOf(g.map).some((x) => x.lane === c.lane && x.d - c.d > KERB[0] && x.d - c.d <= KERB[1] && dueAt(g, x.s) < LAMPS);

/** Whether here is a place to stop and look at something: not in the water, on the ice or on the line, nor on her own doorstep. */
const isNice = (g: Game, c: LostChick): boolean =>
  !(isUp(g) && isWading(g.map, c)) &&
  underfoot(g, c.lane, c.d) !== "ice" &&
  !crossingsOf(g.map).some((x) => x.lane === c.lane && Math.abs(x.d - c.d) <= KERB[1]) &&
  c.d < pathOf(g.map, c.lane).length - NEARLY;

/** Her turn, before any of the raiders have theirs. */
export function wander(g: Game) {
  const c = g.chick;
  if (!c) return;
  c.t++;
  if (c.doing === "home") {
    if (c.t >= CHEERS) g.chick = null;
    return;
  }
  if (c.by) {
    const r = raiderOf(g, c.by);
    if (r?.chick && r.hp > 0) return void Object.assign(c, { lane: r.lane, d: r.d, x: r.x, y: r.y, v: r.v, face: r.face });
    putDown(g, c);
  }
  keepToPath(g, c);
  c.ox = Math.abs(c.ox) < 0.5 ? 0 : c.ox * (1 - 3 / TUMBLE);
  c.oy = Math.abs(c.oy) < 0.5 ? 0 : c.oy * (1 - 3 / TUMBLE);

  const scary = g.raiders.filter((r) => isScary(g, r));
  const gaps = scary.map((r) => between(g.map, c, r));
  const quiet = !scary.length && !g.queue.length;
  const flees = gaps.some((gap) => gap <= 0 && gap > -(c.doing === "run" ? CALM : SCARED));
  const go = (doing: LostChick["doing"]) => c.doing !== doing && Object.assign(c, { doing, t: 0 });
  if (quiet) go("skip");
  else if (flees || c.safe > g.tick) go("run");
  else if (c.doing !== "look") go("walk");
  else if (c.t >= LOOKS[0] + chance(c, LOOKS[1])) {
    c.next = nextStop(g, c);
    go("walk");
  }
  if (c.doing === "walk" && c.d >= c.next) {
    if (isNice(g, c)) go("look");
    else c.next = c.d + 30;
  }

  const pace = c.doing === "look" ? 0 : c.doing === "skip" ? SKIP : c.doing === "run" ? RUN : STROLL;
  const stuck = waits(g, c) || gaps.some((gap) => gap > PAST && gap < SHY);
  const ground = isUp(g) && isWading(g.map, c) ? 1 - WADE : underfoot(g, c.lane, c.d) === "ice" ? 1 + SLIDE : 1;
  c.v = stuck ? 0 : (pace / HZ) * ground;
  c.d += c.v;
  park(g, c);
  if (c.d >= pathOf(g.map, c.lane).length - DOOR) seeHome(g);
}

/** Has a raider who has come up with her pick her up, if he is the sort. */
export function pickUp(g: Game, r: Raider) {
  const c = g.chick;
  if (!c || c.by || c.doing === "home" || c.d < TOO_SOON || c.safe > g.tick) return;
  const gap = between(g.map, c, r);
  if (!(gap >= -REACH && gap <= PAST) || !takes(g, r)) return;
  r.chick = true;
  Object.assign(c, { by: r.id, doing: "held", t: 0, ox: 0, oy: 0 });
  g.events.push({ t: "caught", x: c.x, y: c.y });
}

/** Through the hedge with her. */
export function lostAgain(g: Game, r: Raider) {
  if (!r.chick) return;
  r.chick = false;
  g.chick = null;
  g.events.push({ t: "lostAgain", x: r.x, y: r.y });
}

const DOINGS: readonly LostChick["doing"][] = ["walk", "look", "run", "skip", "held", "home"];
/** Makes sense of what a saved game says about her. */
export function mendChick(g: Game) {
  const c = g.chick;
  const nums = c && [c.round, c.lane, c.d, c.v, c.x, c.y, c.ox, c.oy, c.t, c.next, c.by, c.safe];
  if (!c || !nums!.every(Number.isFinite) || !DOINGS.includes(c.doing) || !pathsOf(g.map)[c.lane] || NOT_IN.includes(g.way)) g.chick = null;
  for (const r of g.raiders) r.chick = !!g.chick?.by && r.id === g.chick.by;
}
