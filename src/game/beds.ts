import type { Bed, Game, Point } from "./types";
import { halved } from "./honours";
import { LEG, bedsMadeUp, ownRound } from "./legs";
import { bedPay } from "./rounds";
import { PATH_HALF, STEP, YARDS, nearestOn, pathOf } from "./yards";

// The vegetable beds in a kitchen garden: where they are, how much is in them, what they pay and how they grow. `g.beds` is
// how many plants are left in each, and there is nothing more to it than that: each plant is there to be seen, and each
// one that is there when a round has been held pays its share. Who eats them is in supper.ts.

/** The room a plant has, across and down, and the boards round the outside of a bed. */
export const PLANT = { wide: 30, deep: 20 };
export const BOARDS = 4;
/** The most of a bed that comes up again after each round: so one that is bare is as good as new in two. */
const GROWS = 0.5;
/** How far from the middle of the path a bed can be and still be eaten from. */
const REACH = PATH_HALF + 14;
/** How near a bed a bird can stand. */
const MARGIN = 15;

export const bedsOf = (map: number): readonly Bed[] => YARDS[map].beds ?? [];
/** How many plants there are in a bed with nothing eaten. */
export const fullBed = ({ across, down }: Bed): number => across * down;
export const freshBeds = (map: number): number[] => bedsOf(map).map(fullBed);

/** Half the width of a bed and half its depth, boards and all. */
export const halfBed = ({ across, down }: Bed) => ({ x: (across * PLANT.wide) / 2 + BOARDS, y: (down * PLANT.deep) / 2 + BOARDS });

/** How far a place is from the edge of a bed, or 0 in it. */
function toBed(bed: Bed, { x, y }: Point): number {
  const half = halfBed(bed);
  return Math.hypot(Math.max(0, Math.abs(x - bed.x) - half.x), Math.max(0, Math.abs(y - bed.y) - half.y));
}

/** Whether a bird here would be treading on the vegetables. */
export const inBed = (map: number, x: number, y: number): boolean => bedsOf(map).some((bed) => toBed(bed, { x, y }) < MARGIN);

/** How much of the path a bed can be eaten from, and the place on it nearest the middle of the bed. */
interface Beside {
  from: number;
  to: number;
  at: number;
}
const besides = new Map<number, Beside[]>();
export function besideBeds(map: number): readonly Beside[] {
  let all = besides.get(map);
  if (all) return all;
  const path = pathOf(map);
  all = bedsOf(map).map((bed) => {
    const near = Array.from(path.xs, (_, i) => i * STEP).filter((d) => toBed(bed, { x: path.xs[d / STEP], y: path.ys[d / STEP] }) <= REACH);
    return { from: near[0], to: near[near.length - 1], at: nearestOn(path, bed.x, bed.y).d };
  });
  besides.set(map, all);
  return all;
}

/** Corn for a whole bed when a round of this game has been held. In a leg of a season it makes up for the ones left out before the next, as the round's own does. */
export function wholeBed(g: Game, n: number): number {
  const own = ownRound(g, n);
  return bedPay(own) + (g.season && n < LEG ? bedsMadeUp(own + 1, ownRound(g, n + 1) - 1) : 0);
}

/** Every round held since the one before `first` pays for what is left in the beds, and then they grow. Two that are held at once are paid for one after the other, and shown as one. */
export function harvest(g: Game, first: number) {
  bedsOf(g.map).forEach((bed, i) => {
    const full = fullBed(bed);
    let all = 0;
    for (let round = first; round <= g.round; round++) {
      all += halved(g, Math.floor((wholeBed(g, round) * g.beds[i]) / full));
      g.beds[i] = Math.min(full, g.beds[i] + Math.ceil(full * GROWS));
    }
    g.corn += all;
    if (all) g.events.push({ t: "corn", x: bed.x, y: bed.y, n: all });
  });
}
