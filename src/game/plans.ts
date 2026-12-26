import type { RaiderId } from "./types";
import { RAIDERS } from "./raiders";
import { boutIn, isShowGround } from "./rush";
import { isField } from "./yards";

// What each yard does with the rounds. Long Meadow plays the script in rounds.ts as it is written. The others have
// their first sixteen or so written out here, so that new raiders are met one at a time, and after that play the
// script too, with some of the cast swapped for the sort of raider the yard is known for.

/** How many of a kind, the seconds between them, the seconds before the first, and the path they keep to, if they keep to one. */
export type Group = [kind: RaiderId, count: number, gap: number, after?: number, lane?: number];

interface Plan {
  /** Rounds written out in full. */
  own: Readonly<Record<number, Group[]>>;
  /** Kinds in the script who stay away, who comes instead, and how many of them for each one. */
  swap: Partial<Record<RaiderId, [kind: RaiderId, each: number]>>;
  /** How many come of everybody but the bosses, for each one in the script. */
  share: number;
  /** The same for Reynard, and never fewer than one of him or of Bruin. All of them, if it does not say. */
  bosses?: number;
  /** Who comes last here, in place of Bruin: a boss of the yard's own. */
  boss?: RaiderId;
  /** Kinds who come in packs, and how many to a pack. */
  packs?: Partial<Record<RaiderId, number>>;
  /** Sends the quick ones down one path and the slow ones down the other. */
  split?: boolean;
  /** How much more they can take than elsewhere, once it has got going. No more, if it does not say. */
  hardy?: number;
}

/** Seconds between one of a pack and the next. */
const CLOSE = 0.35;
/** So many packs of a kind, `wait` seconds apart. */
const packs = (kind: RaiderId, size: number, times: number, wait: number, after: number = 0): Group[] =>
  Array.from({ length: times }, (_, i): Group => [kind, size, CLOSE, after + i * wait]);

/** Mill Pond: whatever flies. Little of it is tough, so a yard with a Dot or two in it can cope. */
const MILL_POND: Plan = {
  own: {
    3: [["magpie", 5, 1.6], ["fox", 8, 0.9, 3]],
    4: [["fox", 12, 0.7], ["magpie", 7, 1.1, 4]],
    5: [["weasel", 6, 1.3], ["fox", 12, 0.7, 4]],
    6: [["bucket", 4, 2], ["magpie", 9, 0.8, 4]],
    7: [["hawk", 3, 2.6], ["fox", 18, 0.55, 3]],
    8: [["rook", 3, 2.4], ["magpie", 14, 0.6, 2], ["bucket", 5, 1.5, 3]],
    9: [["mole", 3, 2.6], ["hawk", 5, 1.7, 3], ["fox", 16, 0.5, 6]],
    10: [["badger", 3, 3.5], ["magpie", 24, 0.4, 4]],
    11: [["hawk", 9, 1.2], ["bucket", 9, 1.1, 3]],
    12: [["stoat", 3, 3], ["magpie", 20, 0.45, 3], ["fox", 18, 0.4, 8]],
    13: [["hawk", 12, 1], ["mole", 6, 1.5, 2]],
    14: [["wolf", 2, 4], ["magpie", 30, 0.35, 4], ["bucket", 10, 0.9, 6]],
    15: [["hedgehog", 4, 2.4], ["hawk", 15, 0.8, 1], ["badger", 3, 3, 4]],
    16: [["skunk", 3, 3], ["magpie", 38, 0.3, 5], ["weasel", 16, 0.5, 9]],
    17: [["magpie", 32, 0.35], ["bucket", 14, 0.7, 3], ["stoat", 5, 1.8, 4]],
    18: [["sow", 1, 1], ["hawk", 18, 0.7, 3], ["wolf", 4, 2.6, 6]],
    19: [["hawk", 14, 0.8], ["raccoon", 2, 5, 3], ["magpie", 22, 0.35, 5]],
    // Birds throw at whoever is in front, so the flyers go on ahead of a boss here, and leave him to be dealt with.
    20: [["magpie", 40, 0.3], ["bucket", 8, 1, 2], ["reynard", 1, 1, 13], ["stoat", 3, 4, 16]],
    23: [["bucket", 18, 0.6], ["magpie", 26, 0.35, 3], ["ratking", 1, 1, 7]],
    25: [["hawk", 20, 0.5], ["magpie", 36, 0.3, 4], ["reynard", 2, 3, 17], ["badger", 5, 3, 19]],
    // The whole flock of them, and not much on foot.
    28: [["magpie", 30, 0.3], ["hawk", 22, 0.5, 4], ["wolf", 6, 1.8, 8], ["rook", 7, 1, 10], ["magpie", 20, 0.35, 14]],
    30: [["hawk", 30, 0.45], ["magpie", 40, 0.3, 4], ["bruin", 1, 12, 6], ["badger", 10, 2, 18]],
  },
  swap: { wolf: ["hawk", 2], weasel: ["magpie", 0.9], mole: ["mole", 0.6], badger: ["badger", 0.8], ratking: ["ratking", 0.5], hedgehog: ["hedgehog", 0.6] },
  share: 1,
  bosses: 0.7,
  boss: "heron",
};

