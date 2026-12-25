import type { Coming, FlockId, Game, Point, RaiderId, Up } from "./types";
import type { Group } from "./plans";
import { HZ } from "./rounds";
import { BOOK_TWO } from "./puzzles2";
import { YARDS } from "./yards";

// The puzzles: a yard, who is standing in it, what there is to put down or spend, and one lot of raiders, none of whom may
// have a single egg. Each has one idea in it, and the first thing anybody thinks of does not work. How one is set up and
// what the player can do in it is in puzzling.ts. The answers are in puzzles.test.ts, which also sees to it that they
// are hard to come by.

/** A bird who is there from the start: where, and with which steps of her rosettes. */
export type Standing = [kind: FlockId, x: number, y: number, up?: Up];

export interface Puzzle {
  /** What it goes by in the browser's memory. It never changes, whatever comes before or after it. */
  id: string;
  name: string;
  /** The yard, by its name. */
  yard: string;
  /** One short line: what is wanted. */
  want: string;
  /** What is said when the player asks. */
  hint: string;
  /** Who is on its picture: a bird, and a raider. Not a bird who is the answer, if there are others to pick from. */
  face: [bird: FlockId, raider: RaiderId];
  there?: Standing[];
  /** Birds to be put down for nothing, and those that can be bought. */
  hand?: FlockId[];
  shop?: FlockId[];
  corn?: number;
  /** What else the corn can go on: steps of a rosette, and braziers. */
  steps?: boolean;
  fires?: boolean;
  /** Where the scarecrow stands. Without this he has the day off. */
  straw?: Point;
  /** The yard's own round that the weather is from. The first is always a fine day. */
  weather?: number;
  /** One bite out of a vegetable bed is the end of it, as an egg is. */
  greens?: boolean;
  /** The trains run before anybody is sent, so that when to send them is up to the player. */
  trains?: boolean;
  wave: Group[];
}

