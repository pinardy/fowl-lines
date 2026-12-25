import type { Bird, FlockId, Game, Point, RaiderId, Yard } from "./types";
import { ABILITIES, heldBack, inReach } from "./abilities";
import { place, spotFor, upgrade } from "./birds";
import { FLOCK, PINNED, canUpgrade, statsOf } from "./flock";
import { SHORT, forkOf } from "./fork";
import { HOLDS, swing } from "./gate";
import { birdCost, stepCost } from "./market";
import { inFlood } from "./river";
import { HZ } from "./rounds";
import { bringFor } from "./scout";
import { withRiders } from "./state";
import { useAbility } from "./tricks";
import { BOUNDS, STEP, YARDS, isLoft, pathsOf } from "./yards";

// The flock that looks after itself while the player is the fox (fox.ts). It has a few birds to begin with, each yard its
// own few, so that there is something to find out about each of them. After every raid it buys an answer to whoever gave it
// the most trouble. It does nothing during a raid, being asleep, but for the gate, which swings by itself.

/** A bird to put down, or with a number after it, a step on her red rosette (0) or her blue one (1). */
type Want = FlockId | `${FlockId}:0` | `${FlockId}:1`;

/** Who is there to begin with, and who comes after each raid whatever was sent. Every one of them leaves something out. */
interface Plan {
  first: readonly Want[];
  then: readonly FlockId[];
}
const PLANS: Record<string, Plan> = {
  // Eggs and nothing else, so buckets have it all their own way.
  "Long Meadow": { first: ["henrietta", "henrietta", "henrietta", "pip"], then: ["duke", "dot", "clover", "ziggy"] },
  // Puddles skips stones along a crowd, and nobody has a lantern for a good while.
  "Mill Pond": { first: ["puddles", "henrietta", "puddles:0", "duke"], then: ["henrietta", "ziggy", "dot", "duke"] },
  // A lantern, and quills. Quick ones get by.
  "Short Cut": { first: ["dot", "ziggy", "henrietta"], then: ["pip", "duke", "henrietta", "clover"] },
  // Boots and honey, which are no use against wings.
  "Two Gaps": { first: ["duke", "clover", "henrietta", "duke", "henrietta"], then: ["dot", "henrietta", "ziggy", "duke"] },
  "Old Orchard": { first: ["henrietta", "duke", "goose", "henrietta"], then: ["pip", "dot", "clover", "ziggy"] },
  "The Ford": { first: ["ziggy", "henrietta", "pip", "henrietta:1"], then: ["clover", "dot", "henrietta", "duke"] },
  "Winter Yard": { first: ["duke", "henrietta", "rusty", "henrietta"], then: ["pip", "ziggy", "dot", "duke"] },
  // Mostly for the floor. The beams are left alone to begin with.
  "The Barn": { first: ["duke", "clover", "henrietta", "henrietta", "duke:0"], then: ["dot", "henrietta", "rusty", "ziggy"] },
  "Crossroads": { first: ["tom", "ziggy", "henrietta", "duke", "henrietta", "ziggy", "dot", "puddles"], then: ["pip", "clover", "duke", "ziggy"] },
};
/** For a yard with no plan of its own: some for each grade, picked by its name. */
const ANY: Record<Yard["grade"], readonly Plan[]> = {
  Easy: [PLANS["Long Meadow"], { first: ["henrietta", "henrietta", "goose"], then: ["pip", "dot", "duke", "ziggy"] }],
  Medium: [
    { first: ["duke", "clover", "henrietta", "henrietta"], then: ["dot", "henrietta", "ziggy", "duke"] },
    { first: ["ziggy", "henrietta", "clover", "ziggy:1"], then: ["dot", "henrietta", "duke", "ziggy"] },
    { first: ["henrietta", "duke", "goose", "henrietta:1"], then: ["pip", "dot", "ziggy", "duke"] },
  ],
  Hard: [
    { first: ["dot", "ziggy", "henrietta", "henrietta"], then: ["pip", "duke", "ziggy", "clover"] },
    { first: ["duke", "henrietta", "rusty", "henrietta"], then: ["pip", "ziggy", "dot", "duke"] },
  ],
};
const planOf = (map: number): Plan => {
  const { name, grade } = YARDS[map];
  const any = ANY[grade];
  return PLANS[name] ?? any[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % any.length];
};

