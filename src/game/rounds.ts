import type { Coming, RaiderId } from "./types";
import { waysIn } from "./fork";
import { withNewcomers } from "./newcomers";
import { planFor, wolfPack, type Group } from "./plans";
import { RAIDERS } from "./raiders";
import { waysOpen } from "./sea";
import { HEAD_START, cartLane, setPieceOf } from "./setpieces";
import { ROUNDS, YARDS } from "./yards";

// Who comes in each round, and how much tougher they are by then.

/** Ticks a second. */
export const HZ = 60;

/** Long Meadow's rounds, and what the other yards make theirs from (see plans.ts). */
const SCRIPT: Group[][] = [
  [["fox", 8, 1.5]],
  [["fox", 14, 1]],
  [
    ["fox", 10, 0.9],
    ["weasel", 4, 1.4, 8],
  ],
  [
    ["weasel", 10, 0.8],
    ["fox", 10, 0.7, 5],
  ],
  [
    ["bucket", 4, 2.2],
    ["fox", 16, 0.6, 3],
  ],
  [
    ["magpie", 8, 1],
    ["fox", 14, 0.6, 2],
  ],
  [
    ["bucket", 7, 1.4],
    ["stoat", 3, 3, 3],
    ["weasel", 8, 0.6, 7],
  ],
  [
    ["mole", 4, 2.4],
    ["fox", 20, 0.5, 2],
  ],
  [
    ["hawk", 5, 1.8],
    ["bucket", 7, 1.1, 2],
    ["stoat", 2, 3, 6],
    ["weasel", 8, 0.5, 9],
  ],
  [
    ["badger", 3, 3.5],
    ["fox", 25, 0.4, 2],
    ["mole", 5, 1.5, 9],
  ],
  [
    ["magpie", 16, 0.5],
    ["bucket", 10, 0.9, 2],
  ],
  [
    ["badger", 5, 2.6],
    ["skunk", 3, 3, 2],
    ["weasel", 19, 0.45, 4],
  ],
  [
    ["mole", 9, 1.2],
    ["hawk", 6, 1.6, 3],
    ["raccoon", 2, 5, 4],
  ],
  [
    ["wolf", 3, 3.2],
    ["bucket", 14, 0.7, 2],
    ["fox", 30, 0.3, 8],
  ],
  [
    ["badger", 7, 2],
    ["hedgehog", 5, 2, 2],
    ["hawk", 10, 1, 3],
    ["magpie", 13, 0.4, 10],
  ],
  [
    ["sow", 2, 6],
    ["wolf", 3, 3.4, 2],
    ["mole", 10, 0.9, 3],
  ],
  [
    ["weasel", 40, 0.28],
    ["bucket", 14, 0.7, 3],
    ["stoat", 3, 3, 4],
    ["raccoon", 2, 5, 6],
  ],
  [
    ["wolf", 8, 1.6],
    ["skunk", 4, 3, 1],
    ["badger", 5, 2.4, 2],
    ["hawk", 12, 0.8, 6],
    ["ratking", 1, 1, 7],
  ],
  [
    ["mole", 20, 0.5],
    ["rook", 6, 1.4, 2],
    ["magpie", 14, 0.5, 4],
    ["wolf", 6, 2.2, 8],
  ],
  [
    ["reynard", 1, 1],
    ["fox", 20, 0.6, 3],
    ["stoat", 4, 3, 5],
    ["bucket", 15, 0.7, 6],
  ],
  [
    ["wolf", 10, 1.4],
    ["hedgehog", 6, 1.8, 2],
    ["weasel", 32, 0.3, 4],
    ["raccoon", 3, 3, 5],
  ],
  [
    ["sow", 2, 7],
    ["badger", 9, 1.7, 2],
    ["hawk", 16, 0.7, 4],
    ["ratking", 1, 1, 8],
  ],
  [
    ["mole", 26, 0.45],
    ["stoat", 8, 1.4, 3],
    ["bucket", 21, 0.55, 4],
  ],
  [
    ["wolf", 16, 0.9],
    ["skunk", 6, 2, 2],
    ["rook", 7, 1.2, 2],
    ["magpie", 24, 0.35, 3],
    ["badger", 7, 1.6, 10],
  ],
  [
    ["reynard", 2, 9],
    ["wolf", 12, 1.2, 4],
    ["hawk", 18, 0.6, 8],
  ],
  [
    ["badger", 9, 1.9],
    ["sow", 4, 4, 1],
    ["hedgehog", 7, 2, 3],
    ["ratking", 2, 8, 6],
    ["mole", 20, 0.65, 5],
  ],
  [
    ["wolf", 19, 0.9],
    ["stoat", 9, 1.5, 2],
    ["raccoon", 4, 3, 5],
    ["bucket", 30, 0.4, 4],
  ],
  [
    ["hawk", 34, 0.4],
    ["skunk", 6, 2, 1],
    ["rook", 9, 1, 2],
    ["magpie", 26, 0.32, 3],
    ["wolf", 12, 1.1, 10],
  ],
  [
    ["reynard", 3, 7],
    ["sow", 4, 5, 2],
    ["badger", 12, 1.3, 3],
    ["mole", 24, 0.5, 8],
    ["wolf", 16, 0.9, 14],
  ],
  [
    ["bruin", 1, 1],
    ["reynard", 2, 12, 6],
    ["wolf", 22, 0.9, 4],
    ["hawk", 20, 0.7, 10],
    ["badger", 20, 0.9, 16],
  ],
];