/** In the order they are on the page, from the easiest on. A new one can go anywhere: only its id is remembered. */
export const PUZZLES: Puzzle[] = [
  {
    id: "bend",
    name: "Round the bend",
    yard: "Mill Pond",
    want: "One Pip, six foxes.",
    hint: "Inside a corner, she sees them for longest.",
    face: ["pip", "fox"],
    hand: ["pip"],
    wave: [["fox", 6, 0.9]],
  },
  {
    id: "hay",
    name: "Room at the top",
    yard: "Long Meadow",
    want: "One Henrietta, a lot of foxes.",
    hint: "She throws further from up on the hay.",
    face: ["henrietta", "fox"],
    hand: ["henrietta"],
    wave: [["fox", 14, 1.4]],
  },
  {
    id: "wall",
    name: "In the way",
    yard: "The Ford",
    want: "Give Duke time to shoot.",
    hint: "Stand Tom on the path where Duke can reach.",
    face: ["tom", "skunk"],
    there: [["duke", 720, 330]],
    hand: ["tom"],
    wave: [["skunk", 9, 1.2]],
  },
  {
    id: "pals",
    name: "Good company",
    yard: "Old Orchard",
    want: "Ziggy cannot do it alone.",
    hint: "Dot and Ziggy are friends, so stand them together.",
    face: ["dot", "badger"],
    there: [["ziggy", 750, 400]],
    hand: ["dot"],
    wave: [["badger", 5, 2.5]],
  },
  {
    id: "flood",
    name: "Lovely weather",
    yard: "The Ford",
    want: "It is going to pour.",
    hint: "Somebody here likes the river, rain and all.",
    face: ["clover", "fox"],
    weather: 4,
    corn: 280,
    shop: ["tom", "pip", "clover", "ziggy", "rusty", "puddles", "dot"],
    wave: [["fox", 60, 0.35]],
  },
  {
    id: "straw",
    name: "Move along",
    yard: "Mill Pond",
    want: "Only the scarecrow can be moved.",
    hint: "They stop to stare at him, so let Pip see them do it.",
    face: ["pip", "weasel"],
    there: [["pip", 640, 245]],
    straw: { x: 868, y: 500 },
    wave: [["weasel", 9, 0.7]],
  },
  {
    id: "mud",
    name: "Bath time",
    yard: "Long Meadow",
    want: "Each Shelly goes off once.",
    hint: "They bunch up in the mud.",
    face: ["shelly", "weasel"],
    hand: ["shelly", "shelly"],
    wave: [
      ["weasel", 2, 0.7],
      ["weasel", 2, 0.7, 6],
    ],
  },
  {
    id: "rosette",
    name: "Best in show",
    yard: "Long Meadow",
    want: "Spend it on the right bird.",
    hint: "Tom is the one who meets them all.",
    face: ["henrietta", "fox"],
    there: [
      ["dot", 540, 400],
      ["henrietta", 240, 660],
      ["tom", 440, 430],
    ],
    corn: 360,
    steps: true,
    wave: [["fox", 30, 0.3]],
  },
  {
    id: "drift",
    name: "Dig them out",
    yard: "Winter Yard",
    want: "Enough corn for one brazier.",
    hint: "Shelly is no use under the snow, and there are two of her side by side.",
    face: ["shelly", "fox"],
    there: [
      ["shelly", 700, 180],
      ["shelly", 170, 480],
      ["shelly", 172, 420],
    ],
    corn: 100,
    fires: true,
    wave: [["fox", 4, 1.2]],
  },
  {
    id: "beam",
    name: "Mind the drop",
    yard: "The Barn",
    want: "Duke cannot reach the beams.",
    hint: "Dot can knock them off, down to where Duke is.",
    face: ["dot", "weasel"],
    there: [["duke", 540, 520]],
    hand: ["dot"],
    wave: [["weasel", 10, 0.8, 0, 1]],
  },
  {
    id: "tip",
    name: "Belly up",
    yard: "Short Cut",
    want: "Prickles all the way round.",
    hint: "Rusty tips them over, so have him where Ziggy can reach.",
    face: ["rusty", "hedgehog"],
    there: [["ziggy", 462, 287]],
    hand: ["rusty"],
    wave: [["hedgehog", 8, 2]],
  },
  {
    id: "lamp",
    name: "Lights on",
    yard: "Short Cut",
    want: "Moles, and in the dark.",
    hint: "Hold the lantern where a Pip can reach what it shows up.",
    face: ["dot", "mole"],
    there: [
      ["pip", 332, 420],
      ["pip", 490, 480],
    ],
    hand: ["dot"],
    wave: [["mole", 10, 1]],
  },
  {
    id: "bait",
    name: "Come and get me",
    yard: "The Ford",
    want: "They want a bird. Lose nobody.",
    hint: "With a bird under his arm he goes back, slowly, right past Ziggy.",
    face: ["pip", "raccoon"],
    there: [["ziggy", 720, 330]],
    hand: ["pip"],
    wave: [["raccoon", 2, 4]],
  },
  {
    id: "swerve",
    name: "Shoo",
    yard: "Two Gaps",
    want: "The magpies fly right by.",
    hint: "They steer clear of the scarecrow, so stand him on the far side of them.",
    face: ["pip", "magpie"],
    there: [
      ["pip", 520, 412],
      ["pip", 575, 412],
      ["pip", 630, 412],
    ],
    straw: { x: 888, y: 262 },
    wave: [["magpie", 8, 0.7]],
  },
  {
    id: "flight",
    name: "One night flight",
    yard: "Long Meadow",
    want: "Olive can only fly once.",
    hint: "The last lot are the quickest, so wait for them.",
    face: ["owl", "weasel"],
    there: [["owl", 900, 660, [2, 0]]],
    wave: [
      ["fox", 8, 0.3],
      ["fox", 12, 2, 5],
      ["weasel", 8, 0.25, 44],
    ],
  },
  {
    id: "dig",
    name: "Down below",
    yard: "Crossroads",
    want: "Tom can dig in, once.",
    hint: "He should dig in just as the first of them gets to him.",
    face: ["tom", "mole"],
    there: [
      ["tom", 500, 210, [0, 2]],
      ["duke", 440, 296],
      ["henrietta", 540, 150],
    ],
    wave: [["mole", 6, 0.8]],
  },
  {
    id: "thief",
    name: "Give that back",
    yard: "Mill Pond",
    want: "Too quick for Pepper on the way in.",
    hint: "Leave the way in alone, and be waiting at the henhouse.",
    face: ["pepper", "stoat"],
    hand: ["pepper"],
    wave: [["stoat", 4, 1.5]],
  },
  {
    id: "litter",
    name: "Little ones",
    yard: "Two Gaps",
    want: "She is not alone.",
    hint: "Boot her as soon as she is near, while there is time for the piglets.",
    face: ["duke", "sow"],
    there: [["duke", 280, 397, [2, 0]]],
    wave: [["sow", 1, 1]],
  },
  {
    id: "gate",
    name: "This way, please",
    yard: "Crossroads",
    want: "Foxes one way, badgers the other.",
    hint: "Long way for the badgers, both times, and the short way for the rest.",
    face: ["ziggy", "badger"],
    there: [
      ["ziggy", 780, 570],
      ["henrietta", 785, 432],
      ["pip", 640, 150],
    ],
    wave: [
      ["fox", 22, 1.2],
      ["badger", 2, 1, 5],
      ["badger", 2, 1, 21],
    ],
  },
  {
    id: "lunch",
    name: "Second helpings",
    yard: "Crossroads",
    want: "Tom has to hold them all.",
    hint: "Goldie keeps him fed, and he can dig in as well.",
    face: ["tom", "bucket"],
    there: [["tom", 860, 360, [2, 0]]],
    corn: 220,
    shop: ["pip", "henrietta", "goldie"],
    wave: [["bucket", 68, 0.3]],
  },
];

