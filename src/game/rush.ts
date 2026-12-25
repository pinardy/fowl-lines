import type { Game, Raider, RaiderId, Yard } from "./types";
import type { Group } from "./plans";
import { RAIDERS } from "./raiders";
import { putYard } from "./yards";

// The boss rush: every last boss there is, one after another, on the Show Ground, with corn to spend in between.
//
// The Show Ground is a ground of its own, with a bit of everybody's yard in it: a pond for Stilts, apple trees for Tusker,
// a river for Brook and Barnacle, and two beds that are planted when Burdock is on his way. The path, the water, the trees
// and the hay are always in the same places, so whoever has been put down stays where she is. What changes with each boss is the
// weather he brings: the dark for Luna, the wind for Gale, the snow for Rime. That is a yard of its own for each, all with
// the same ground, and a game's `map` goes from one to the next as the bosses do (see showground.ts).
//
// Queenie, Stoker and Billhook have nothing to do without a beam, a railway and a gate. They wait for the last fight, which
// is all of them at once, and there they only walk, like everybody who has not got what they need.

/** The weathers there are. A saved game knows them by where they are in this list, so a new one goes at the end. */
const WEATHERS = ["day", "dusk", "night", "wind", "snow"] as const;
type Weather = (typeof WEATHERS)[number];

/** The Show Ground's numbers go down from here, a long way below the open field's. */
const FIRST = -1000;
const mapFor = (weather: Weather): number => FIRST - WEATHERS.indexOf(weather);
export const isShowGround = (map: number): boolean => map <= FIRST;

const GROUND: Yard = {
  name: "Boss rush",
  grade: "Hard",
  time: "day",
  corn: 2500,
  eggs: 20,
  blurb: "Every last boss, one after another.",
  // Over the river, up and over the pond, and down again to the henhouse.
  lanes: [
    [
      [1070, 230],
      [860, 230],
      [860, 610],
      [630, 610],
      [630, 190],
      [270, 190],
      [270, 590],
      [40, 590],
    ],
  ],
  scarecrow: { x: 900, y: 160 },
  ponds: [{ x: 450, y: 405, rx: 104, ry: 66 }],
  bales: [
    { x: 556, y: 300 },
    { x: 346, y: 520 },
    { x: 930, y: 330 },
  ],
  mud: [],
  trees: [
    { x: 926, y: 470, r: 26 },
    { x: 540, y: 560, r: 26 },
    { x: 700, y: 330, r: 26 },
    { x: 170, y: 190, r: 26 },
  ],
  river: {
    line: [
      [752, 20],
      [752, 160],
      [738, 330],
      [752, 480],
      [742, 610],
      [750, 760],
    ],
    half: 22,
    flood: 50,
  },
  beds: [
    { crop: "cabbage", x: 430, y: 262, across: 4, down: 3 },
    { crop: "carrot", x: 172, y: 400, across: 3, down: 4 },
  ],
};

const DRESSED: Record<Weather, Partial<Yard>> = {
  day: {},
  dusk: { time: "dusk" },
  night: { time: "night" },
  // Behind her down the two long sides, and in her face on the way up.
  wind: { winds: ["down"] },
  snow: { frost: { ice: [], snow: [] } },
};
for (const weather of WEATHERS) putYard(mapFor(weather), { ...GROUND, ...DRESSED[weather] });

interface Fight {
  boss: RaiderId;
  weather: Weather;
  /** Who comes, and when, bosses and all. */
  groups: Group[];
  /** The health of the boss, or of each of a pair, and what that of whoever comes along with him is multiplied by. */
  health: number;
  crowd: number;
  /** The health of each boss who is only here to make up the numbers. */
  extras?: number;
  /** What the card says about him: a line that fits on a phone. */
  says: string;
}

/** Everybody who has been before, and those who have not, a little way apart. */
const EVERYBODY: readonly RaiderId[] = ["reynard", "moth", "queenie", "boar", "barnacle", "heron", "billhook", "gale", "lynx", "lynx", "stoker", "beaver", "whitewolf", "burdock"];

