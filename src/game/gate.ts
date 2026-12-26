import type { Game, Gate, Raider } from "./types";
import { LONG, SHORT, forkOf } from "./fork";
import { HZ } from "./rounds";
import { heading } from "./state";
import { YARDS } from "./yards";

// The gate at a fork in the path. Raiders go whichever way is open, by wing and by tunnel as well as on foot, and once
// they are past it they have made up their minds. Shut across the short way it sends them the long way round, but each of
// them gives it a shove as it goes by. When it has had as many as it can take, it falls open, and it has to be quite
// rested before it can be shut again, which takes twice as long as it would have. So it is better opened in good time, to
// get its strength back while those who do not matter go by.

/** How many raiders it can turn from the short way, when it is fresh, and the seconds it needs to get all of that back: opened in time, and once it has fallen open. */
export const HOLDS = 10;
export const RESTS = 16;
export const MENDS = 32;
/** How long it is stuck for when somebody has butted it. */
export const JAMMED = 8 * HZ;

/** A yard's gate as a round begins: open to the short way, and fresh. Null in a yard that has none. */
export const freshGate = (map: number): Gate | null => (YARDS[map].gate ? { way: SHORT, left: HOLDS, worn: false, stuck: 0 } : null);

/** Why the gate cannot be swung now, or nothing if it can. */
export const whyNotSwing = ({ way, worn, stuck }: Gate): "" | "stuck" | "worn" => (stuck > 0 ? "stuck" : way === SHORT && worn ? "worn" : "");

/** The player swings the gate. Returns whether it went. Nobody goes anywhere by it until the next tick. */
export function swing(g: Game): boolean {
  const { gate } = g;
  if (!gate || g.phase === "won" || g.phase === "lost" || whyNotSwing(gate)) return false;
  gate.way = gate.way === SHORT ? LONG : SHORT;
  g.events.push({ t: "swing", ...YARDS[g.map].gate! });
  return true;
}

/** Knocks it over to the other way, whatever state it is in, and it stays there for a bit. */
export function butt(g: Game) {
  const { gate } = g;
  if (!gate) return;
  gate.way = gate.way === SHORT ? LONG : SHORT;
  gate.stuck = JAMMED;
  g.events.push({ t: "butt", ...YARDS[g.map].gate! });
}

/** It can take no more. */
function fall(g: Game, gate: Gate) {
  gate.way = SHORT;
  gate.worn = true;
  g.events.push({ t: "worn", ...YARDS[g.map].gate! });
}

/** Has the gate rest, or fall open, and points everybody who has not got to it yet the way it is now. Done before anybody moves. */
export function tickGate(g: Game) {
  const { gate } = g;
  if (!gate) return;
  // Between rounds there is all the time in the world to see to it.
  if (g.phase !== "wave") Object.assign(gate, { left: HOLDS, worn: false, stuck: 0 });
  else if (gate.stuck > 0) gate.stuck--;
  else if (gate.way === LONG) {
    if (gate.worn || gate.left < 1) fall(g, gate);
  } else if (gate.left < HOLDS) {
    gate.left = Math.min(HOLDS, gate.left + HOLDS / ((gate.worn ? MENDS : RESTS) * HZ));
    if (gate.left >= HOLDS && gate.worn) {
      gate.worn = false;
      g.events.push({ t: "rested", ...YARDS[g.map].gate! });
    }
  }
  const { at } = forkOf(g.map)!;
  // Somebody on the way out with an egg goes back the way they came.
  for (const r of g.raiders) if (r.d < at && heading(r) > 0) r.lane = gate.way;
  if (g.cart && g.cart.d < at) g.cart.lane = gate.way;
  if (g.chick && !g.chick.by && g.chick.d < at) g.chick.lane = gate.way;
}

/** Whoever has just gone by the gate, from `was` along the path, has leant on it if it turned them. While it is stuck fast it takes no harm. */
export function leanOn(g: Game, r: Raider, was: number) {
  const { gate } = g;
  if (!gate || r.lane !== LONG || gate.stuck > 0) return;
  const { at } = forkOf(g.map)!;
  if (was < at && r.d >= at) gate.left = Math.max(0, gate.left - 1);
}
