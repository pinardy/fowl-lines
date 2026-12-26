import type { Coming, Game, Raider, RaiderId } from "./types";
import { halved } from "./honours";
import { ownRound } from "./legs";
import { together } from "./purse";
import { RAIDERS } from "./raiders";
import { HZ, headsIn, kindsIn } from "./rounds";
import { setPieceOf } from "./setpieces";
import { heading } from "./state";
import { YARDS, isField } from "./yards";

// A raider dressed as a hen. He strolls up the path with a beak tied on, and no bird sees anything wrong with him: nobody
// throws at him, swoops on him or rolls anything his way, and what is thrown at somebody else goes by him. The player can
// see it, and a tap pulls the costume off. Then he stands there for a moment, too surprised to move.
//
// It comes off by itself in the light of a lantern, when anything does hit him (a boot meant for somebody else, a pumpkin, a
// train), when he walks into Tom, who is not fooled, and when he has got into the henhouse and is off with the golden egg.
// So as not to give himself away he leaves the vegetables and the corn cart alone. For the rest he does as he would without
// it: he still stops short at the scarecrow, and Bramble herds him, neither of which would happen to a hen.
//
// `hen` on a raider is that he has it on, and `caught` the tick he gets over losing it. Which rounds he comes in is worked
// out here from the yard, so there is nothing else to save. He is one of those who were coming anyway, and never one more.

/** The sorts of game he is in. */
const WAYS: readonly string[] = ["yard", "field", "team"];

/** What having met him is remembered by, among the kinds of raider. */
export const DISGUISE = "disguise";
/** The most he walks at with it on, in units a second. A fox does 50. */
const STROLL = 42;
/** How long he stands there without it. */
export const SURPRISE = Math.round(1.3 * HZ);
/** How far down the path he is before a lantern shows him up, which is when he is well clear of the hedge. Before that nobody has had a chance to see through him. */
export const IN_VIEW = 170;
/** Corn for the player who has pulled it off him. */
export const REWARD = 10;

/** Who can get into one, the likeliest first. */
const WEARERS: readonly RaiderId[] = ["fox", "weasel", "badger", "wolf"];
/** One round in every so many has somebody in it who has dressed up, from this one on. */
export const FROM = 7;
export const EVERY = 5;
/** With this many of his kind in a round that is this far on, there are two of them. */
const CROWD = 12;
const BOLDER = 12;
/** How far down the line of his kind he is, for one and for two of them. One is always the last of it, and strolls along by himself where there is a chance of seeing him. */
const PLACES: readonly (readonly number[])[] = [[1], [0.45, 1]];

interface Dressed {
  kind: RaiderId;
  /** Which of that kind they are, counted from 0. */
  which: readonly number[];
}

/** Who would dress up in a round of a yard, if anybody could. Nobody does with a boss about, or when there is something else on. */
function wearerIn(map: number, round: number): Dressed | null {
  if (round < FROM || setPieceOf(map, round)) return null;
  const heads = headsIn(map, round);
  if (heads.some(([kind]) => RAIDERS[kind].boss)) return null;
  for (const kind of WEARERS) {
    // There is no telling a hen from a weasel up on a beam.
    if (RAIDERS[kind].climbs && YARDS[map].loft !== undefined) continue;
    const count = heads.find(([k]) => k === kind)?.[1] ?? 0;
    if (count) return { kind, which: PLACES[count >= CROWD && round >= BOLDER ? 1 : 0].map((part) => Math.floor((count - 1) * part)) };
  }
  return null;
}

/** Whoever is in a round for the first time in its yard. */
function strangersIn(map: number, round: number): RaiderId[] {
  const before = new Set<RaiderId>();
  for (let n = 1; n < round; n++) for (const kind of kindsIn(map, n)) before.add(kind);
  return kindsIn(map, round).filter((kind) => !before.has(kind));
}

/** How little a round suits him. One where somebody new is met is only for when there is nothing better, as that is enough to be
    looking at, and least of all with moles, who take some looking for themselves. */
function awkward(map: number, round: number, { kind }: Dressed): number {
  const strangers = strangersIn(map, round);
  // Then they are not all in the same rounds in every yard.
  const turn = ((round + (isField(map) ? 0 : map)) % EVERY) / 10;
  return (strangers.length ? 10 : 0) + (strangers.some((k) => RAIDERS[k].digs) ? 10 : 0) + WEARERS.indexOf(kind) + turn;
}

const known = new Map<string, Dressed | null>();
/** Who comes dressed up in one of a yard's own rounds, if anybody does. */
export function dressedIn(map: number, own: number): Dressed | null {
  if (own < FROM) return null;
  // An open field has the same number again for other fences, and who comes hangs on what is in it.
  const key = `${map}:${own}`;
  let mine = isField(map) ? undefined : known.get(key);
  if (mine !== undefined) return mine;
  const first = own - ((own - FROM) % EVERY);
  let best = 0;
  let least = Infinity;
  for (let round = first; round < first + EVERY; round++) {
    const who = wearerIn(map, round);
    const bad = who ? awkward(map, round, who) : Infinity;
    if (bad < least) [best, least] = [round, bad];
  }
  mine = best === own ? wearerIn(map, own) : null;
  if (!isField(map)) known.set(key, mine);
  return mine;
}

/** The same for a round of a game, in the sorts of game he is in. */
export const disguisedIn = (g: Game, n: number): Dressed | null => (WAYS.includes(g.way) ? dressedIn(g.map, ownRound(g, n)) : null);

/** Whoever is about to come in a round, with a costume for those who have one. */
export function dressUp(g: Game, n: number, who: Coming[]): Coming[] {
  const dressed = disguisedIn(g, n);
  if (!dressed) return who;
  let nth = 0;
  return who.map((c) => (c.kind === dressed.kind && dressed.which.includes(nth++) ? { ...c, hen: true } : c));
}

/** Pulls it off him, or knocks it off. */
export function unmask(g: Game, r: Raider, corn: number = 0) {
  if (!r.hen) return;
  r.hen = false;
  r.caught = g.tick + SURPRISE;
  g.corn += corn;
  g.events.push({ t: "unmasked", x: r.x, y: r.y, n: corn });
}

/** The player has tapped a raider. False if there was nothing to pull off him, and then it is a tap like any other. It can be done with the yard stopped. */
export function pullOff(g: Game, id: number): boolean {
  const r = g.raiders.find((r) => r.id === id);
  if (!r?.hen || r.hp <= 0) return false;
  together(g, () => unmask(g, r, halved(g, REWARD)));
  return true;
}

/** Whoever has given himself away: in a lantern's light, with his teeth in Tom, or on his way out with the golden egg. */
export function seeThrough(g: Game) {
  for (const r of g.raiders) if (r.hen && ((r.lit && r.d > IN_VIEW) || r.bite >= 0 || heading(r) < 0)) unmask(g, r);
}

/** What his pace is multiplied by: he is in no hurry with it on, and stops dead without it. */
export const strut = (g: Game, r: Raider): number => (r.hen ? Math.min(1, STROLL / RAIDERS[r.kind].speed) : r.caught > g.tick ? 0 : 1);