const FIGHTS: readonly Fight[] = [
  { boss: "reynard", weather: "day", groups: [["fox", 10, 0.9], ["reynard", 1, 1, 5]], health: 200, crowd: 1, says: "Every boss takes 10 eggs. This one crouches, then runs, and Tom stops him." },
  { boss: "burdock", weather: "day", groups: [["weasel", 8, 0.9], ["burdock", 1, 1, 5]], health: 240, crowd: 1, says: "The more he eats, the faster he goes." },
  { boss: "boar", weather: "day", groups: [["sow", 2, 5], ["boar", 1, 1, 4]], health: 520, crowd: 1, says: "Shakes apples down on chickens by the trees." },
  { boss: "heron", weather: "day", groups: [["magpie", 14, 0.6], ["heron", 1, 1, 4]], health: 640, crowd: 1.2, says: "Wades straight over the pond." },
  { boss: "barnacle", weather: "day", groups: [["stoat", 8, 1], ["barnacle", 1, 1, 4]], health: 800, crowd: 1.2, says: "Hurt him, and he starts again from the river." },
  { boss: "moth", weather: "night", groups: [["mole", 7, 1], ["moth", 1, 1, 5]], health: 1050, crowd: 1.3, says: "Comes in the dark, and puts out Dot's lantern." },
  { boss: "gale", weather: "wind", groups: [["hawk", 12, 0.7], ["gale", 1, 1, 5]], health: 1300, crowd: 1.4, says: "Brings the wind, and flies when it is behind her." },
  { boss: "lynx", weather: "dusk", groups: [["raccoon", 3, 3], ["lynx", 2, 2.4, 5]], health: 950, crowd: 1.5, says: "See one off, and the other speeds up." },
  { boss: "beaver", weather: "dusk", groups: [["bucket", 14, 0.7], ["beaver", 1, 1, 5], ["badger", 5, 1.6, 8]], health: 1750, crowd: 1.6, says: "Dams the river, and the bank floods." },
  { boss: "whitewolf", weather: "snow", groups: [["whitewolf", 1, 1], ["wolf", 5, 0.4, 5], ["wolf", 5, 0.4, 14], ["wolf", 5, 0.4, 23]], health: 2000, crowd: 1.6, says: "Freezes the path, and his pack slides in." },
  { boss: "bruin", weather: "dusk", groups: [["badger", 8, 1], ["bruin", 1, 1, 6], ["ratking", 1, 1, 9]], health: 2700, crowd: 1.8, says: "Stuns chickens near him. Stand well back." },
  {
    boss: "bruin",
    weather: "night",
    groups: [...EVERYBODY.map((kind, i): Group => [kind, 1, 1, i * 2]), ["bruin", 1, 1, 32]],
    health: 2500,
    crowd: 1,
    extras: 350,
    says: "Everybody at once, and Bruin last.",
  },
];

/** How many fights there are, which are the rounds of a game. */
export const BOUTS = FIGHTS.length;
const fightIn = (round: number): Fight | undefined => FIGHTS[round - 1];

/** The faces on the programme, in the order they come. The last fight is everybody, and has the last of them for a face. */
export const LINE_UP: readonly RaiderId[] = FIGHTS.map((f) => f.boss);
/** Whether a round is the one with everybody in it. */
export const isFinale = (round: number): boolean => round === BOUTS;

/** Who comes in a round. */
export const boutIn = (round: number): readonly Group[] => fightIn(round)?.groups ?? [];
/** The Show Ground as it is for a round. After the last it stays as it was. */
export const groundFor = (round: number): number => mapFor((fightIn(Math.min(round, BOUTS)) ?? FIGHTS[0]).weather);
/** Whether the beds are planted for a round. */
export const isPlanted = (round: number): boolean => fightIn(round)?.boss === "burdock";
/** Which fight a game is at: the one that is on, or the one that is next. */
export const boutNow = (g: Pick<Game, "round">): number => Math.min(BOUTS, g.round + 1);
/** Whether the beds are only bare earth just now, with nobody coming to eat from them. */
export const isFallow = (g: Pick<Game, "way" | "round">): boolean => isRush(g) && !isPlanted(boutNow(g));
/** What is called out as a fight begins. */
export const calledOut = (round: number): string => (isFinale(round) ? "All of them!" : round > 0 && round < BOUTS ? RAIDERS[FIGHTS[round - 1].boss].name : "");
/** What the card about the boss of a round says. */
export const saysOf = (round: number): string => fightIn(round)?.says ?? "";

/** Whether a boss is only one of the crowd in the last fight. */
const isExtra = (round: number, kind: RaiderId): boolean => !!fightIn(round)?.extras && fightIn(round)!.boss !== kind;

/** What somebody's health is multiplied by in a round, to come to what it is to be. */
export function toughBout(round: number, kind: RaiderId | undefined): number {
  const fight = fightIn(round);
  if (!fight) return 1;
  if (!kind || !RAIDERS[kind].boss) return fight.crowd;
  return (isExtra(round, kind) ? fight.extras! : fight.health) / RAIDERS[kind].hp;
}

/** Eggs that a boss takes, who would have had the lot in his own yard, and one who is only one of a crowd. A pair has as many as one between them. */
const TAKES = 10;
const TAKES_FEW = 4;
export const bossTakes = (r: Pick<Raider, "kind" | "round">): number => (isExtra(r.round, r.kind) ? TAKES_FEW : r.kind === "lynx" ? TAKES / 2 : TAKES);

/** Nobody has all day: a boss who would walk slower than this at home, in units a second, steps out. */
const BRISK = 31;
export const hurryOf = ({ kind }: Pick<Raider, "kind">): number => (RAIDERS[kind].boss ? Math.max(1, BRISK / RAIDERS[kind].speed) : 1);

/** What one of the crowd in the last fight pays: next to nothing, or there would be another flock to buy out of it. */
const PAYS_FEW = 0.1;
export const paysAs = (g: Pick<Game, "way">, r: Pick<Raider, "kind" | "round">): number => (isRush(g) && isExtra(r.round, r.kind) ? PAYS_FEW : 1);

/** Corn for each boss who has been and gone, on top of what he pays himself. */
export const boutPay = (round: number): number => 60 + round * 20;

export const isRush = (g: Pick<Game, "way">): boolean => g.way === "rush";