/** Short Cut: small, quick and out of sight. */
const SHORT_CUT: Plan = {
  own: {
    2: [["weasel", 5, 1.6], ["fox", 6, 1, 4]],
    3: [["fox", 8, 0.8], ["weasel", 7, 1.1, 5]],
    4: [["weasel", 12, 0.8], ["fox", 8, 0.7, 5]],
    5: [["bucket", 4, 2.2], ["weasel", 10, 0.8, 4]],
    6: [["mole", 3, 2.6], ["fox", 14, 0.6, 3]],
    7: [["stoat", 3, 2.6], ["weasel", 12, 0.6, 3]],
    8: [["hedgehog", 3, 2.6], ["mole", 5, 1.7, 2], ["weasel", 12, 0.6, 4]],
    9: [["hawk", 4, 2], ["mole", 5, 1.6, 2], ["fox", 14, 0.5, 6]],
    10: [["badger", 3, 3], ["weasel", 24, 0.4, 3]],
    11: [["mole", 10, 1], ["stoat", 5, 1.8, 3]],
    12: [["skunk", 3, 3], ["weasel", 26, 0.4, 3]],
    13: [["weasel", 20, 0.5], ["mole", 10, 1, 2], ["bucket", 5, 1.4, 4]],
    14: [["wolf", 3, 3.2], ["weasel", 30, 0.35, 4]],
    15: [["rook", 4, 1.8], ["mole", 13, 0.8, 1], ["wolf", 3, 3, 4]],
    16: [["sow", 2, 6], ["mole", 12, 0.8, 2], ["weasel", 14, 0.5, 8]],
    19: [["mole", 18, 0.6], ["raccoon", 2, 5, 4], ["weasel", 24, 0.35, 5]],
    // One long rush, and then the ground moves.
    23: [["weasel", 70, 0.2], ["stoat", 10, 1, 4], ["mole", 24, 0.45, 9]],
  },
  swap: { fox: ["weasel", 0.8], badger: ["mole", 1.6], hawk: ["hawk", 0.6], magpie: ["weasel", 0.8] },
  share: 1,
  boss: "moth",
};

/** Two Gaps: the quick ones come one way while the slow ones go the other, and they change over every two rounds. */
const TWO_GAPS: Plan = {
  own: {
    2: [["fox", 8, 1, 0, 0], ["fox", 6, 1, 7, 1]],
    3: [["weasel", 5, 1.3, 0, 1], ["fox", 9, 0.9, 5, 0]],
    4: [["fox", 14, 0.7, 0, 0], ["weasel", 6, 1, 8, 1]],
    5: [["bucket", 5, 2, 0, 0], ["fox", 14, 0.6, 5, 1]],
    6: [["magpie", 8, 1, 0, 1], ["bucket", 5, 1.6, 2, 0]],
    7: [["stoat", 3, 2.6, 0, 0], ["bucket", 7, 1.4, 1, 1], ["weasel", 8, 0.6, 8, 0]],
    8: [["mole", 4, 2.2, 0, 1], ["fox", 20, 0.5, 5, 0]],
    9: [["hawk", 5, 1.6, 0, 1], ["bucket", 8, 1.1, 1, 0], ["weasel", 9, 0.5, 9, 1]],
    10: [["badger", 3, 3, 0, 0], ["fox", 24, 0.4, 5, 1], ["mole", 4, 1.6, 9, 0]],
    11: [["magpie", 16, 0.5, 0, 0], ["bucket", 10, 0.9, 3, 1]],
    12: [["skunk", 3, 3, 0, 0], ["weasel", 20, 0.45, 3, 1], ["badger", 4, 2.6, 3, 0]],
    // Nearly everybody goes the same way, after the cart, and what comes the other way cannot be seen.
    13: [["bucket", 9, 1, 0, 1], ["weasel", 10, 0.7, 4, 1], ["mole", 5, 1.6, 6, 0], ["hawk", 7, 1, 8, 1]],
    14: [["wolf", 3, 3, 0, 0], ["fox", 24, 0.35, 2, 0], ["bucket", 12, 0.8, 5, 1]],
  },
  swap: { hedgehog: ["hedgehog", 0.6] },
  share: 0.95,
  bosses: 0.5,
  split: true,
  boss: "lynx",
};

