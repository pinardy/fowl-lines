import type { Bird, Game, PerkId, Point, Raider } from "./types";
import { isBelow } from "./burrows";
import { RAIDERS } from "./raiders";
import { isDiving } from "./sea";
import { hasTakenOff } from "./strays";
import { isLoft, pathOf, toHenhouse } from "./yards";

// What everybody asks about a game as it stands. Nothing here changes one, or needs any of the other rules to answer.

/** A bird in the yard, or a raider, by number. Nobody goes by 0. */
export const birdOf = (g: Game, id: number): Bird | undefined => g.towers.find((b) => b.id === id) ?? g.towers.find((b) => b.rider?.id === id)?.rider ?? undefined;
export const raiderOf = (g: Game, id: number): Raider | undefined => g.raiders.find((r) => r.id === id);

/** Some birds, and whoever sits on their backs. */
export const withRiders = (birds: readonly Bird[]): Bird[] => birds.flatMap((b) => (b.rider ? [b, b.rider] : b));
/** The birds under somebody's arm. */
export const carried = (g: Game): Bird[] => g.raiders.flatMap((r) => r.bird ?? []);
/** Everybody with a place in the yard, whether she is in it or not. */
export const everyBird = (g: Game): Bird[] => withRiders([...g.towers, ...carried(g)]);

/** Whether a perk has been picked on a market day. */
export const has = (g: Game, id: PerkId): boolean => g.perks.includes(id);

/** In a lantern's light, or frightened up by a crow. */
const isShown = (g: Game, r: Raider): boolean => r.lit || r.shownUntil > g.tick;
/** Underground, down a burrow, or under the sea, where nothing can aim at it. Nobody can dig with a golden egg to carry. */
export const isUnder = (g: Game, r: Raider): boolean => (!!RAIDERS[r.kind].digs && !r.gold && !isShown(g, r)) || isDiving(r) || isBelow(r);
/** Whether it has wings to be brought down off: always, for some, and for the moth while she is up. */
export const isWinged = (r: Raider): boolean => !!RAIDERS[r.kind].flies || hasTakenOff(r);
/** In the air on its own wings. */
export const isOnWing = (g: Game, r: Raider): boolean => isWinged(r) && r.shownUntil <= g.tick;
/** Up on a beam, or on its way up to one. */
export const isAloft = (g: Game, r: Raider): boolean => isLoft(g.map, r.lane);
/** In the air, or up on a beam, which comes to the same for whoever cannot reach that high, and for whatever is on the floor. */
export const isFlying = (g: Game, r: Raider): boolean => isOnWing(g, r) || isAloft(g, r);
/** Whether what is on the path makes a difference to a raider: not in the air, underground, at a run, or off it altogether. */
export const onFoot = (g: Game, r: Raider): boolean => !r.off && r.dash <= 0 && !isFlying(g, r) && !isUnder(g, r);

/** Where a bird has her feet, which for Mabel is wherever she has run to. Olive's are off the ground, so hers count from her post. */
export const feetOf = (b: Bird): Point => (b.kind === "goose" && b.out ? { x: b.out.x, y: b.out.y } : { x: b.x, y: b.y });

/** Which way along the path a raider is going: 1 for the henhouse, -1 for the hedge, with an egg, a chicken or some corn. */
export const heading = (r: Raider): 1 | -1 => (r.loot > 0 || r.gold || r.bird || r.chick || r.beak > 0 ? -1 : 1);

/**
 * How near a raider is to what it is after, for birds who aim at the first or the last: the henhouse, or the hedge for a thief.
 * It is counted back from 0 on getting there, because one path can be longer than another. A raccoon with a chicken counts as
 * twice as near as he is, since she is worth more than an egg and there is only the way back to catch him on, and so does
 * anybody with the golden egg or the lost chick. A rook counts as twice as far, since corn is worth less.
 */
export const progress = (g: Game, r: Raider): number => (r.bird || r.gold || r.chick ? -r.d / 2 : r.loot > 0 ? -r.d : r.beak > 0 ? -r.d * 2 : -toHenhouse(g.map, r.lane, r.d));

/** Where a raider ends up when it is pushed back the way it came. For a thief, that is back towards the henhouse. */
export const pushedBack = (g: Game, r: Raider, far: number): number => Math.max(0, Math.min(pathOf(g.map, r.lane).length, r.d - far * heading(r)));