/** Corn to answer each raid with, from the first to the last but one. */
const PURSE: Record<Yard["grade"], readonly number[]> = {
  Easy: [140, 170, 200, 230],
  Medium: [160, 190, 220, 260],
  Hard: [180, 210, 240, 280],
};

/** And this much more for every egg that went. The worse it was, the harder they work, so no one trick does it twice. */
const SORE = 20;

/** The rosette each of them goes in for, which is the one that helps most here. */
const PATHS: Partial<Record<FlockId, 0 | 1>> = { henrietta: 1, pip: 0, dot: 1, clover: 0, puddles: 0, ziggy: 0, rusty: 0, duke: 0, tom: 0, goose: 0, owl: 0 };
/** Who to bring for the two that anybody will do for, and for the sow, whom Hector would be best for. There are no turkeys in this flock. */
const PLAIN: Partial<Record<RaiderId, readonly FlockId[]>> = { fox: ["henrietta", "pip"], weasel: ["clover", "pip"], sow: ["duke", "puddles"] };

/** How far apart the places to look at are. */
const GRID = 24;
/** A lantern or a crow is worth more near the beams, as it brings down whoever is up there. */
const LOFTY: Partial<Record<FlockId, number>> = { duke: 0, clover: 0, goose: 0, dot: 2.5, rusty: 2.5 };

/** The place where a bird would have the most path in reach. Null if there is nowhere for her. */
function bestSpot(g: Game, kind: FlockId): Point | null {
  const paths = pathsOf(g.map);
  if (FLOCK[kind].ground === "path") {
    // A good way along, and where the rest of them can reach.
    for (const share of [0.6, 0.5, 0.7, 0.4]) {
      const path = paths[0];
      const i = Math.floor(path.n * share);
      const spot = spotFor(g, kind, path.xs[i], path.ys[i]);
      if (spot.ok) return spot;
    }
    return null;
  }
  const reach = (statsOf(kind, [0, 0]).range || 80) * 1.1;
  const fork = forkOf(g.map);
  let best: Point | null = null;
  let top = 0;
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += GRID)
    for (let y = BOUNDS.y0; y <= BOUNDS.y1; y += GRID) {
      const spot = spotFor(g, kind, x, y);
      // Nobody in her senses stands where the river comes up.
      if (!spot.ok || (FLOCK[kind].ground === "grass" && inFlood(g.map, spot.x, spot.y))) continue;
      let covers = 0;
      for (const [lane, path] of paths.entries()) {
        const worth = isLoft(g.map, lane) ? (LOFTY[kind] ?? 1.3) : 1;
        if (!worth) continue;
        for (let i = 0; i < path.n; i += 6) {
          // The ends of a path that forks are the same path, and only count once.
          if (fork && lane && (i * STEP < fork.at || (path.n - 1 - i) * STEP < fork.meets)) continue;
          if (Math.hypot(path.xs[i] - spot.x, path.ys[i] - spot.y) < reach) covers += worth;
        }
      }
      if (covers <= top) continue;
      top = covers;
      best = spot;
    }
  return best;
}

/** What a step costs, and the bird who would take it: the one who has most of them, so that they do not all stop halfway. */
function stepFor(g: Game, kind: FlockId, path: 0 | 1): { bird: Bird; cost: number } | null {
  const [bird] = g.towers.filter((b) => b.kind === kind && b.up[path] < PINNED && canUpgrade(b.up, path)).sort((a, b) => b.up[path] - a.up[path] || a.id - b.id);
  return bird ? { bird, cost: stepCost(g, kind, path, bird.up[path]) } : null;
}

