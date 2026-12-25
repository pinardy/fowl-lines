import type { Game, Raider } from "./types";
import { hurt, shove, stun } from "./blows";
import { leapTo } from "./loft";
import { DUE, LAMPS, LONG, alongLine, crossingsOf, dueAt, frontOf, fromLine, lineOf, tickTimetable } from "./railway";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { isFlying, isUnder } from "./state";
import { unseat } from "./stoker";

// The train going through. Whoever is on the line in front of it, or walks into the side of it, is thrown back the way they
// came. What flies goes over it, and what is underground is under it. The birds are all well clear.

/** How far back it throws somebody, the share of its health that costs a raider, and a boss, and how long they see stars for afterwards. */
export const THROW = 190;
export const DENT = 0.4;
export const BOSS_DENT = 0.05;
const DAZED = 0.8;
/** Half its width, and the ticks somebody is in the air for. */
const HALF = 20;
const TOSS = 34;

function strike(g: Game, r: Raider) {
  const { boss } = RAIDERS[r.kind];
  const { x, y, d } = r;
  r.struck = g.tick + 2 * HZ;
  g.events.push({ t: "struck", x, y });
  if (!unseat(g, r)) shove(g, r, THROW);
  const at = r.d;
  if (r.bucket > 0) {
    r.bucket = 0;
    g.events.push({ t: "clang", x, y: y - 26 });
  }
  hurt(g, r, r.max * (boss ? BOSS_DENT : DENT), { through: true, under: true });
  if (r.hp <= 0) return;
  if (Math.abs(at - d) > 4) leapTo(g, r, { lane: r.lane, d: at, x, y }, TOSS);
  stun(g, r, TOSS / HZ + DAZED);
}

/** Moves the timetable on, and the train with it if there is one, and hits whoever is in its way. */
export function runTrain(g: Game) {
  const line = lineOf(g.map);
  if (!line) return;
  tickTimetable(g);
  const [first] = crossingsOf(g.map);
  if (first && g.train && Math.ceil(dueAt(g, first.s)) === LAMPS) g.events.push({ t: "whistle", x: line.x, y: line.y });
  const front = frontOf(g);
  if (front === null) return;
  for (const { s, x, y } of crossingsOf(g.map)) if (g.train > DUE && Math.ceil(dueAt(g, s)) === 0) g.events.push({ t: "rattle", x, y });
  const tail = alongLine(line, front - LONG);
  for (const r of g.raiders) {
    if (r.hp <= 0 || r.leap || r.struck > g.tick || r.y < tail.y - 60 || isFlying(g, r) || isUnder(g, r)) continue;
    const { s, off } = fromLine(line, r);
    const half = RAIDERS[r.kind].girth * 0.5;
    if (s >= 0 && s <= front + half && s >= front - LONG && Math.abs(off) <= HALF + half) strike(g, r);
  }
}
