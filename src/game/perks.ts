import type { Bird, FlockId, Game, PerkId, Raider } from "./types";
import { FLOCK, FLOCK_ORDER, isPinned } from "./flock";
import { BRAZIER, isWinter } from "./frost";
import { HAY } from "./ground";
import { onHay } from "./hay";
import { halved } from "./honours";
import { eggsOnce, lastRound, ownRound } from "./legs";
import { MAX_EGGS } from "./mischief";
import { RAIDERS } from "./raiders";
import { kindsIn } from "./rounds";
import { has, isFlying } from "./state";
import { YARDS, pathOf, toHenhouse } from "./yards";

// What can be had on market days (see market.ts), and what each of them does. A perk is asked for by name wherever it
// matters (`has`), and most of it is asked here.

/** Rounds between markets, once the last round is behind you. */
export const MARKET_LATER = 10;
/** On a mountain of hay: the share of her range a bird gains, and how much faster she throws. */
const HIGH_HAY = 0.5;
const HAY_PACE = 1.15;
/** How far off the next bird has to be for her to have her elbows free, and how much faster she throws then. */
export const ELBOWS = 100;
const ELBOW_PACE = 1.3;
/** How much further apart friends can be, and how much faster they throw. */
const FAR_FRIENDS = 2;
const FRIEND_PACE = 1.15;
/** How much faster everything is done within reach of a brazier. */
const WARM_PACE = 1.25;
/** Damage is multiplied by this to a raider in a lantern's light. */
const LIT = 1.2;
/** How far from the henhouse the back door reaches, along the path. */
const BACK_DOOR = 280;
/** Corn for each egg, after a round. */
const EGG_MONEY = 2;
/** For tricks that can be done twice: how much longer she rests afterwards. */
export const LONG_REST = 1.5;
/** The share of its speed a raider loses in bottomless mud, and a boss. */
const BOTTOMLESS = 0.65;
const BOSS_BOTTOMLESS = 0.35;

export interface Perk {
  id: PerkId;
  name: string;
  /** One short sentence. */
  text: string;
  /** No two of a sort are put on the stall together, if it can be helped. */
  sort: "corn" | "throw" | "place" | "help";
  /** Whether it would be any use in this game, as it stands. Left out if it always is. */
  use?(g: Game): boolean;
}

/** Whether a bird can be put anywhere in this yard at all. */
export const canHave = (g: Game, kind: FlockId): boolean => FLOCK[kind].ground !== "water" || YARDS[g.map].ponds.length > 0 || !!YARDS[g.map].river || !!YARDS[g.map].sea;
/** The rounds there are still to go, playing on not counted. */
const toCome = (g: Game): number => (g.onward ? MARKET_LATER : lastRound(g) - g.round);

export const PERKS: readonly Perk[] = [
  {
    id: "faces",
    name: "New faces",
    text: "Your first of each kind of bird is half price.",
    sort: "corn",
    use: (g) => FLOCK_ORDER.filter((kind) => canHave(g, kind) && !g.had.includes(kind)).length >= 4,
  },
  { id: "red", name: "Red ribbons", text: "Red rosettes cost a fifth less.", sort: "corn", use: (g) => !has(g, "blue") },
  { id: "blue", name: "Blue ribbons", text: "Blue rosettes cost a fifth less.", sort: "corn", use: (g) => !has(g, "red") },
  { id: "money", name: "Egg money", text: `Every egg you still have pays ${EGG_MONEY} corn after each round.`, sort: "corn" },
  { id: "door", name: "Back door", text: "Raiders seen off near the henhouse pay double.", sort: "corn" },
  { id: "hurry", name: "In good time", text: "Sending rounds early pays double.", sort: "corn", use: (g) => toCome(g) > 4 },
  { id: "hay", name: "Mountains of hay", text: "Birds on hay are quicker, and reach much further.", sort: "place", use: (g) => YARDS[g.map].bales.length > 0 },
  { id: "mud", name: "Bottomless mud", text: "Mud slows raiders twice as much.", sort: "place", use: (g) => YARDS[g.map].mud.length > 0 },
  { id: "elbow", name: "Elbow room", text: "A bird with nobody near her is 30% quicker.", sort: "place" },
  { id: "friends", name: "Firm friends", text: "Best friends are quicker, and can stand twice as far apart.", sort: "place" },
  { id: "warm", name: "Warm feet", text: "Birds near a brazier are a quarter quicker.", sort: "place", use: (g) => isWinter(g.map) },
  { id: "honey", name: "Flying honey", text: "Honey sticks to flyers too.", sort: "throw", use: (g) => flyersToCome(g) },
  { id: "bounce", name: "Rubber eggs", text: "Every egg bounces on to another raider.", sort: "throw" },
  { id: "light", name: "Nowhere to hide", text: "Raiders in Dot's light take a fifth more damage.", sort: "throw" },
  { id: "twice", name: "Second helpings", text: "Shelly and Pepper go off twice.", sort: "help" },
  { id: "encore", name: "Once more", text: "Every trick can be done twice, then takes a longer rest.", sort: "help", use: (g) => !g.rules.includes("notricks") && g.towers.some((b) => isPinned(b.up)) },
  { id: "tom", name: "Tough old bird", text: "Tom gets up again once a round.", sort: "help" },
  { id: "nests", name: "Full nests", text: "After each round, one lost egg comes back.", sort: "help" },
];

