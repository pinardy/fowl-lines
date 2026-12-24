// Everything the game is made of: what a bird and a raider are, and the state of a yard in play.

export type Breed = "rooster" | "hen" | "chick";

export interface Palette {
  body: string;
  belly: string;
  wing: string;
  comb: string;
  beak: string;
  leg: string;
  tail: string;
  eye: string;
}

export interface Look {
  /** Comb height multiplier. 0 draws a tuft of fluff instead. */
  comb: number;
  wattle: number;
  tail: "plume" | "tuft" | "none";
  spots?: string;
  shell?: boolean;
  /** A lantern hanging from her beak. */
  lantern?: boolean;
}

/** What the chicken renderer needs to draw a bird. */
export interface ChickenDef {
  id: string;
  name: string;
  breed: Breed;
  colors: Palette;
  look: Look;
}

export type FlockId = "henrietta" | "pip" | "dot" | "clover" | "goldie" | "puddles" | "ziggy" | "rusty" | "duke" | "tom" | "shelly" | "pepper";
export type RaiderId = "fox" | "weasel" | "bucket" | "magpie" | "mole" | "hawk" | "badger" | "wolf" | "reynard" | "bruin" | "stoat" | "skunk" | "sow" | "piglet";
export type ShotKind = "egg" | "honey" | "quill" | "boot" | "stone" | "clod";
/** Where a bird can be put. */
export type Ground = "grass" | "path" | "water";
/** Which raider in reach a bird throws at. */
export type Aim = "first" | "last" | "strong" | "close";
/** How many steps of the red and of the blue rosette have been bought. */
export type Up = [red: number, blue: number];
/** 0 for none, 1 for a finished red rosette, 2 for a finished blue one. */
export type Rank = 0 | 1 | 2;

/** What a bird can do, once her upgrades and her neighbours are counted in. Times are in seconds. */
export interface Stats {
  range: number;
  /** Throws a second. */
  rate: number;
  dmg: number;
  /** How many raiders one shot can hit. */
  pierce: number;
  /** Shots at a time, and the angle between them. */
  shots: number;
  spread: number;
  /** How fast a shot goes, in units a second. */
  speed: number;
  splash: number;
  /** Honey: the share of its speed a raider loses, for how long, and the damage a second while it is stuck. */
  slow: number;
  slowFor: number;
  sting: number;
  /** How many more raiders a stone skips on to. */
  skips: number;
  /** Damage is multiplied by these against what flies, and against a bucket. */
  flyer: number;
  bucket: number;
  stun: number;
  /** Rusty: how far a crow pushes raiders back, and how often he crows. */
  knock: number;
  every: number;
  /** Goldie: corn a scratch, corn at the start of a round, and eggs at the end of one. */
  corn: number;
  early: number;
  lay: number;
  /** Tom: his health, the damage a bite does back, and whether he heals between rounds. */
  hp: number;
  thorns: number;
  mend: number;
  /** What she does for the birds in her range: a share faster, and a share further. */
  rally: number;
  beacon: number;
  /** How long a flying raider is grounded, or a mole kept in view. */
  ground: number;
}

export interface Upgrade {
  name: string;
  cost: number;
  blurb: string;
  apply(s: Stats): void;
}

export interface FlockDef extends ChickenDef {
  id: FlockId;
  role: string;
  size: number;
  cost: number;
  ground: Ground;
  /** What she throws, if anything. */
  shot: ShotKind | null;
  /** Used up when she goes off. */
  once?: boolean;
  tip: string;
  blurb: string;
  base: Partial<Stats>;
  /** The red rosette and the blue one, two steps each. */
  paths: [Upgrade[], Upgrade[]] | null;
}

export interface RaiderDef {
  id: RaiderId;
  name: string;
  hp: number;
  /** Units a second. */
  speed: number;
  /** Paid for seeing it off. */
  corn: number;
  /** Taken if it gets in. */
  eggs: number;
  /** Damage it does to Tom with each bite. */
  bite: number;
  flies?: boolean;
  digs?: boolean;
  boss?: boolean;
  /** Runs off with what it takes, back the way it came. */
  thief?: boolean;
  /** Birds this near it throw slower, by this share. */
  reek?: { reach: number; slower: number };
  /** What bursts out when it is seen off. That kind never comes any other way. */
  litter?: { kind: RaiderId; count: number };
  girth: number;
  blurb: string;
}

export interface Point {
  x: number;
  y: number;
}

/** A place on the path, and which way it runs there. */
export interface PathPoint extends Point {
  dx: number;
  dy: number;
}

export interface Pond extends Point {
  rx: number;
  ry: number;
}

/** A stretch of a path that is all mud, from one place along it to another. */
export interface Mud {
  lane: number;
  from: number;
  to: number;
}

export type Daylight = "day" | "dusk" | "night";

export interface Yard {
  name: string;
  grade: "Easy" | "Medium" | "Hard";
  time: Daylight;
  /** What the player starts with. */
  corn: number;
  eggs: number;
  blurb: string;
  /** The ways in, each from beyond the hedge to the henhouse. Most yards have one. */
  lanes: [x: number, y: number][][];
  ponds: Pond[];
  /** Hay bales, by their middles. A grass bird can be put on one, and sees further from up there. */
  bales: Point[];
  mud: Mud[];
  /** What is different about this yard, for the first hint. */
  tip?: string;
}