/** Old Orchard: thieves, and what keeps close to the trees. */
const OLD_ORCHARD: Plan = {
  own: {
    3: [["fox", 10, 0.9], ["weasel", 4, 1.4, 6]],
    4: [["stoat", 3, 3], ["fox", 12, 0.7, 3]],
    5: [["bucket", 4, 2.2], ["weasel", 9, 0.8, 4]],
    6: [["magpie", 7, 1], ["fox", 14, 0.6, 3]],
    7: [["skunk", 2, 5], ["fox", 18, 0.5, 2]],
    8: [["stoat", 7, 1.5], ["bucket", 6, 1.3, 3]],
    9: [["mole", 4, 2.2], ["weasel", 14, 0.5, 4]],
    10: [["raccoon", 1, 1], ["fox", 22, 0.4, 2], ["stoat", 4, 1.8, 7]],
    11: [["hawk", 5, 1.7], ["bucket", 9, 1, 3]],
    12: [["rook", 4, 2], ["stoat", 9, 1.1, 1], ["raccoon", 2, 5, 3], ["skunk", 2, 4, 4]],
    13: [["badger", 4, 2.8], ["magpie", 14, 0.5, 4]],
    14: [["skunk", 6, 2], ["weasel", 24, 0.4, 4], ["mole", 5, 1.5, 6]],
    15: [["wolf", 3, 3.2], ["raccoon", 3, 3.5, 2], ["stoat", 10, 0.9, 4]],
    16: [["sow", 1, 1], ["skunk", 5, 2, 2], ["hawk", 8, 1, 6]],
    17: [["hedgehog", 5, 2], ["weasel", 32, 0.35, 1], ["bucket", 13, 0.7, 3], ["stoat", 4, 2.4, 4], ["raccoon", 3, 3.5, 6]],
    // Never mind the henhouse. Mind the hedge.
    23: [["stoat", 28, 0.5], ["raccoon", 5, 2.5, 2], ["skunk", 6, 2, 3], ["bucket", 14, 0.7, 6]],
  },
  swap: { badger: ["skunk", 1.3], mole: ["stoat", 0.8], hawk: ["hawk", 0.7], wolf: ["wolf", 0.8], raccoon: ["raccoon", 1.3], rook: ["rook", 1.3] },
  share: 1,
  bosses: 0.8,
  boss: "boar",
};

/** The Ford: what does not mind getting its feet wet. Not many of them, in no hurry, and hard to turn round. */
const THE_FORD: Plan = {
  own: {
    3: [["bucket", 3, 2.6], ["fox", 9, 0.9, 5]],
    4: [["bucket", 6, 1.6], ["fox", 8, 0.8, 3]],
    5: [["weasel", 6, 1.2], ["bucket", 6, 1.5, 3]],
    6: [["badger", 1, 1], ["fox", 14, 0.6, 3]],
    7: [["hedgehog", 2, 5], ["badger", 1, 1, 3], ["fox", 12, 0.8, 2]],
    8: [["magpie", 8, 1], ["bucket", 7, 1.2, 2]],
    9: [["badger", 4, 2.8], ["weasel", 9, 0.7, 6]],
    10: [["sow", 1, 1], ["fox", 18, 0.5, 4], ["bucket", 5, 1.3, 6]],
    11: [["mole", 4, 2], ["badger", 5, 2.4, 2]],
    12: [["bucket", 16, 0.7], ["weasel", 12, 0.6, 7]],
    13: [["stoat", 4, 2], ["badger", 6, 2, 2]],
    14: [["hawk", 5, 1.6], ["sow", 2, 6, 1], ["fox", 16, 0.5, 6]],
    15: [["skunk", 3, 3], ["badger", 8, 1.7, 2]],
    16: [["wolf", 3, 3], ["bucket", 18, 0.6, 3], ["sow", 1, 1, 6]],
    // The herd comes over.
    26: [["sow", 7, 3], ["badger", 12, 1.4, 2], ["bucket", 24, 0.5, 6]],
    30: [["bucket", 24, 0.5], ["bruin", 1, 1, 6], ["hawk", 10, 0.8, 8], ["badger", 12, 1.6, 18]],
  },
  swap: { fox: ["bucket", 0.4], wolf: ["badger", 0.75], mole: ["badger", 0.25], hawk: ["hawk", 0.6], magpie: ["magpie", 0.6], rook: ["rook", 0.6] },
  share: 1.05,
  bosses: 0.4,
  boss: "beaver",
};

