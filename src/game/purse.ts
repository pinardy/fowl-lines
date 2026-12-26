import type { FlockId, Game, Side, Team } from "./types";

// Whose corn is whose, for two players on the same side (team.ts). In any other game there is only the one store of it, and
// everything here comes down to `g.corn`.
//
// `g.corn` is the corn of whoever's hand is up, which is whose birds are in the shop, and `g.team.other` is what the other
// one has. So the rest of the rules can go on asking for `g.corn`, but for what has to do with a bird: she is paid for by
// whoever she belongs to, and her price goes to them, whichever hand is up at the time.

/** Corn that goes from one to the other at a time. */
export const GIFT = 50;

/** Whose bird this is. It goes by her kind. */
export const ownerOf = (team: Team, kind: FlockId): Side => (team.flocks[1].includes(kind) ? 1 : 0);

/** The corn one of the two players has. */
export const cornOf = (g: Game, side: Side): number => (!g.team || g.team.hand === side ? g.corn : g.team.other);

/** The corn there is for a kind of bird. */
export const cornFor = (g: Game, kind: FlockId): number => (g.team ? cornOf(g, ownerOf(g.team, kind)) : g.corn);

/** Gives one of the players corn, or takes it, if it is less than nothing. */
export function payTo(g: Game, side: Side, corn: number) {
  if (g.team && side !== g.team.hand) g.team.other += corn;
  else g.corn += corn;
}
/** The same for whoever has this kind of bird. */
export const pay = (g: Game, kind: FlockId, corn: number) => payTo(g, g.team ? ownerOf(g.team, kind) : 0, corn);

/** Has one of the players put their hand up. */
export function turnTo(g: Game, side: Side) {
  const { team } = g;
  if (!team || team.hand === side) return;
  [g.corn, team.other] = [team.other, g.corn];
  team.hand = side;
}

/** Whoever's hand is up gives the other some corn, if they have it to give. */
export function give(g: Game): boolean {
  if (!g.team || g.phase === "lost" || g.corn < GIFT) return false;
  g.corn -= GIFT;
  g.team.other += GIFT;
  return true;
}

/**
 * Does something that may bring corn in, or lose some, for both players at once. It is all in one heap while that goes on,
 * so it makes no odds whose hand is up, and then each has what they had with half of whatever has been earned. An odd
 * grain goes to each of them by turns. What comes back for a bird a raccoon got away with is for whoever's bird she was.
 */
export function together<T>(g: Game, does: () => T): T {
  const { team } = g;
  if (!team) return does();
  const had = [cornOf(g, 0), cornOf(g, 1)];
  const before = g.events.length;
  g.corn += team.other;
  team.other = 0;
  const done = does();
  const now = g.corn + team.other;
  if (now !== had[0] + had[1]) {
    for (const e of g.events.slice(before)) if (e.t === "taken") had[ownerOf(team, e.kind)] += e.corn;
    const more = now - had[0] - had[1];
    const half = Math.floor(more / 2);
    const lucky = team.odd;
    if (half * 2 !== more) team.odd = lucky ? 0 : 1;
    had[lucky] += more - half;
    had[lucky ? 0 : 1] += half;
    // A rook takes from both, but nobody can be robbed of more than they have.
    for (const side of [0, 1])
      if (had[side] < 0) {
        had[1 - side] += had[side];
        had[side] = 0;
      }
  }
  [g.corn, team.other] = team.hand ? [had[1], had[0]] : [had[0], had[1]];
  return done;
}