/** The rounds after the last one written down: more of the worst, the awkward ones in turn, and a boss every other time. */
function beyond(round: number): Group[] {
  const past = round - ROUNDS;
  const groups: Group[] = [
    ["wolf", 16 + past * 3, 0.7],
    ["badger", 10 + past * 2, 0.9, 3],
    ["hawk", 16 + past * 2, 0.5, 6],
    ["mole", 14 + past * 2, 0.5, 9],
  ];
  if (past % 5 === 3) groups.push(["sow", 2 + Math.floor(past / 3), 3, 1]);
  else if (past % 5 === 1) groups.push(["stoat", 18 + past * 3, 0.6, 1]);
  else if (past % 5 === 2) groups.push(["skunk", 11 + past * 2, 1, 1]);
  else if (past % 5 === 4) groups.push(["raccoon", 4 + past, 1.5, 3]);
  else groups.push(["ratking", 1 + Math.floor(past / 5), 6, 6]);
  if (past % 3 === 1) groups.push(["hedgehog", 8 + past, 1.2, 2]);
  else if (past % 3 === 2) groups.push(["rook", 8 + past, 0.8, 2]);
  if (past % 2 === 0) groups.push(["reynard", 1 + Math.floor(past / 4), 6, 4]);
  if (past % 5 === 0) groups.push(["bruin", Math.floor(past / 5), 14, 2]);
  return groups;
}

/** What comes in a round of a yard. */
function groupsIn(map: number, round: number): readonly Group[] {
  const groups = withNewcomers(map, round, planFor(map, round, round <= ROUNDS ? SCRIPT[round - 1] : beyond(round)));
  const piece = setPieceOf(map, round);
  if (piece === "moon") return wolfPack(groups, waysIn(map));
  // Later on there is not always anybody quick enough to catch a cart, so some foxes come for it.
  return piece === "cart" && round > ROUNDS ? [...groups, ["fox", 20, 0.4, 2, waysOpen(map, round, waysIn(map)).indexOf(cartLane(map, round))]] : groups;
}

/** Raiders' health is multiplied by this. */
export function toughness(round: number): number {
  return round <= 10 ? 1 : round <= ROUNDS ? 1 + (round - 10) * 0.075 : 2.5 * 1.12 ** (round - ROUNDS);
}

/** Corn for holding a round. */
export const roundPay = (round: number): number => 40 + round * 4;

/** And for each vegetable bed with nothing eaten, in a yard that has them (see beds.ts). */
export const bedPay = (round: number): number => 8 + Math.round(round * 1.2);

/** The kinds of raider in a round of a yard, in the order they turn up. */
export function kindsIn(map: number, round: number): RaiderId[] {
  return [...groupsIn(map, round)]
    .sort((a, b) => (a[3] ?? 0) - (b[3] ?? 0))
    .map((group) => group[0])
    .filter((kind, i, all) => all.indexOf(kind) === i);
}

/** A kind of raider, and how many of it. */
export type Heads = readonly [kind: RaiderId, count: number];

/** The bosses to the front, and everybody else as they were. */
export const bossesFirst = (heads: readonly Heads[]): Heads[] => [...heads].sort(([a], [b]) => Number(!!RAIDERS[b].boss) - Number(!!RAIDERS[a].boss));

/** Who comes in a round of a yard and how many of each: any boss, and then the others in the order they turn up. A sow is one, and says nothing of her piglets. */
export function headsIn(map: number, round: number): Heads[] {
  const groups = groupsIn(map, round);
  return bossesFirst(kindsIn(map, round).map((kind) => [kind, groups.reduce((n, group) => n + (group[0] === kind ? group[1] : 0), 0)]));
}

/**
 * Every raider in a round of a yard, with the tick each one comes out of the hedge. They take its paths in turn,
 * unless they were given one. Which path is first changes every two rounds, or a boss who comes alone (rounds 20 and 30)
 * would always come the same way. A corn cart is let get a little way ahead of them, and so is a lost chick.
 */
export function queueFor(map: number, round: number, tick: number): Coming[] {
  const { loft, air } = YARDS[map];
  const ways = waysOpen(map, round, waysIn(map));
  // Whoever can climb or fly goes along the beams, if there are any, and everybody else along the floor.
  const wayOf = (kind: RaiderId, i: number): number => (loft === undefined ? ways[(i + (round >> 1)) % ways.length] : RAIDERS[kind].climbs || RAIDERS[kind].flies ? loft : 0);
  const queue: Coming[] = [];
  // In the open, whatever flies goes straight over everything.
  const overhead = (kind: RaiderId) => (RAIDERS[kind].flies ? air : undefined);
  const piece = setPieceOf(map, round);
  const start = 0.6 + (piece === "cart" || piece === "chick" ? HEAD_START : 0);
  for (const [kind, count, gap, after = 0, lane] of groupsIn(map, round))
    for (let i = 0; i < count; i++) queue.push({ kind, at: tick + Math.round((start + after + i * gap) * HZ), round, lane: overhead(kind) ?? (lane === undefined ? wayOf(kind, i) : ways[lane % ways.length]) });
  return queue.sort((a, b) => a.at - b.at);
}