/** Buys something, if there is the corn and the room for it. Returns the bird it was for. */
function buy(g: Game, want: Want): Bird | null {
  const [kind, path] = want.split(":") as [FlockId, string | undefined];
  if (path === undefined) {
    if (g.corn < birdCost(g, kind)) return null;
    const spot = bestSpot(g, kind);
    return spot && place(g, kind, spot.x, spot.y);
  }
  const next = stepFor(g, kind, +path as 0 | 1);
  return next && upgrade(g, next.bird.id, +path) ? next.bird : null;
}

/** Puts the first of the flock in a yard. */
export function setOut(g: Game) {
  g.corn = 1e6;
  for (const want of planOf(g.map).first) buy(g, want);
  g.corn = 0;
  g.events.length = 0;
}

/** Whoever would be brought for a kind of raider, and can be: nobody who only goes off once, nor anybody who has to have water where there is none. */
const answersTo = (kind: RaiderId): readonly FlockId[] => (PLAIN[kind] ?? bringFor(kind)).filter((id) => !FLOCK[id].once);

/** The next thing to buy against a kind of raider: first one of whoever is best for it, then her rosette, then the one after, and so on round. */
function answer(g: Game, kind: RaiderId): Bird | null {
  for (const id of answersTo(kind)) {
    const path = PATHS[id] ?? 0;
    const have = g.towers.filter((b) => b.kind === id);
    if (have.some((b) => b.up[path] < PINNED)) return buy(g, `${id}:${path}`);
    if (have.length < 2) {
      const bird = buy(g, id);
      if (bird || g.corn < birdCost(g, id)) return bird;
    }
  }
  return null;
}

/** Whose turn it is to be answered: mostly the worst of them. */
const TURNS = [0, 0, 1, 0, 2, 1, 0, 0];

/**
 * After a raid, the flock mends itself. `trouble` is the kinds of raider there have been, the worst first, and
 * `lost` the eggs that went. What is not spent is kept for the next time. Returns the birds who are new, or have a new rosette.
 */
export function mend(g: Game, raid: number, trouble: readonly RaiderId[], lost: number, kept: number): { birds: Bird[]; left: number } {
  const purse = PURSE[YARDS[g.map].grade];
  const birds: Bird[] = [];
  const due = planOf(g.map).then[raid - 1];
  if (due) {
    g.corn = 1e6;
    const bird = (g.towers.some((b) => b.kind === due) && buy(g, `${due}:${PATHS[due] ?? 0}`)) || buy(g, due);
    if (bird) birds.push(bird);
  }
  g.corn = kept + purse[Math.min(raid, purse.length) - 1] + lost * SORE;
  for (const turn of TURNS) {
    const kind = trouble[turn];
    const bird = kind && answer(g, kind);
    if (bird && !birds.includes(bird)) birds.push(bird);
  }
  const left = g.corn;
  g.corn = 0;
  return { birds, left };
}

/** Has the gate shut the short way whenever it is fit to, until it falls open. So it can be worn out on purpose. */
export function mindGate(g: Game) {
  const { gate } = g;
  if (gate && gate.way === SHORT && !gate.worn && gate.left >= HOLDS && g.phase === "wave") swing(g);
}

/** So many raiders at once are worth a trick, or a single one this tough. */
const CROWD = 3;
const TOUGH = 20;
/** Ticks between looks round, or a trick would go on the first of them to put a nose in. */
const LOOK_EVERY = HZ;

/** Has the birds do their tricks by themselves, when there are enough raiders about them to be worth it. This is for a flock with a player to it, who has no other hand in a raid (see duel.ts). */
export function doTricks(g: Game) {
  if (g.phase !== "wave" || g.tick % LOOK_EVERY) return;
  for (const b of withRiders(g.towers)) {
    const trick = ABILITIES[b.kind];
    if (!trick || heldBack(g, b)) continue;
    const near = inReach(g, b, Math.min(trick.reach(b), 400));
    if (near.length >= CROWD || near.some((r) => r.hp + r.bucket >= TOUGH)) useAbility(g, b.id);
  }
}
