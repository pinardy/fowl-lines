import type { Game, Point } from "./types";
import { spotFor } from "./birds";
import { baleNear } from "./ground";
import { inFlood } from "./river";
import { standing, startOf } from "./scarecrow";

// Moving the scarecrow, which costs nothing and can only be done between rounds. What he does is in scarecrow.ts.

export const canMoveHim = (g: Game): boolean => g.phase === "build" && !!g.scarecrow;

/** Whether he can be stood at a place, and if not, why. */
export function strawSpot(g: Game, x: number, y: number): Point & { ok: boolean; why: string } {
  const no = (why: string) => ({ x, y, ok: false, why });
  if (baleNear(g.map, x, y)) return no("Too near the hay");
  // Anywhere else that a hen could stand will do, however many hens the handicaps allow. He is not in his own way.
  const { ok, why } = spotFor({ ...g, rules: [], scarecrow: null }, "henrietta", x, y);
  if (!ok) return no(why);
  return inFlood(g.map, x, y) ? no("That floods") : { x, y, ok, why };
}

/** Stands him somewhere else, if he can go there. */
export function moveHim(g: Game, x: number, y: number): boolean {
  if (!canMoveHim(g) || !strawSpot(g, x, y).ok) return false;
  Object.assign(g.scarecrow!, { x, y });
  return true;
}

/** How far apart the places are that are tried for him, and how far off the last of them is. */
const APART = 14;
const FURTHEST = 1100;

/** Finds room for him in a game from before there was one: where he would have started, or as near to it as there is with everybody where they are. */
export function findHimRoom(g: Game) {
  const start = startOf(g.map);
  g.scarecrow = null;
  if (!start) return;
  for (let far = 0; far <= FURTHEST; far += APART) {
    const round = Math.max(1, Math.round((far * Math.PI * 2) / APART));
    for (let i = 0; i < round; i++) {
      const a = (i / round) * Math.PI * 2;
      const at = { x: Math.round(start.x + Math.cos(a) * far), y: Math.round(start.y + Math.sin(a) * far) };
      if (!strawSpot(g, at.x, at.y).ok) continue;
      g.scarecrow = standing(at);
      return;
    }
  }
}