/** Winter Yard: hungry, and hunting together. The ground is too hard for moles, and the hedgehogs are asleep. */
const WINTER_YARD: Plan = {
  own: {
    2: packs("fox", 5, 3, 7),
    3: [["weasel", 4, 1.4], ...packs("fox", 6, 2, 7, 5)],
    4: [...packs("fox", 7, 3, 6), ["weasel", 5, 1, 4]],
    5: [["bucket", 4, 2.2], ...packs("fox", 8, 2, 7, 4)],
    6: [["magpie", 7, 1.1], ...packs("fox", 8, 2, 7, 3)],
    7: [["stoat", 3, 2.6], ...packs("fox", 9, 2, 7, 3)],
    8: [["wolf", 1, 1], ...packs("fox", 9, 2, 7, 3)],
    9: [["rook", 3, 2.2], ["wolf", 2, 6], ["bucket", 5, 1.5, 3]],
    10: [["badger", 2, 4], ...packs("fox", 10, 3, 6, 3)],
    12: [["hawk", 5, 1.6], ...packs("fox", 12, 2, 7, 3)],
    13: [["mole", 3, 2.4], ...packs("wolf", 3, 2, 10, 4)],
    14: [["skunk", 3, 3], ...packs("fox", 14, 3, 6, 2)],
    15: [...packs("wolf", 3, 3, 8), ["bucket", 9, 1, 3]],
    16: [["sow", 1, 1], ...packs("wolf", 3, 2, 8, 4), ["magpie", 14, 0.5, 6]],
    // One pack after another, each bigger than the last.
    24: [...packs("wolf", 4, 1, 1), ...packs("wolf", 6, 1, 1, 9), ...packs("wolf", 9, 1, 1, 19), ...packs("fox", 16, 3, 9, 4)],
    // The rest come after him in packs, on whatever he has frozen.
    30: [["bruin", 1, 1], ["reynard", 2, 12, 6], ...packs("wolf", 5, 6, 8, 4), ["hawk", 13, 0.7, 10], ...packs("fox", 12, 4, 12, 20)],
  },
  swap: { mole: ["fox", 1.5], badger: ["wolf", 0.55], weasel: ["fox", 0.7], bucket: ["bucket", 0.7], hawk: ["hawk", 0.7], hedgehog: ["wolf", 0.4] },
  share: 0.9,
  bosses: 0.8,
  boss: "whitewolf",
  packs: { wolf: 4, fox: 9 },
};

/** The Barn: whoever can climb comes along the beams, while the heavy ones keep the flock busy below. The floor is boards, so no moles. */
const THE_BARN: Plan = {
  own: {
    2: [["weasel", 3, 2.4], ["fox", 9, 1, 3]],
    3: [["weasel", 5, 1.6], ["fox", 9, 0.9, 3]],
    4: [["bucket", 4, 2.2], ["fox", 10, 0.7, 4]],
    5: [["stoat", 4, 2.25], ["fox", 15, 0.56, 3]],
    6: [["weasel", 11, 0.82], ["bucket", 6, 1.33, 2]],
    7: [["badger", 2, 5], ["fox", 18, 0.47, 2]],
    8: [["raccoon", 1, 1], ["stoat", 5, 1.6, 5], ["bucket", 8, 0.98, 2]],
    9: [["hawk", 5, 1.6], ["badger", 4, 2.25, 2], ["weasel", 10, 0.64, 7]],
    10: [["raccoon", 4, 3], ["fox", 28, 0.35, 3]],
    11: [["stoat", 9, 1.09], ["badger", 5, 1.92, 2]],
    12: [["ratking", 1, 1], ["stoat", 8, 1.05, 2], ["bucket", 12, 0.75, 4]],
    13: [["wolf", 4, 2.4], ["raccoon", 5, 2.24, 3]],
    14: [["sow", 1, 1], ["badger", 6, 1.83, 3], ["weasel", 18, 0.47, 5]],
    15: [["ratking", 2, 8], ["raccoon", 4, 2.25, 3], ["fox", 32, 0.33, 5]],
    16: [["skunk", 4, 2.25], ["wolf", 5, 2.08, 2], ["stoat", 10, 0.96, 5]],
    // The floor is quiet. Look up.
    23: [["stoat", 18, 0.7], ["raccoon", 10, 1.44, 3], ["ratking", 2, 6, 6], ["weasel", 30, 0.32, 12]],
  },
  swap: { mole: ["raccoon", 0.2], magpie: ["weasel", 0.5], hawk: ["hawk", 0.5], stoat: ["stoat", 1.2], raccoon: ["raccoon", 1.8], ratking: ["ratking", 1.5] },
  share: 1.3,
  bosses: 0.8,
  boss: "queenie",
};

/** So many times over, `wait` seconds apart: a string of little ones, and then something big behind them. */
const parade = (little: RaiderId, some: number, big: RaiderId, few: number, times: number, wait: number, after: number = 0): Group[] =>
  Array.from({ length: times }, (_, i): Group[] => [[little, some, CLOSE, after + i * wait], [big, few, 1.1, after + i * wait + some * CLOSE + 1.4]]).flat();