/** A path worked out as points an even step apart. */
export interface Path {
  xs: Float32Array;
  ys: Float32Array;
  n: number;
  length: number;
}

/** A bird in the yard. */
export interface Bird extends Point {
  id: number;
  kind: FlockId;
  /** Which path she stands on and how far along it, for the birds that go on one. */
  lane: number;
  d: number;
  up: Up;
  aim: Aim;
  /** Ticks until she can act again, and since she last did. */
  cd: number;
  act: number;
  age: number;
  face: 1 | -1;
  hp: number;
  /** Corn spent on her so far. */
  spent: number;
  stunUntil: number;
  /** Goldie: scratches left this round. */
  left: number;
  s: Stats;
  /** Raiders seen off. */
  tally: number;
}

export interface Raider extends Point {
  id: number;
  kind: RaiderId;
  /** The round it came with, which is not always the latest. */
  round: number;
  /** Which path it is on, and how far along it has come. */
  lane: number;
  d: number;
  face: 1 | -1;
  hp: number;
  max: number;
  bucket: number;
  bucketMax: number;
  slow: number;
  slowUntil: number;
  sting: number;
  stunUntil: number;
  /** A mole in view, or a flyer on the ground, until this tick. */
  shownUntil: number;
  /** In a lantern's light this tick. */
  lit: boolean;
  flash: number;
  /** Ticks into a bite, or -1 when it is not eating. */
  bite: number;
  /** The bosses: ticks until the next trick, left of the wind-up, and left of the dash. */
  wait: number;
  windup: number;
  dash: number;
  stride: number;
  /** How far along the path it moved this tick: less than nothing for one on its way back. */
  v: number;
  /** Eggs it has taken from the henhouse and is running for the hedge with. */
  loot: number;
}

/** A shot thrown high, from one place to another. */
export interface Lob {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  T: number;
}

export interface Shot extends Point {
  id: number;
  kind: ShotKind;
  /** The bird who threw it. */
  from: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  pierce: number;
  /** The raiders it has hit already. */
  hit: number[];
  skips: number;
  lob: Lob | null;
  s: Stats;
}

/** Something that happened, for the sounds and the sparks. */
export type GameEvent =
  | { t: "throw"; kind: ShotKind }
  | { t: "hit"; kind: ShotKind; x: number; y: number }
  | { t: "clang" | "up" | "lay" | "bite"; x: number; y: number }
  | { t: "off"; x: number; y: number; kind: RaiderId; corn: number }
  | { t: "in"; kind: RaiderId; eggs: number }
  | { t: "grab" | "saved" | "fled"; x: number; y: number; eggs: number }
  | { t: "burst"; x: number; y: number }
  | { t: "boom"; x: number; y: number; r: number; big: boolean }
  | { t: "land" | "crow" | "swat"; x: number; y: number; r: number }
  | { t: "corn"; x: number; y: number; n: number }
  | { t: "gone"; x: number; y: number; kind: FlockId }
  /** `early` is the corn for sending it on top of another, if it was. */
  | { t: "round"; n: number; boss: boolean; early?: number }
  | { t: "held"; n: number; bonus: number }
  | { t: "dash" | "won" | "lost" };

/** A raider still behind the hedge: when it comes out, the round it belongs to, and the path it takes. */
export interface Coming {
  kind: RaiderId;
  at: number;
  round: number;
  lane: number;
}

/** What a yard can be won with (see honours.ts), and the handicaps it can be played under. */
export type MedalId = "held" | "eggs" | "goldie" | "few" | "hurry";
export type RuleId = "lean" | "swift" | "keeps" | "pairs";

export type Phase = "build" | "wave" | "won" | "lost";

export interface Game {
  /** Which of the yards it is. */
  map: number;
  tick: number;
  corn: number;
  eggs: number;
  /** Rounds held so far. */
  round: number;
  phase: Phase;
  /** Playing on after the last round. */
  onward: boolean;
  towers: Bird[];
  raiders: Raider[];
  shots: Shot[];
  /** Raiders still to come, and when, from every round that has been sent. */
  queue: Coming[];
  nextId: number;
  seed: number;
  seenOff: number;
  /** The last round to have been sent. It is ahead of `round` while there are raiders about, and further ahead if some were sent early. */
  sent: number;
  /** The handicaps, chosen before it began. */
  rules: RuleId[];
  /** What the medals go by, none of which can be taken back: eggs gone for good, whether Goldie was ever put down,
      the most birds there have been at once, and the rounds sent bravely early. */
  eggsLost: number;
  goldie: boolean;
  peak: number;
  hurried: number;
  /** Those have been counted since the very beginning. Not so in a game from before there were medals. */
  watched: boolean;
  /** The medals won, settled when the last round is held. */
  medals: MedalId[];
  events: GameEvent[];
}

/** Where a bird would go if she were put down here, and why not if she cannot. */
export interface Spot extends Point {
  ok: boolean;
  lane: number;
  d: number;
  why: string;
}
