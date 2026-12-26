import type { Bird, FlockId, Game } from "./types";
import { FLOCK } from "./flock";
import { isFull } from "./honours";
import { lastRound } from "./legs";
import { dice } from "./market";
import { canHave } from "./perks";
import { restat } from "./restat";
import { onBank } from "./river";
import { isRush } from "./rush";
import { birdOf, everyBird } from "./state";

// Hatching an egg. One is taken from the henhouse and put under a hen, who throws slower for as long as she sits on it
// (see hands.ts). It counts the rounds that are held while she is in her place, so one under a raccoon's arm hatches
// nothing, but goes on where she left off once she is back. If she is sold or carried off for good, that is the end of
// the egg. Whoever comes out waits in the shop, and costs nothing to put down.
//
// The egg was given and not lost, so `eggsLost` has nothing to say about it.

/** Rounds to be held before it hatches. */
export const SIT_FOR = 3;
/** Rounds to be held before anybody feels like sitting, in a yard and in a leg of a season, where there are fewer of them. */
export const SETTLED = 6;
const SOONER = 2;
/** The henhouse keeps this many, whatever happens. */
export const KEEPS = 5;

/** Who might come out, and how likely each of them is next to the others. No chicks, who would be a poor thing to wait for, and no Goldie, as there is a medal for doing without her. */
const COULD_BE: readonly [kind: FlockId, chance: number][] = [
  ["henrietta", 6],
  ["dot", 4],
  ["clover", 3],
  ["puddles", 2],
  ["ziggy", 2],
  ["rusty", 2],
  ["duke", 1],
  ["tom", 3],
  ["goose", 2],
  ["owl", 1],
  ["turkey", 1],
  ["wren", 2],
  ["peacock", 1],
];

/** A hen on the grass who throws. It is throwing that she gives up for it, so Goldie would be sitting for nothing. */
export const isSitter = (kind: FlockId): boolean => FLOCK[kind].breed === "hen" && FLOCK[kind].ground === "grass" && !!FLOCK[kind].shot;

/** Whether there is an egg under somebody already, or somebody out of one who has not been put down yet. */
export const isHatching = (g: Game): boolean => g.gift !== null || everyBird(g).some((b) => b.sits > 0);

/** Whether a bird can be given an egg now. Not if it could not hatch before the last round is over, nor where it would get wet. */
export const canSit = (g: Game, b: Bird): boolean =>
  g.phase === "build" && !isRush(g) && isSitter(b.kind) && g.round >= (g.season ? SOONER : SETTLED) && g.eggs > KEEPS && (g.onward || g.round + SIT_FOR < lastRound(g)) && !onBank(g.map, b) && !isHatching(g);

/** Puts an egg from the henhouse under a bird. */
export function sit(g: Game, id: number): boolean {
  const b = birdOf(g, id);
  if (!b || !canSit(g, b)) return false;
  g.eggs--;
  g.sat++;
  b.sits = SIT_FOR;
  restat(g);
  g.events.push({ t: "sat", x: b.x, y: b.y });
  return true;
}

/** Who comes out of the egg that was put down last. It is always the same one in the same game, so reading that again from where it was saved is no use. */
export function hatchling(g: Game): FlockId {
  const fits = COULD_BE.filter(([kind]) => canHave(g, kind));
  const room = fits.filter(([kind]) => !isFull(g, kind));
  // With two of everybody, whoever it is has to wait for a place.
  const all = room.length ? room : fits;
  let at = dice(Math.imul(g.seed, 6151) + Math.imul(g.sat, 49157))() * all.reduce((sum, [, chance]) => sum + chance, 0);
  return (all.find(([, chance]) => (at -= chance) < 0) ?? all[0])[0];
}

/** Another round has been held, for whoever is sitting. */
export function warmEggs(g: Game) {
  for (const b of g.towers) {
    if (b.sits <= 0 || --b.sits > 0) continue;
    g.gift = hatchling(g);
    restat(g);
    g.events.push({ t: "hatched", x: b.x, y: b.y, kind: g.gift });
  }
}