/** Eggs in the henhouse, for show: the first to go is the end of it. */
export const NEST = 10;

/** The books, in order. The second is in puzzles2.ts. */
export const BOOKS: readonly (readonly Puzzle[])[] = [PUZZLES, BOOK_TWO];

export const findPuzzle = (id: string): Puzzle | undefined => BOOKS.flat().find((p) => p.id === id);
/** The puzzle a game is, if it is one. */
export const puzzleOf = (g: { puzzle?: Game["puzzle"] }): Puzzle | undefined => (g.puzzle ? findPuzzle(g.puzzle.id) : undefined);
export const yardOf = (p: Puzzle): number => YARDS.findIndex((y) => y.name === p.yard);

/** Everybody who comes, and when. Nobody takes turns here: each lot says which path it is on, or it is the first. */
export const comingIn = (p: Puzzle, round: number, tick: number): Coming[] =>
  p.wave
    .flatMap(([kind, count, gap, after = 0, lane = 0]) => Array.from({ length: count }, (_, i): Coming => ({ kind, at: tick + Math.round((0.6 + after + i * gap) * HZ), round, lane })))
    .sort((a, b) => a.at - b.at);

/** How many each one solved opens after it, and how many are open to begin with. */
const OPENS = 3;
/** Whether a puzzle in a book can be played yet: it is one of the first few, or one of the few after one that has been solved. */
export const isOpen = (i: number, solved: readonly string[], book: readonly Puzzle[] = PUZZLES): boolean =>
  i < OPENS || solved.includes(book[i].id) || book.slice(Math.max(0, i - OPENS), i).some((p) => solved.includes(p.id));
/** How many have been solved, of those in a book. */
export const solvedOf = (solved: readonly string[], book: readonly Puzzle[] = PUZZLES): number => book.filter((p) => solved.includes(p.id)).length;

/** How many of a book have to be solved for the next one to open. */
export const TURNS_AT = 8;
/** Whether a book can be opened: enough of the one before it has been solved, or something in it has. */
export const isBookOpen = (n: number, solved: readonly string[]): boolean => n === 0 || solvedOf(solved, BOOKS[n - 1]) >= TURNS_AT || solvedOf(solved, BOOKS[n]) > 0;

/** Whether something has gone that cannot be got back, an egg or a bird, which is the end of a puzzle. In some of them, so is a bite of the vegetables. */
export const isSpoilt = (g: Game): boolean => !!g.puzzle && (g.eggsLost > 0 || g.events.some((e) => e.t === "taken" || (e.t === "munch" && !!puzzleOf(g)?.greens)));
