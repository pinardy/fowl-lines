import type { Bird, FlockId, Game, Point, Stats } from "./types";
import { statsOf } from "./flock";
import { friendSpan } from "./perks";
import { birdOf, carried } from "./state";

// Best friends: pairs of birds who help each other when they stand side by side. A bird has one friend at a time, and
// keeps her until one of them goes, so putting somebody else down, or moving her there, never breaks up a pair.

interface Friendship {
  pair: readonly [FlockId, FlockId];
  /** What comes of it, in a few words. */
  says: string;
  /** What it does to the numbers of each of the two. `friend` is what the other one can do by herself, upgrades and all. */
  gives(s: Stats, kind: FlockId, friend: Stats): void;
}

/** How near two friends have to be, middle to middle: room for one more bird between them. */
export const FRIEND_REACH = 84;

/** Honey of whatever sort Clover has, for a chick to go off with. */
const honeyed = (s: Stats, clover: Stats) => {
  s.slow = clover.slow;
  s.slowFor = clover.slowFor;
  s.sting = clover.sting;
  s.swarm = clover.swarm;
  s.stun = clover.stun;
};

/** To add a pair, add a line. A bird can be in as many as you like. */
export const FRIENDSHIPS: readonly Friendship[] = [
  { pair: ["henrietta", "pip"], says: "Both throw faster", gives: (s) => (s.rate *= 1.15) },
  { pair: ["dot", "henrietta"], says: "Eggs hit flyers harder", gives: (s, kind) => kind === "henrietta" && (s.flyer *= 2) },
  { pair: ["dot", "ziggy"], says: "Quills catch fire", gives: (s, kind) => kind === "ziggy" && (s.burn = 2) },
  { pair: ["clover", "pepper"], says: "Sticky blast", gives: (s, kind, friend) => kind === "pepper" && honeyed(s, friend) },
  { pair: ["clover", "shelly"], says: "Sticky blast", gives: (s, kind, friend) => kind === "shelly" && honeyed(s, friend) },
  { pair: ["goldie", "tom"], says: "Goldie feeds Tom", gives: (s, kind) => kind === "goldie" && (s.treat = 0.25) },
  { pair: ["puddles", "duke"], says: "Bigger splash", gives: (s, kind) => kind === "duke" && (s.splash *= 1.35) },
  { pair: ["rusty", "pip"], says: "Rusty crows sooner", gives: (s, kind) => kind === "rusty" && (s.every *= 0.7) },
  { pair: ["dot", "owl"], says: "Olive grounds flyers", gives: (s, kind) => kind === "owl" && (s.ground += 2) },
  { pair: ["tom", "goose"], says: "Mabel hauls them back", gives: (s, kind) => kind === "goose" && (s.haul += 10) },
  { pair: ["goldie", "turkey"], says: "Bigger pumpkins", gives: (s, kind) => kind === "turkey" && (s.dmg *= 1.25) },
  { pair: ["ziggy", "peacock"], says: "Quills hurt starers more", gives: (s, kind) => kind === "ziggy" && (s.steady = 1.5) },
];

/** What these two are to each other, if anything. */
export const friendship = (a: FlockId, b: FlockId): Friendship | undefined =>
  FRIENDSHIPS.find(({ pair: [x, y] }) => (x === a && y === b) || (x === b && y === a));

/** The bird who would be this one's friend: the nearest of those near enough with nobody yet. */
function nearestFriend(g: Game, kind: FlockId, { x, y }: Point, among: readonly Bird[]): Bird | undefined {
  let best = FRIEND_REACH * friendSpan(g);
  let found: Bird | undefined;
  for (const b of among) {
    const dist = Math.hypot(b.x - x, b.y - y);
    if (b.friend || dist > best || (dist === best && found) || !friendship(kind, b.kind)) continue;
    best = dist;
    found = b;
  }
  return found;
}

/**
 * Works out who is whose friend, and says so if there is a pair that was not one before. Those who are friends stay so for
 * as long as they are near enough, and the rest are paired off, first come, first served. A bird a raccoon has is
 * nobody's friend until she is back.
 */
export function makeFriends(g: Game) {
  const reach = FRIEND_REACH * friendSpan(g);
  const were = g.towers.map((b) => b.friend);
  const still = g.towers.map((b) => {
    const friend = birdOf(g, b.friend);
    return friend?.friend === b.id && Math.hypot(b.x - friend.x, b.y - friend.y) <= reach && !!friendship(b.kind, friend.kind);
  });
  for (const b of carried(g)) b.friend = 0;
  g.towers.forEach((b, i) => {
    if (!still[i]) b.friend = 0;
  });
  g.towers.forEach((b, i) => {
    const friend = b.friend ? undefined : nearestFriend(g, b.kind, b, g.towers.slice(0, i));
    if (!friend) return;
    b.friend = friend.id;
    friend.friend = b.id;
    if (were[i] !== friend.id) g.events.push({ t: "friends", x: (b.x + friend.x) / 2, y: (b.y + friend.y) / 2 });
  });
}

/** Gives a bird who is back after all the friend she had, if she is still there, whoever that one has taken up with meanwhile. `restat` sees to the rest. */
export function reunite(g: Game, b: Bird) {
  const friend = birdOf(g, b.friend);
  if (!friend || Math.hypot(b.x - friend.x, b.y - friend.y) > FRIEND_REACH * friendSpan(g)) return;
  const other = birdOf(g, friend.friend);
  if (other) other.friend = 0;
  friend.friend = b.id;
}

/** A bird's friend, and what they are to each other. */
export function friendOf(g: Game, b: Bird): { bird: Bird; says: string } | null {
  const bird = birdOf(g, b.friend);
  return bird ? { bird, says: friendship(b.kind, bird.kind)?.says ?? "" } : null;
}

/** What her friend does for a bird's own numbers. */
export function friendStats(g: Game, b: Bird) {
  const friend = birdOf(g, b.friend);
  if (friend) friendship(b.kind, friend.kind)?.gives(b.s, b.kind, statsOf(friend.kind, friend.up));
}

/** For a bird about to be put down, or `moving` from where she was: everybody in the yard who could be her friend, and the one who would be, from there. */
export function friendsFor(g: Game, kind: FlockId, spot: Point, moving?: Bird): { could: Bird[]; would: Bird | undefined; says: string } {
  const could = g.towers.filter((b) => (!b.friend || b.friend === moving?.id) && friendship(kind, b.kind));
  let would = nearestFriend(g, kind, spot, could);
  if (moving) {
    // The friend she leaves behind may take up with somebody else, so it is tried out.
    const then: Game = { ...g, towers: g.towers.map((b) => ({ ...b, ...(b === moving && { x: spot.x, y: spot.y }) })), events: [] };
    makeFriends(then);
    const id = birdOf(then, moving.id)?.friend ?? 0;
    would = birdOf(g, id);
  }
  return { could, would, says: (would && friendship(kind, would.kind)?.says) ?? "" };
}

/** Goldie shares what she has just scratched up with her friend, who feels the better for it. */
export function shareLunch(g: Game, b: Bird) {
  const friend = b.s.treat && friendOf(g, b)?.bird;
  if (!friend || friend.hp <= 0 || friend.hp >= friend.s.hp) return;
  friend.hp = Math.min(friend.s.hp, friend.hp + friend.s.hp * b.s.treat);
  g.events.push({ t: "fed", x: friend.x, y: friend.y });
}