/** Crossroads: big ones and little ones by turns, or there would be nothing to swing the gate for. */
const CROSSROADS: Plan = {
  own: {
    3: [["weasel", 4, 1.4], ["fox", 10, 0.8, 5]],
    4: [["fox", 8, 0.6], ["weasel", 7, 0.9, 5], ["fox", 6, 0.6, 12]],
    5: parade("fox", 7, "bucket", 2, 2, 9),
    6: [["magpie", 7, 1], ["fox", 14, 0.5, 5]],
    7: parade("fox", 8, "badger", 1, 2, 10),
    8: [["weasel", 8, 0.7], ["fox", 16, 0.5, 4], ["bucket", 4, 1.4, 9]],
    9: [["mole", 4, 2], ["weasel", 12, 0.5, 5]],
    10: [["rook", 3, 2.4], ...parade("fox", 9, "badger", 1, 4, 7)],
    11: [["stoat", 4, 2], ...parade("magpie", 8, "bucket", 4, 2, 8, 3)],
    12: [["hawk", 5, 1.6], ...parade("weasel", 9, "badger", 2, 2, 9, 2)],
    13: [["sow", 1, 1, 4], ["fox", 20, 0.35], ["bucket", 8, 0.9, 9]],
    14: parade("fox", 11, "wolf", 2, 3, 8),
    15: [["skunk", 3, 3, 2], ...parade("weasel", 9, "badger", 2, 3, 8)],
    16: [...parade("fox", 12, "badger", 2, 3, 8), ["hawk", 6, 1.2, 8]],
    17: [["raccoon", 2, 6, 3], ...parade("weasel", 13, "bucket", 5, 3, 8)],
    18: [["ratking", 1, 1, 9], ...parade("fox", 14, "wolf", 2, 4, 7)],
    // Everybody there is, one lot after another.
    24: [
      ...parade("weasel", 15, "wolf", 4, 2, 24),
      ...parade("magpie", 15, "badger", 4, 2, 24, 8),
      ...parade("fox", 18, "sow", 1, 2, 24, 16),
    ],
    28: [...parade("magpie", 18, "wolf", 5, 3, 10), ["hawk", 20, 0.6, 5]],
    30: [["fox", 16, 0.4], ["billhook", 1, 1, 4], ...parade("weasel", 14, "wolf", 5, 3, 11, 12), ["hawk", 14, 0.9, 16], ["badger", 12, 1.2, 28]],
  },
  swap: { mole: ["fox", 1], badger: ["badger", 0.8], hawk: ["hawk", 0.8] },
  share: 1,
  bosses: 0.7,
  boss: "billhook",
};

/** Kitchen Garden: slow, hungry ones, who would all stop for a carrot, and moles and rooks, who go straight by. */
const KITCHEN_GARDEN: Plan = {
  own: {
    3: [["weasel", 4, 1.4], ["fox", 8, 1, 4]],
    4: [["fox", 10, 0.8], ["weasel", 5, 1.2, 6]],
    5: [["mole", 3, 2.4], ["fox", 11, 0.8, 3]],
    6: [["bucket", 4, 2], ["mole", 4, 2, 3], ["fox", 6, 0.8, 7]],
    7: [["hedgehog", 3, 3], ["fox", 12, 0.7, 2]],
    8: [["badger", 3, 4], ["mole", 2, 2, 2], ["weasel", 8, 0.7, 5]],
    9: [["rook", 3, 2.4], ["hedgehog", 4, 2.2, 2], ["fox", 11, 0.6, 7]],
    10: [["sow", 1, 1], ["bucket", 7, 1.2, 3], ["fox", 12, 0.5, 8]],
    11: [["badger", 5, 2.4], ["weasel", 8, 0.8, 5]],
    12: [["magpie", 10, 0.7], ["hedgehog", 7, 1.5, 3], ["bucket", 5, 1.2, 6]],
    13: [["badger", 6, 2, 3], ["mole", 7, 1.3], ["hawk", 3, 1.8, 6]],
    14: [["sow", 3, 4.5], ["weasel", 10, 0.7, 3], ["hedgehog", 5, 1.8, 6]],
    15: [["stoat", 4, 2], ["badger", 8, 1.6, 2], ["fox", 14, 0.5, 6]],
    16: [["wolf", 5, 2.4], ["mole", 8, 1.1, 2], ["bucket", 10, 0.9, 5]],
    // The pigs have found the gate open.
    24: [["sow", 8, 2.6], ["hedgehog", 12, 1.2, 2], ["badger", 10, 1.6, 6], ["mole", 8, 1.2, 4]],
  },
  swap: { wolf: ["wolf", 0.85], magpie: ["rook", 0.25], hawk: ["hawk", 0.5], hedgehog: ["hedgehog", 1.5], skunk: ["badger", 0.8], fox: ["fox", 0.4], weasel: ["weasel", 0.35], mole: ["mole", 0.4], bucket: ["bucket", 0.6] },
  share: 0.95,
  bosses: 0.8,
  boss: "burdock",
};

