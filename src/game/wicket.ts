import type { Game, Raider, RaiderId } from "./types";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { heading } from "./state";
import { AIR, BACK_WAY, OPEN_WAY, SHUT_WAY } from "./twoways";
import { YARDS } from "./yards";

// The gate in an open field. Open, there is a shorter way through it. Shut, there is not, and whoever was on the way to it
// has to go all the way back and round. That is what there is to win by it: let them come, and then shut it in their
// faces. Each of them can be had like that once, because from then on they take the other way, and a boss cannot be had at
// all, but shoves it open and goes on. After it has been swung in a round it is a while before it can be swung again, or
// there would be nothing else to do all day.
//
// The ways themselves are in twoways.ts.

/** The ticks of a round until it can be swung again. */
export const RESTS = 24 * HZ;
/** Whoever is this near it is as good as through. */
const NEARLY = 14;

export const hasWicket = (g: Game): boolean => !!YARDS[g.map].wicket;
export const canSwing = (g: Game): boolean => hasWicket(g) && (g.phase === "build" || (g.phase === "wave" && g.wicket.rest <= 0));

/** How far back somebody can be herded: to the gate, if it has been shut behind them, and not through it. */
export function shutBehind(g: Game, { lane, d }: Pick<Raider, "lane" | "d">): number {
  const ways = YARDS[g.map].wicket?.ways;
  return ways && !g.wicket.open && (lane === OPEN_WAY || lane === BACK_WAY) && d >= ways.gate - NEARLY ? ways.gate : 0;
}

/** The player swings it. Returns whether it went. Nobody goes anywhere by it until the next tick. */
export function swingWicket(g: Game): boolean {
  if (!canSwing(g)) return false;
  g.wicket = { open: !g.wicket.open, rest: g.phase === "wave" ? RESTS : 0 };
  const { x, y } = YARDS[g.map].wicket!;
  g.events.push({ t: "swing", x, y });
  return true;
}

/** Points everybody on the ground the way the gate is now, before any of them moves. */
export function tickWicket(g: Game) {
  const { wicket } = YARDS[g.map];
  if (!wicket) return;
  if (g.wicket.rest > 0) g.wicket.rest = g.phase === "wave" ? g.wicket.rest - 1 : 0;
  if (!wicket.ways) return;
  const { at, gate } = wicket.ways;
  const turn = (r: { lane: number; d: number; kind?: RaiderId }, way: 1 | -1) => {
    if (r.lane === AIR) return;
    if (r.lane === BACK_WAY && r.d >= at) {
      // Back where the ways part, there is only the one to take. Or he has a chicken now, and is off home.
      if (way < 0) Object.assign(r, { lane: OPEN_WAY, d: r.d <= gate ? r.d : Math.max(at, gate * 2 - r.d) });
      else if (r.d >= gate * 2 - at) Object.assign(r, { lane: SHUT_WAY, d: r.d - 2 * (gate - at) });
    } else if (way < 0) return;
    else if (r.d < at) r.lane = g.wicket.open ? OPEN_WAY : SHUT_WAY;
    else if (r.lane === OPEN_WAY && !g.wicket.open && r.d < gate - NEARLY && !(r.kind && RAIDERS[r.kind].boss)) Object.assign(r, { lane: BACK_WAY, d: gate * 2 - r.d });
  };
  for (const r of g.raiders) turn(r, heading(r));
  if (g.cart) turn(g.cart, 1);
  if (g.chick && !g.chick.by) turn(g.chick, 1);
}
