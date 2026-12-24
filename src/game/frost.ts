import type { Bird, Game, Glaze, Mud, Point, Raider } from "./types";
import { RAIDERS } from "./raiders";
import { BIRD_ROOM, YARDS, pathOf, pointAt } from "./yards";

// Winter: the ice raiders slide on, the snow that buries Shelly, and the braziers that melt them both. A brazier only
// thaws for as long as it stands, so nothing is kept but where each one is, and what a white wolf has frozen (whitewolf.ts).

/** The share faster a raider goes on ice, and a boss, who has more to keep upright. */
export const SLIDE = 0.4;
export const BOSS_SLIDE = 0.2;
/** The share of its speed a raider loses in what a brazier leaves of ice and snow, and a boss: half what mud takes. */
export const SLUSH = 0.15;
export const BOSS_SLUSH = 0.075;
/** What a brazier costs, how many there can be, and how far it thaws. */
export const BRAZIER = { cost: 80, most: 3, reach: 100 };

/** Whether it is winter in a yard, which is the only time there are braziers to be had. */
export const isWinter = (map: number): boolean => !!YARDS[map].frost;

const covers = (all: readonly Mud[], lane: number, d: number): boolean => all.some((m) => m.lane === lane && d >= m.from && d <= m.to);
/** Whether a white wolf has been by. He makes no difference to a drift, which is frozen already. */
const isGlazed = (g: Pick<Game, "glaze" | "tick">, lane: number, d: number): boolean => g.glaze.length > 0 && g.glaze.some((m) => m.until > g.tick && m.lane === lane && d >= m.from && d <= m.to);
const near = (z: Point, x: number, y: number, reach: number): boolean => Math.hypot(z.x - x, z.y - y) <= reach;

/** What is on the path at a place along it, or nothing worth a mention. */
export function underfoot(g: Pick<Game, "map" | "braziers" | "glaze" | "tick">, lane: number, d: number): "ice" | "snow" | "slush" | null {
  const { frost } = YARDS[g.map];
  if (!frost) return null;
  const what = covers(frost.ice, lane, d) ? "ice" : covers(frost.snow, lane, d) ? "snow" : isGlazed(g, lane, d) ? "ice" : null;
  if (!what || !g.braziers.length) return what;
  const at = pointAt(pathOf(g.map, lane), d);
  return g.braziers.some((z) => near(z, at.x, at.y, BRAZIER.reach)) ? "slush" : what;
}

/** On ice, where honey has nothing to hold on to. As with `frostShare`, `march.ts` leaves out whoever is in the air, underground or running. */
export const isSliding = (g: Game, r: Raider): boolean => underfoot(g, r.lane, r.d) === "ice";

/** A raider's speed is multiplied by this for the ice or the slush it is on. Snow is no trouble to anybody but Shelly. */
export function frostShare(g: Game, r: Raider): number {
  const { boss } = RAIDERS[r.kind];
  switch (underfoot(g, r.lane, r.d)) {
    case "ice":
      return 1 + (boss ? BOSS_SLIDE : SLIDE);
    case "slush":
      return 1 - (boss ? BOSS_SLUSH : SLUSH);
    default:
      return 1;
  }
}

/** Under a drift, where Shelly cannot tell that anybody is walking over her. */
export const isBuried = (g: Game, b: Pick<Bird, "kind" | "lane" | "d">): boolean => b.kind === "shelly" && underfoot(g, b.lane, b.d) === "snow";

/** Whether a brazier is in the way of a bird here. It takes as much room as she does. */
export const warmNear = (g: Game, x: number, y: number): boolean => g.braziers.some((z) => Math.hypot(z.x - x, z.y - y) < BIRD_ROOM * 2);

/** The ice and snow a brazier would melt from a place, whether or not another has got to it first. */
export function meltedFrom(map: number, { x, y }: Point): Mud[] {
  const { frost } = YARDS[map];
  const out: Mud[] = [];
  for (const m of frost ? [...frost.ice, ...frost.snow] : []) {
    let had: Mud | null = null;
    for (let d = m.from; d <= m.to; d += 4) {
      if (!near(pointAt(pathOf(map, m.lane), d), x, y, BRAZIER.reach)) had = null;
      else if (had) had.to = d;
      else out.push((had = { lane: m.lane, from: d, to: d }));
    }
  }
  return out;
}

/** Whether there is ice near a place that was not there when the round began, which a brazier would melt as well as any. */
export const newIceNear = (g: Game, x: number, y: number): boolean =>
  stretchesOf(g).some((m) => {
    for (let d = m.from; d <= m.to; d += 4) if (near(pointAt(pathOf(g.map, m.lane), d), x, y, BRAZIER.reach)) return true;
    return false;
  });

/** A stretch of what a white wolf has frozen: ice, or slush where there is a brazier, and the tick it thaws. */
export interface NewIce extends Glaze {
  slush: boolean;
}

/** All that he has frozen that was not ice or snow before, for drawing. Where he has been over it twice, the later one counts. */
export function stretchesOf(g: Game): NewIce[] {
  const { frost } = YARDS[g.map];
  const live = g.glaze.filter((m) => m.until > g.tick);
  if (!frost || !live.length) return [];
  const out: NewIce[] = [];
  for (const lane of new Set(live.map((m) => m.lane))) {
    const mine = live.filter((m) => m.lane === lane);
    let had: NewIce | null = null;
    const last = Math.max(...mine.map((m) => m.to));
    for (let d = Math.min(...mine.map((m) => m.from)); d <= last; d += 4) {
      const until = Math.max(0, ...mine.filter((m) => d >= m.from && d <= m.to).map((m) => m.until));
      if (!until || covers(frost.ice, lane, d) || covers(frost.snow, lane, d)) {
        had = null;
        continue;
      }
      const slush = underfoot(g, lane, d) === "slush";
      if (had && had.until === until && had.slush === slush) had.to = d;
      else out.push((had = { lane, from: d, to: d, until, slush }));
    }
  }
  return out;
}
