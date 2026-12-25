import type { Path, Point, Raider, TwoWays, Wicket } from "./types";
import { STEP, YARDS } from "./yards";

// The two ways there are through an open field with a gate in it: the one with the gate shut, and the shorter one with it
// open. They are the same path as far as the place where they part, point for point, and again from where they meet to the
// henhouse, so up to the parting `d` means the same on either. Beyond the gate, or on the other way, nobody minds what
// becomes of it. But whoever is on the way to a gate that is shut in their faces has to turn round, go back to the parting,
// and take the other way after all.
//
// That is a path as well: as far as the gate, back again, and on along the other way. Somebody who turns round is put on it
// at the place where they are standing, on the way back. So they only ever walk forwards, like everybody else.

/** A yard's lanes, if it is a field with a gate that makes a difference. AIR is the one that is only for what flies. */
export const SHUT_WAY = 0;
export const AIR = 1;
export const OPEN_WAY = 2;
export const BACK_WAY = 3;

/** Nearer together than this is the same place. Where they meet, their points do not fall in step. */
const SAME = 4;
/** The ways have to part this far before the gate, or there is no turning back from it. */
const LEAST = 6;

/** How far along a path it goes through a gate, or -1 if it does not. */
function through({ xs, ys, n }: Path, { flat }: Pick<Wicket, "flat">, a: Point, b: Point): number {
  const [on, off, line, from, to] = flat ? [ys, xs, a.y, a.x, b.x] : [xs, ys, a.x, a.y, b.y];
  for (let i = 1; i < n; i++) if (on[i - 1] < line !== on[i] < line && off[i] > from && off[i] < to) return i;
  return -1;
}

/** Where the two ways part and meet again, and the way for whoever turns back, or null if the gate makes no difference. `a` and `b` are the posts it hangs between. */
export function partWays(shut: Path, open: Path, gate: Pick<Wicket, "flat">, a: Point, b: Point): { ways: TwoWays; back: Path } | null {
  const at = through(open, gate, a, b);
  let i = 0;
  while (i + 1 < Math.min(shut.n, open.n) && shut.xs[i + 1] === open.xs[i + 1] && shut.ys[i + 1] === open.ys[i + 1]) i++;
  if (at - i < LEAST) return null;
  let k = 0;
  while (Math.hypot(shut.xs[shut.n - 1 - k] - open.xs[open.n - 1 - k], shut.ys[shut.n - 1 - k] - open.ys[open.n - 1 - k]) <= SAME) k++;
  const whole = (part: "xs" | "ys") => Float32Array.from([...open[part].subarray(0, at + 1), ...open[part].slice(i, at).reverse(), ...shut[part].subarray(i + 1)]);
  const xs = whole("xs");
  return { ways: { at: i * STEP, gate: at * STEP, meets: Math.max(0, k - 1) * STEP }, back: { xs, ys: whole("ys"), n: xs.length, length: (xs.length - 1) * STEP } };
}

const longOf = (map: number, lane: number): number => YARDS[map].wicket!.long[lane === SHUT_WAY ? 0 : 1];

type Place = Pick<Raider, "lane" | "d">;

/** How far along one of the ways a place on another of them is, or NaN if it is not on it at all. Whoever turns back goes by some places twice, and then it is the time nearest to `near`. */
export function alongWay(map: number, lane: number, p: Place, near: number): number {
  if (p.lane === lane) return p.d;
  const ways = YARDS[map].wicket?.ways;
  if (!ways || p.lane === AIR || lane === AIR) return NaN;
  const { at, gate, meets } = ways;
  const extra = 2 * (gate - at);
  let { lane: on, d } = p;
  // One on the way back is on the way to the gate as well, or past the parting.
  if (on === BACK_WAY) [on, d] = d <= gate ? [OPEN_WAY, d] : d < gate * 2 - at ? [OPEN_WAY, gate * 2 - d] : [SHUT_WAY, d - extra];
  if (on === lane || d <= at) return d;
  const left = longOf(map, on) - d;
  const over = longOf(map, SHUT_WAY) - left;
  if (lane !== BACK_WAY) return left <= meets ? longOf(map, lane) - left : NaN;
  if (on === SHUT_WAY) return d + extra;
  if (d <= gate) return Math.abs(d - near) <= Math.abs(gate * 2 - d - near) ? d : gate * 2 - d;
  return left <= meets ? over + extra : NaN;
}

/** How near the middle of a gate anybody can stand, along it and beside it. It is there to be tapped, and a bird is taller than she is wide. */
const ALONG = 100;
const BESIDE = 44;
export const byGate = (gate: Pick<Wicket, "x" | "y" | "flat"> | undefined, { x, y }: Point): boolean =>
  !!gate && Math.abs(x - gate.x) < (gate.flat ? ALONG : BESIDE) && Math.abs(y - gate.y) < (gate.flat ? BESIDE : ALONG);