/** Windmill Hill: a bit of everybody, with somebody on the wing in nearly every round, for the wind to do something for. */
const WINDMILL_HILL: Plan = {
  own: {
    2: [["fox", 14, 0.9], ["magpie", 2, 2, 6]],
    3: [["magpie", 5, 1.4], ["fox", 12, 0.7, 3]],
    4: [["weasel", 8, 1], ["fox", 14, 0.6, 4]],
    5: [["bucket", 5, 1.9], ["magpie", 9, 0.8, 4]],
    6: [["weasel", 12, 0.65], ["fox", 18, 0.45, 4]],
    7: [["hawk", 4, 2.2], ["bucket", 7, 1.2, 3]],
    8: [["stoat", 5, 1.8], ["magpie", 18, 0.5, 4]],
    9: [["badger", 4, 2.5], ["weasel", 18, 0.45, 3]],
    10: [["rook", 5, 1.7], ["bucket", 11, 0.8, 2], ["fox", 22, 0.35, 7]],
    11: [["mole", 6, 1.5], ["hawk", 9, 1.1, 3]],
    12: [["weasel", 16, 0.5], ["badger", 6, 2, 2], ["magpie", 18, 0.45, 5]],
    13: [["skunk", 4, 2.4], ["weasel", 28, 0.35, 4], ["rook", 5, 1.4, 6]],
    14: [["wolf", 5, 2.4], ["hawk", 12, 0.9, 3]],
    15: [["hedgehog", 5, 2], ["bucket", 17, 0.6, 2], ["magpie", 24, 0.35, 5]],
    16: [["raccoon", 3, 3.5], ["badger", 9, 1.6, 2], ["hawk", 12, 0.8, 5]],
    // Everything there is with wings.
    24: [["magpie", 40, 0.26], ["rook", 11, 0.9, 3], ["hawk", 30, 0.42, 5], ["wolf", 10, 1.4, 8]],
    30: [["hawk", 20, 0.55], ["gale", 1, 1, 6], ["magpie", 34, 0.28, 8], ["wolf", 20, 0.8, 14], ["badger", 14, 1.1, 22]],
  },
  swap: { mole: ["mole", 0.5], fox: ["weasel", 0.8], stoat: ["hawk", 0.7] },
  share: 1.25,
  boss: "gale",
};

/** The open field, which is over in twenty rounds. A long way round is no use against what flies, so there is some of that all along, and never much. */
const OPEN_FIELD: Plan = {
  own: {
    1: [["fox", 10, 1.2]],
    2: [["fox", 16, 0.8]],
    3: [["weasel", 7, 1], ["fox", 14, 0.6, 3]],
    4: [["magpie", 4, 2], ["fox", 24, 0.45, 2]],
    5: [["bucket", 10, 1], ["weasel", 16, 0.45, 3]],
    6: [["stoat", 8, 1.2], ["fox", 30, 0.3, 3]],
    7: [["magpie", 7, 1], ["bucket", 16, 0.6, 2]],
    8: [["badger", 10, 0.9], ["weasel", 24, 0.35, 3]],
    9: [["mole", 5, 1.8], ["hawk", 3, 2.4, 3], ["fox", 44, 0.2, 3]],
    10: [["wolf", 10, 0.8], ["bucket", 14, 0.6, 3]],
    11: [["hedgehog", 8, 1.2], ["badger", 11, 0.8, 2], ["magpie", 9, 0.8, 6]],
    12: [["wolf", 12, 0.7], ["stoat", 12, 0.7, 2], ["fox", 34, 0.22, 4]],
    13: [["reynard", 1, 1], ["weasel", 26, 0.4, 4], ["badger", 6, 1.8, 6]],
    14: [["raccoon", 3, 3.5], ["hawk", 7, 1.3, 3], ["bucket", 28, 0.4, 4]],
    15: [["sow", 3, 4], ["badger", 12, 1, 2], ["mole", 8, 1.2, 5]],
    16: [["wolf", 10, 1.2], ["fox", 40, 0.25, 3]],
    17: [["ratking", 1, 1, 4], ["skunk", 6, 2], ["wolf", 10, 1, 3], ["magpie", 18, 0.45, 5]],
    18: [["rook", 5, 1.6], ["wolf", 15, 0.8, 2], ["stoat", 10, 1, 5]],
    19: [["hawk", 12, 0.9], ["badger", 16, 0.8, 2], ["sow", 3, 4, 3], ["hedgehog", 8, 1.4, 5]],
    20: [["bruin", 1, 1, 2], ["hawk", 7, 1.3, 10], ["wolf", 11, 1.3, 14], ["badger", 6, 1.7, 20]],
  },
  swap: {},
  share: 1,
};

