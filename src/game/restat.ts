import type { Bird, FlockId, Game, Point, Stats, Up } from "./types";
import { ABILITIES } from "./abilities";
import { FLOCK, canUpgrade, statsOf } from "./flock";
import { friendStats, makeFriends } from "./friends";
import { DARK, hayShare, inDark } from "./ground";
import { handStats } from "./hands";
import { onHay } from "./hay";
import { hayOf, perkStats } from "./perks";
import { trophyStats } from "./trophies";
import { hostOf, perch, rideStats } from "./wren";

/**
 * Works out every bird's numbers again: her own upgrades, the bale she is on, what her friend and the perks do for her, and the
 * trick she is doing, then the best rally, beacon and so on she stands in, then the dark. Lanterns are done first time round,
 * so it does not matter who was put down when.
 */
export function restat(g: Game) {
  makeFriends(g);
  // How far each of them reaches by herself, which is how far she can help.
  const reach = g.towers.map((b) => {
    b.s = statsOf(b.kind, b.up);
    if (onHay(g, b)) b.s.range *= hayShare(g.map, b, hayOf(g));
    friendStats(g, b);
    perkStats(g, b);
    trophyStats(g, b);
    handStats(b);
    if (b.rider) {
      perch(b);
      b.rider.s = statsOf(b.rider.kind, b.rider.up);
      if (b.rider.power > 0) ABILITIES[b.rider.kind]?.during?.(b.rider.s);
      rideStats(b);
    }
    const { range } = b.s;
    if (b.power > 0) ABILITIES[b.kind]?.during?.(b.s);
    return range;
  });
  for (const b of g.towers) {
    let rally = 0;
    let beacon = 0;
    let feed = 0;
    for (const [i, other] of g.towers.entries()) {
      if (other === b || (!other.s.rally && !other.s.beacon && !other.s.feed && !other.s.brisk) || Math.hypot(other.x - b.x, other.y - b.y) > reach[i]) continue;
      rally = Math.max(rally, other.s.rally);
      beacon = Math.max(beacon, other.s.beacon);
      feed = Math.max(feed, other.s.feed);
      b.s.haste = Math.max(b.s.haste, other.s.brisk);
    }
    if (feed) b.s.dmg *= 1 + feed;
    if (rally) {
      b.s.rate *= 1 + rally;
      if (b.s.every) b.s.every /= 1 + rally;
    }
    if (beacon && b.kind !== "dot") b.s.range *= 1 + beacon;
    if (inDark(g, b)) b.s.range *= 1 - DARK;
  }
}

/** What a bird would be able to do if she were put down at a place, with the ground and her neighbours counted in, and whether it is dark there. */
export function statsAt(g: Game, kind: FlockId, { x, y }: Point, up: Up = [0, 0]): { s: Stats; dark: boolean } {
  const her = { id: 0, kind, x, y, up } as unknown as Bird;
  const then: Game = { ...g, towers: [...g.towers.map((b) => ({ ...b })), her], events: [] };
  restat(then);
  return { s: her.s, dark: inDark(then, her) };
}

/** How far a bird reaches: as far as she throws, or as far as she goes off. */
const ringOf = (s: Stats): number => s.range || s.splash || 0;

/**
 * A bird's numbers with the next step on one of her paths, where she stands and with everybody round her, or null if there is
 * no such step. For a Wren they are her bird's, as she has none to speak of herself. It is tried out on a copy, so she keeps
 * the friend she has. Whether there is corn for it is neither here nor there.
 */
export function statsWith(g: Game, b: Bird, path: number): Stats | null {
  if (!FLOCK[b.kind].paths || !canUpgrade(b.up, path)) return null;
  const up: Up = [b.up[0], b.up[1]];
  up[path]++;
  const who = hostOf(g, b) ?? b;
  const tried = (t: Bird): Bird => ({ ...t, ...(t === b && { up }), rider: t.rider && tried(t.rider) });
  const then: Game = { ...g, towers: g.towers.map(tried), events: [] };
  restat(then);
  return then.towers[g.towers.indexOf(who)].s;
}

/** How far she would reach with it, or her bird would if she is a Wren, or 0 if it makes no odds. */
export function reachWith(g: Game, b: Bird, path: number): number {
  const s = statsWith(g, b, path);
  const reach = s ? ringOf(s) : 0;
  return Math.abs(reach - ringOf((hostOf(g, b) ?? b).s)) < 1 ? 0 : reach;
}
