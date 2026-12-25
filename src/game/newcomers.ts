import type { RaiderId } from "./types";
import { hasBurrows } from "./burrows";
import type { Group } from "./plans";
import { ROUNDS, YARDS, isField } from "./yards";

// Where the ferret, the goat and the cuckoo come. They came to the farm after the rounds of each yard were settled, so they
// take the place of some of those who were there already, and never come on top of them: so many of one kind stay at home,
// and so many of another turn up instead, over the same stretch of the round. Each keeps to the yards that suit it, and
// is met in a round of its own with nothing else new about it. No more than three cuckoos come at once, as every egg they
// leave is something for the player to see to.

/** Who stays away in a round, and how many of them, and who comes instead. */
type Change = readonly [round: number, stays: RaiderId, few: number, comes: RaiderId, many: number];

/** By the yard's name. */
const CHANGES: Readonly<Record<string, readonly Change[]>> = {
  "Long Meadow": [
    [21, "weasel", 20, "ferret", 7],
    [22, "badger", 3, "goat", 3],
    [24, "magpie", 6, "cuckoo", 2],
    [26, "badger", 3, "goat", 4],
    [27, "stoat", 9, "ferret", 10],
    [28, "hawk", 3, "cuckoo", 3],
  ],
  "Mill Pond": [
    [11, "hawk", 2, "cuckoo", 2],
    [13, "hawk", 1, "cuckoo", 1],
    [17, "magpie", 6, "cuckoo", 2],
    [21, "hedgehog", 2, "goat", 3],
    [24, "hawk", 3, "cuckoo", 3],
    [26, "badger", 3, "goat", 3],
    [28, "hawk", 3, "cuckoo", 3],
  ],
  "Short Cut": [
    [11, "stoat", 5, "ferret", 5],
    [13, "mole", 4, "ferret", 4],
    [16, "mole", 4, "ferret", 4],
    [19, "weasel", 12, "ferret", 4],
    [23, "stoat", 10, "ferret", 10],
    [26, "mole", 10, "ferret", 9],
  ],
  "Two Gaps": [
    [11, "magpie", 5, "cuckoo", 2],
    [24, "magpie", 6, "cuckoo", 2],
    [28, "hawk", 3, "cuckoo", 3],
  ],
  "Old Orchard": [
    [21, "hedgehog", 3, "cuckoo", 2],
    [22, "hawk", 2, "cuckoo", 2],
    [23, "stoat", 8, "ferret", 8],
    [25, "hawk", 3, "cuckoo", 3],
    [27, "stoat", 6, "ferret", 7],
    [29, "skunk", 4, "ferret", 6],
  ],
  "The Ford": [
    [21, "badger", 3, "goat", 4],
    [24, "badger", 5, "goat", 5],
    [26, "badger", 4, "goat", 4],
    [29, "badger", 4, "goat", 5],
  ],
  "Winter Yard": [
    [15, "bucket", 4, "goat", 2],
    [19, "wolf", 2, "goat", 2],
    [23, "stoat", 4, "goat", 2],
    [26, "wolf", 2, "goat", 2],
  ],
  "The Barn": [
    [6, "bucket", 2, "goat", 1],
    [10, "fox", 8, "goat", 2],
    [18, "badger", 3, "goat", 4],
    [24, "badger", 4, "goat", 5],
    [26, "badger", 4, "goat", 5],
  ],
  Crossroads: [
    [22, "badger", 3, "ferret", 9],
    [24, "weasel", 15, "ferret", 5],
    [26, "fox", 20, "ferret", 8],
    [29, "badger", 3, "ferret", 9],
  ],
  "Kitchen Garden": [
    [14, "weasel", 6, "goat", 1],
    [18, "badger", 2, "goat", 2],
    [21, "weasel", 11, "ferret", 4],
    [22, "badger", 3, "goat", 4],
    [24, "mole", 8, "ferret", 7],
    [26, "badger", 3, "goat", 4],
    [28, "hawk", 3, "ferret", 4],
  ],
  "Windmill Hill": [
    [19, "magpie", 6, "cuckoo", 2],
    [23, "hawk", 3, "cuckoo", 3],
    [26, "badger", 3, "goat", 4],
    [28, "hawk", 3, "cuckoo", 3],
  ],
  "The Railway": [
    [6, "weasel", 9, "ferret", 3],
    [9, "weasel", 7, "ferret", 3],
    [12, "stoat", 4, "ferret", 5],
    [21, "weasel", 20, "ferret", 8],
    [26, "mole", 10, "ferret", 9],
  ],
  "The Island": [
    [21, "hedgehog", 6, "goat", 5],
    [23, "bucket", 8, "goat", 4],
    [24, "magpie", 8, "cuckoo", 3],
    [27, "stoat", 6, "goat", 3],
  ],
};

/** The same for the open field, where there is only a goat if somebody has put out hay for her. */
const IN_THE_OPEN: readonly Change[] = [
  [7, "bucket", 5, "ferret", 5],
  [10, "wolf", 2, "ferret", 5],
  [14, "bucket", 8, "ferret", 7],
  [15, "badger", 4, "goat", 4],
  [19, "hawk", 3, "cuckoo", 3],
  [20, "badger", 2, "goat", 2],
];

/** Whether a yard has what one of them comes for. The cuckoo only wants a chicken. */
const suits = (map: number, kind: RaiderId): boolean => (kind === "ferret" ? hasBurrows(map) : kind === "goat" ? YARDS[map].bales.length > 0 : true);

/** Once a yard's own rounds are done they come in turn, for some of the heavy ones and the hawks there are plenty of by then. */
function later(changes: readonly Change[], round: number, groups: readonly Group[]): readonly Change[] {
  const past = round - ROUNDS;
  const kinds = changes.map(([, , , comes]) => comes).filter((kind, i, all) => all.indexOf(kind) === i);
  const kind = kinds[(past - 1) % (kinds.length + 1)];
  if (!kind) return [];
  const heavy = groups.some(([kind]) => kind === "badger") ? "badger" : "wolf";
  return [kind === "cuckoo" ? [round, "hawk", 3, kind, 3] : kind === "goat" ? [round, heavy, 4, kind, 5] : [round, heavy, 3, kind, 8]];
}

/** A round of a yard with whoever is new in it. Nothing is changed that there is nobody to change for. */
export function withNewcomers(map: number, round: number, groups: readonly Group[]): readonly Group[] {
  const changes = isField(map) ? IN_THE_OPEN : CHANGES[YARDS[map].name];
  if (!changes) return groups;
  let all = groups;
  for (const [when, stays, few, comes, many] of round > ROUNDS ? later(changes, round, groups) : changes) {
    const there = all.findIndex(([kind, count]) => kind === stays && count >= few);
    if (when !== round || there < 0 || !suits(map, comes)) continue;
    const [kind, count, gap, after = 0, lane] = all[there];
    // They are spread out over as long as it takes the others to come.
    const lasts = count * gap;
    const left: Group[] = count > few ? [[kind, count - few, lasts / (count - few), after, lane]] : [];
    all = [...all.slice(0, there), ...left, [comes, many, lasts / many, after + 0.4, lane], ...all.slice(there + 1)];
  }
  return all;
}