/** The Railway: whoever keeps his feet on the ground, and some who take their time about it. What flies is no concern of the train's. */
const THE_RAILWAY: Plan = {
  own: {
    3: [["weasel", 5, 1.3], ["fox", 11, 0.8, 5]],
    4: [["bucket", 6, 1.8], ["fox", 13, 0.6, 3]],
    5: [["badger", 2, 4], ["fox", 16, 0.6, 3]],
    6: [["bucket", 9, 1.1], ["weasel", 9, 0.8, 5]],
    7: [["magpie", 8, 1], ["fox", 24, 0.45, 3]],
    8: [["hedgehog", 5, 2.2], ["fox", 24, 0.45, 4]],
    9: [["badger", 5, 2.4], ["weasel", 14, 0.6, 6]],
    10: [["mole", 5, 2], ["bucket", 14, 0.9, 4], ["fox", 18, 0.4, 10]],
    11: [["sow", 2, 8, 1], ["weasel", 20, 0.5, 3], ["bucket", 8, 1.2, 8]],
    12: [["stoat", 6, 1.8], ["badger", 8, 2, 2], ["fox", 20, 0.4, 6]],
    13: [["hawk", 7, 1.4], ["hedgehog", 11, 1.4, 3]],
    14: [["badger", 10, 1.6], ["weasel", 28, 0.4, 4]],
    15: [["wolf", 6, 2.2], ["bucket", 22, 0.6, 3]],
    16: [["skunk", 5, 2.6], ["sow", 2, 6, 2], ["fox", 36, 0.35, 5]],
    17: [["raccoon", 2, 5], ["wolf", 8, 2, 2], ["hedgehog", 11, 1.3, 4]],
    19: [["ratking", 1, 1, 6], ["wolf", 11, 1.5], ["bucket", 24, 0.6, 3], ["mole", 8, 1, 8]],
    22: [["fox", 40, 0.35], ["badger", 18, 1.2, 3], ["sow", 3, 6, 5], ["hawk", 12, 0.9, 9]],
    // One crowd after another, as if they had come on the train themselves.
    23: [...packs("fox", 20, 3, 15), ...packs("weasel", 18, 3, 15, 5), ...packs("wolf", 8, 3, 15, 9)],
    30: [["badger", 12, 1.2], ["stoker", 1, 1, 5], ["wolf", 22, 1, 10], ["hedgehog", 14, 1.1, 16], ["hawk", 14, 0.8, 20], ["badger", 18, 1, 28]],
  },
  swap: { magpie: ["magpie", 0.6], hawk: ["hawk", 0.8], mole: ["mole", 0.7], stoat: ["weasel", 1.3], hedgehog: ["hedgehog", 1.6] },
  share: 1.35,
  bosses: 1.2,
  boss: "stoker",
};

/** The Island: they come by the boatload, and the birds come over on their own. */
const THE_ISLAND: Plan = {
  own: {
    2: packs("fox", 6, 2, 8),
    3: [...packs("fox", 6, 2, 8), ["weasel", 5, 0.7, 5]],
    4: [["fox", 9, 0.7], ...packs("weasel", 4, 2, 9, 5)],
    5: [...packs("bucket", 2, 2, 9), ["fox", 13, 0.7, 3]],
    6: [["magpie", 7, 1.1], ...packs("fox", 7, 2, 9, 2)],
    7: [["stoat", 4, 2.4], ...packs("bucket", 3, 2, 9, 2), ["weasel", 9, 0.7, 7]],
    8: [["magpie", 12, 0.7], ...packs("fox", 9, 3, 7, 2)],
    9: [["hawk", 7, 1.5], ...packs("bucket", 6, 2, 8, 2), ["weasel", 14, 0.5, 9]],
    10: [...packs("badger", 3, 3, 7), ...packs("fox", 10, 3, 7, 3)],
    12: [["skunk", 4, 2.4], ...packs("badger", 4, 3, 7, 2), ["magpie", 20, 0.5, 6]],
    // The first time that there are two beaches to keep.
    14: [...packs("wolf", 3, 3, 6), ...packs("bucket", 6, 4, 5, 2), ["fox", 34, 0.35, 6]],
    19: [...packs("wolf", 7, 6, 4, 1), ...packs("weasel", 13, 3, 7, 3), ["rook", 7, 1.2, 4], ["magpie", 26, 0.5, 6]],
    21: [...packs("badger", 7, 8, 3), ["hedgehog", 12, 1.4, 2], ...packs("weasel", 16, 3, 7, 4)],
    23: [["raccoon", 4, 3], ...packs("wolf", 8, 7, 3.5, 2), ...packs("bucket", 8, 5, 5, 4)],
    26: [["sow", 8, 2.6], ...packs("badger", 8, 8, 3.5, 2), ["ratking", 2, 8, 6], ["hawk", 34, 0.55, 6]],
    28: [["hawk", 44, 0.4], ...packs("wolf", 9, 9, 3, 2), ["skunk", 7, 2, 3], ["magpie", 34, 0.35, 8]],
    29: [["reynard", 3, 7], ["sow", 8, 3, 2], ...packs("badger", 8, 8, 3.5, 3), ...packs("wolf", 9, 8, 4, 6)],
    30: [...packs("wolf", 7, 4, 5, 1), ["barnacle", 1, 1, 6], ["hawk", 28, 0.6, 12], ["reynard", 2, 8, 18], ...packs("badger", 8, 6, 5, 20), ...packs("wolf", 9, 6, 4, 32)],
  },
  swap: { mole: ["magpie", 1.6], stoat: ["stoat", 0.8] },
  share: 1.25,
  boss: "barnacle",
  packs: { fox: 10, weasel: 10, bucket: 6, badger: 5, wolf: 6 },
  hardy: 0.3,
};