const BY_ID = new Map(PERKS.map((p) => [p.id, p]));
export const perkOf = (id: PerkId): Perk => BY_ID.get(id)!;
export const isPerk = (id: unknown): id is PerkId => BY_ID.has(id as PerkId);

function flyersToCome(g: Game): boolean {
  for (let round = g.round + 1; round <= g.round + toCome(g); round++) if (kindsIn(g.map, ownRound(g, round)).some((kind) => RAIDERS[kind].flies)) return true;
  return false;
}

// What they do.

/** The share of her range a bird gains on a bale. */
export const hayOf = (g: Game): number => (has(g, "hay") ? HIGH_HAY : HAY);
/** How much further apart friends can be. */
export const friendSpan = (g: Game): number => (has(g, "friends") ? FAR_FRIENDS : 1);
/** Whether nobody is near a place, apart from the bird in question. */
export const isAlone = (g: Game, b: Pick<Bird, "id" | "x" | "y">): boolean => !g.towers.some((o) => o.id !== b.id && Math.hypot(o.x - b.x, o.y - b.y) < ELBOWS);

/** Whether a place is in the warmth of a brazier. */
export const isWarm = (g: Game, { x, y }: Pick<Bird, "x" | "y">): boolean => g.braziers.some((z) => Math.hypot(z.x - x, z.y - y) <= BRAZIER.reach);

/** What the perks do to a bird's own numbers. Asked by `restat`, after her range on hay and before her neighbours. */
export function perkStats(g: Game, b: Bird) {
  if (!g.perks.length) return;
  const { s } = b;
  let pace = 1;
  if (has(g, "hay") && onHay(g, b)) pace *= HAY_PACE;
  if (has(g, "elbow") && isAlone(g, b)) pace *= ELBOW_PACE;
  if (has(g, "warm") && isWarm(g, b)) pace *= WARM_PACE;
  if (has(g, "friends") && b.friend) pace *= FRIEND_PACE;
  s.rate *= pace;
  s.every /= pace;
  if (has(g, "bounce") && FLOCK[b.kind].shot === "egg") s.skips++;
  if (has(g, "tom") && b.kind === "tom") s.lives++;
}

/** How much harder a blow is on this raider. */
export const litShare = (g: Game, r: Raider): number => (r.lit && has(g, "light") ? LIT : 1);
/** Whether honey sticks to what is flying, and whether it cannot get at this raider for its being up in the air. */
export const honeyFlies = (g: Game): boolean => has(g, "honey");
export const overHoney = (g: Game, r: Raider): boolean => isFlying(g, r) && !honeyFlies(g);
/** What is left of a raider's speed in this mud, given what there would be of it. */
export function deepMud(g: Game, r: Raider, share: number): number {
  if (share === 1 || !has(g, "mud")) return share;
  return 1 - (RAIDERS[r.kind].boss ? BOSS_BOTTOMLESS : BOTTOMLESS);
}

/** How far along a path the back door begins. */
export const backDoor = (map: number, lane: number): number => toHenhouse(map, lane, 0) - BACK_DOOR;
/** How many times over a raider pays, for where it was seen off. */
export const doorShare = (g: Game, r: Raider): number => (has(g, "door") && r.d >= backDoor(g.map, r.lane) ? 2 : 1);

/** What the perks bring in when a round has been held. */
export function perkPay(g: Game) {
  const path = pathOf(g.map);
  const [x, y] = [100, path.ys[path.n - 1]];
  if (has(g, "money")) {
    const n = halved(g, g.eggs * EGG_MONEY);
    g.corn += n;
    if (n) g.events.push({ t: "corn", x, y, n });
  }
  // One that was put under a hen is not lost.
  if (has(g, "nests") && g.eggs + g.sat < Math.min(MAX_EGGS, eggsOnce(g))) {
    g.eggs++;
    g.events.push({ t: "saved", x, y: y - 24, eggs: 1 });
  }
}
