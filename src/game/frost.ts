import type { Bird, Brazier, Game, Mud, PathPoint, Point, Raider } from "./types";
import { restat, spotFor } from "./engine";
import { SELL_BACK } from "./flock";
import { baleNear } from "./ground";
import { RAIDERS } from "./raiders";
import { BIRD_ROOM, YARDS, pathOf, pointAt } from "./yards";

// Winter: the ice raiders slide on, the snow that buries Shelly, and the braziers that melt them both. A brazier only
// thaws for as long as it stands, so nothing is kept but where each one is.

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

const at: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };
const covers = (all: readonly Mud[], lane: number, d: number): boolean => all.some((m) => m.lane === lane && d >= m.from && d <= m.to);
const near = (z: Point, x: number, y: number, reach: number): boolean => Math.hypot(z.x - x, z.y - y) <= reach;

/** What is on the path at a place along it, or nothing worth a mention. */
export function underfoot(g: Pick<Game, "map" | "braziers">, lane: number, d: number): "ice" | "snow" | "slush" | null {
  const { frost } = YARDS[g.map];
  if (!frost) return null;
  const what = covers(frost.ice, lane, d) ? "ice" : covers(frost.snow, lane, d) ? "snow" : null;
  if (!what || !g.braziers.length) return what;
  pointAt(pathOf(g.map, lane), d, at);
  return g.braziers.some((z) => near(z, at.x, at.y, BRAZIER.reach)) ? "slush" : what;
}

/** On ice, where honey has nothing to hold on to. As with `frostShare`, the engine leaves out whoever is in the air, underground or running. */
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
      pointAt(pathOf(map, m.lane), d, at);
      if (!near(at, x, y, BRAZIER.reach)) had = null;
      else if (had) had.to = d;
      else out.push((had = { lane: m.lane, from: d, to: d }));
    }
  }
  return out;
}

/** Whether a brazier can be put down at a place, and if not, why. */
export function brazierSpot(g: Game, x: number, y: number): Point & { ok: boolean; why: string } {
  const no = (why: string) => ({ x, y, ok: false, why });
  if (!isWinter(g.map)) return no("Only in winter");
  if (g.braziers.length >= BRAZIER.most) return no(`${BRAZIER.most} braziers is the most`);
  if (baleNear(g.map, x, y)) return no("Too near the hay");
  // Anywhere else that a hen could stand will do, however many hens the handicaps allow.
  const { ok, why } = spotFor({ ...g, rules: [] }, "henrietta", x, y);
  if (!ok) return no(why);
  return meltedFrom(g.map, { x, y }).length ? { x, y, ok, why } : no("Nothing to melt here");
}

/** Puts a brazier down, if it can go there and there is corn for it. */
export function putBrazier(g: Game, x: number, y: number): Brazier | null {
  if (g.phase === "lost" || g.corn < BRAZIER.cost || !brazierSpot(g, x, y).ok) return null;
  const z: Brazier = { id: g.nextId++, x, y };
  g.corn -= BRAZIER.cost;
  g.braziers.push(z);
  // There is a perk for standing near one.
  restat(g);
  return z;
}

/** What is paid back for taking one up. */
export const EMBERS = Math.floor(BRAZIER.cost * SELL_BACK);

/** Takes a brazier up again. The ice is back at once. Under "For keeps" it stays where it is, like everybody else. */
export function takeUp(g: Game, id: number): boolean {
  if (g.rules.includes("keeps") || !g.braziers.some((z) => z.id === id)) return false;
  g.braziers = g.braziers.filter((z) => z.id !== id);
  g.corn += EMBERS;
  restat(g);
  return true;
}