/** In the order of the yards. Long Meadow has none. */
const PLANS: readonly (Plan | undefined)[] = [undefined, MILL_POND, SHORT_CUT, TWO_GAPS, OLD_ORCHARD, THE_FORD, WINTER_YARD, THE_BARN, CROSSROADS, KITCHEN_GARDEN, WINDMILL_HILL, THE_RAILWAY, THE_ISLAND];

/** What a yard adds to the health of whoever comes there, as a share of it: all of that from the tenth round on. */
export const hardyIn = (map: number, round: number): number => (PLANS[map]?.hardy ?? 0) * Math.min(1, round / 10);

/** Who comes last in a yard. */
export const lastBossOf = (map: number): RaiderId => PLANS[map]?.boss ?? "bruin";

/** Nobody but a fox comes in a yard's first round or two, unless it is written down, and the numbers there are the script's. */
const SAME_UNTIL = 2;
/** Anybody faster than this is quick. That puts a fox with the quick, and a bucket fox with the slow. */
const QUICK = 48;

/** One group of the script, as it comes in this yard. It takes as long to come out as it did. */
function recast({ swap, share, bosses = 1, packs: size }: Plan, [kind, count, gap, after = 0]: Group): Group[] {
  if (RAIDERS[kind].boss) return [[kind, Math.max(1, Math.round(count * bosses)), gap, after]];
  const [as, each] = swap[kind] ?? [kind, 1];
  const n = Math.max(1, Math.round(count * each * share));
  const lasts = count * gap;
  const pack = size?.[as];
  if (!pack || n <= pack) return [[as, n, lasts / n, after]];
  const times = Math.round(n / pack);
  return Array.from({ length: times }, (_, i): Group => [as, Math.floor(n / times) + (i < n % times ? 1 : 0), CLOSE, after + (i * lasts) / times]);
}

/** Gives the quick and the slow a path each. More than one of a boss, or a round all of one sort, still takes turns. */
function parted(groups: Group[], round: number): Group[] {
  const slowWay = (round >> 1) % 2;
  const isQuick = ([kind]: Group) => RAIDERS[kind].speed > QUICK;
  if (groups.every(isQuick) || !groups.some(isQuick)) return groups.map((group, i) => [group[0], group[1], group[2], group[3] ?? 0, groups.length > 1 ? (i + slowWay) % 2 : undefined]);
  return groups.map((group) => {
    const [kind, count, gap, after = 0] = group;
    return [kind, count, gap, after, RAIDERS[kind].boss && count > 1 ? undefined : isQuick(group) ? 1 - slowWay : slowWay];
  });
}

/** Puts a yard's own boss wherever Bruin would have been. */
const crowned = (groups: readonly Group[], boss?: RaiderId): readonly Group[] =>
  boss ? groups.map((group): Group => (group[0] === "bruin" ? [boss, group[1], group[2], group[3], group[4]] : group)) : groups;

/** Those who come two at a time, one down each path. One of them in a plan is the pair. */
const PAIRS: readonly RaiderId[] = ["lynx"];
const paired = (groups: readonly Group[]): readonly Group[] =>
  groups.flatMap(([kind, count, gap, after = 0, lane]): Group[] =>
    PAIRS.includes(kind) ? Array.from({ length: count * 2 }, (_, i): Group => [kind, 1, 1, after + (i >> 1) * gap, i % 2]) : [[kind, count, gap, after, lane]],
  );

/** What comes in a round of a yard, given what the script has for that round. */
export function planFor(map: number, round: number, script: readonly Group[]): readonly Group[] {
  if (isShowGround(map)) return boutIn(round);
  const plan = isField(map) ? OPEN_FIELD : PLANS[map];
  if (!plan) return script;
  if (plan.own[round]) return paired(crowned(plan.own[round], plan.boss));
  if (round <= SAME_UNTIL) return script;
  const groups = crowned(script, plan.boss).flatMap((group) => recast(plan, group));
  return paired(plan.split ? parted(groups, round) : groups);
}

/** What some are worth on top of their own health: a bucket, five piglets, and spines. */
const EXTRA: Partial<Record<RaiderId, number>> = { bucket: 8, sow: 25, hedgehog: 10, goat: 6 };

/** A full moon: about as much trouble as the round would have been, but nearly all of it wolves, in packs, with foxes tagging along. */
export function wolfPack(groups: readonly Group[], lanes: number): Group[] {
  const trouble = groups.reduce((sum, [kind, count]) => sum + (RAIDERS[kind].hp + (EXTRA[kind] ?? 0)) * count, 0);
  const wolves = Math.max(4, Math.round((trouble * 0.85) / RAIDERS.wolf.hp));
  const times = Math.ceil(wolves / 5);
  const out: Group[] = [];
  for (let i = 0; i < times; i++) out.push(["wolf", Math.floor(wolves / times) + (i < wolves % times ? 1 : 0), CLOSE, i * 6, lanes > 1 ? i % lanes : undefined]);
  out.push(["fox", Math.round((trouble * 0.15) / RAIDERS.fox.hp), 0.5, 3]);
  return out;
}
