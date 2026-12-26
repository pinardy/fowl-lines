// Everything the game is made of: what a bird and a raider are, and the state of a yard in play.

export type Breed = "rooster" | "hen" | "chick" | "goose" | "owl" | "turkey" | "wren" | "peacock";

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
  /** It has gone out. */
  unlit?: boolean;
}

/** What the chicken renderer needs to draw a bird. */
export interface ChickenDef {
  id: string;
  name: string;
  breed: Breed;
  colors: Palette;
  look: Look;
}

export type RaiderId =
  | "fox"
  | "weasel"
  | "bucket"
  | "magpie"
  | "mole"
  | "hawk"
  | "badger"
  | "wolf"
  | "reynard"
  | "bruin"
  | "burdock"
  | "gale"
  | "stoker"
  | "barnacle"
  | "heron"
  | "moth"
  | "lynx"
  | "queenie"
  | "boar"
  | "beaver"
  | "whitewolf"
  | "billhook"
  | "stoat"
  | "skunk"
  | "sow"
  | "piglet"
  | "ratking"
  | "raccoon"
  | "hedgehog"
  | "rook"
  | "ferret"
  | "goat"
  | "cuckoo";
export type FlockId = "henrietta" | "pip" | "dot" | "clover" | "goldie" | "puddles" | "ziggy" | "rusty" | "duke" | "tom" | "shelly" | "pepper" | "goose" | "owl" | "turkey" | "wren" | "peacock";
export type ShotKind = "egg" | "honey" | "quill" | "boot" | "stone" | "clod";
/** Where a bird can be put: the last of them is on somebody else. */
export type Ground = "grass" | "path" | "water" | "back";
/** Which raider in reach a bird throws at. */
export type Aim = "first" | "last" | "strong" | "close";
/** How many steps of the red and of the blue rosette have been bought. */
export type Up = [red: number, blue: number];
/** 0 for none, 1 for a red rosette and 2 for a blue one, and 3 and 4 for the same with the last step bought as well. */
export type Rank = 0 | 1 | 2 | 3 | 4;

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
  /** How far a crow, a stone or a bitten Tom pushes raiders back, and how often Rusty crows. */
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
  // From here on, what only the last step of a rosette gives.
  /** Each shot of a throw picks a raider of its own. 0 or 1, as are `swarm` and `high`. */
  apart: number;
  /** The most extra damage she works up to by throwing at the same raider over and over. */
  focus: number;
  /** Extra damage a stone gains with each skip. */
  gather: number;
  /** Damage is multiplied by this against a raider nobody has hurt yet. */
  fresh: number;
  /** Seconds that raiders are left spooked, and easier to hurt, by a crow. */
  spook: number;
  /** A raider seen off passes its bees on. */
  swarm: number;
  /** Boots reach what is flying. */
  high: number;
  /** Eggs of her own that Goldie gives up each round before any are taken from the henhouse. */
  guard: number;
  /** How many times a round Tom gets up again. */
  lives: number;
  /** More for the birds in her range: a share harder, and a share sooner for their tricks. */
  feed: number;
  brisk: number;
  /** The best `brisk` she stands in herself. */
  haste: number;
  /** With the right friend: the damage a second her quills do afterwards, and the share of a friend's health a scratch gives back. */
  burn: number;
  treat: number;
  // For the goose and the owl, who go to the raiders instead of throwing (see sorties.ts).
  /** The share of its speed a boss loses while Mabel has it by the leg. Everybody else stops dead. */
  grip: number;
  /** How fast she hauls whoever she has back up the path, in units a second. */
  haul: number;
  /** Goslings who run out with her, and hold a raider each. */
  brood: number;
  /** How many more raiders Olive calls on before she goes home. */
  calls: number;
  /** A raider Olive leaves with less than this share of its health gives up. */
  daunt: number;
  /** The stars that are counted in (see hands.ts). */
  stars: number;
  /** Hector: his pumpkins follow the path round corners, and roll back again, each 0 or 1 (see pumpkins.ts). */
  bends: number;
  again: number;
  /** Wren: nothing leaves her bird dizzy. 0 or 1. */
  nerve: number;
  /** Percy: seconds that a raider stares, the extra share of damage it takes, for how many seconds longer, and for how many it is slow as well. Whether bosses take all of it, 0 or 1. See peacock.ts. */
  stare: number;
  awe: number;
  linger: number;
  daze: number;
  regal: number;
  /** Damage is multiplied by this against a raider who has eyes only for Percy. */
  steady: number;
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
  /** Goes to the raiders herself, instead of throwing. */
  goes?: boolean;
  tip: string;
  blurb: string;
  base: Partial<Stats>;
  /** The red rosette and the blue one, three steps each. */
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
  /** Goes along the beams, in a yard that has them (see loft.ts). */
  climbs?: boolean;
  boss?: boolean;
  /** At home in the water: a flood does not slow it. */
  swims?: boolean;
  /** Runs off with what it takes, back the way it came. */
  thief?: boolean;
  /** Rolls up into a ball when it is hurt (see hedgehog.ts). */
  curls?: boolean;
  /** Takes corn, and no eggs, and flies off with it (see rook.ts). */
  robs?: boolean;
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

/** A stretch of path a white wolf has frozen, and the tick it thaws. */
export interface Glaze extends Mud {
  until: number;
}

/** What grows in a kitchen garden. */
export type Crop = "cabbage" | "strawberry" | "pumpkin" | "carrot" | "bean";

/** A vegetable bed, by its middle, with this many plants across and down (see beds.ts). */
export interface Bed extends Point {
  crop: Crop;
  across: number;
  down: number;
}

/** A tree: the foot of its trunk, and how far from that its lower branches are in the way of a throw. */
export interface Tree extends Point {
  r: number;
}

/** A river, by the line down its middle: half its width, and half its width when it floods. */
export interface River {
  line: [x: number, y: number][];
  half: number;
  flood: number;
}

/** What winter leaves on a yard's paths: ice, and drifts of snow, in stretches like the mud's. */
export interface Frost {
  ice: Mud[];
  snow: Mud[];
}

export type Daylight = "day" | "dusk" | "night";
/** Which way the wind is going. */
export type Breeze = "left" | "right" | "up" | "down";

/** The line where the land stops, all the way round, and the beaches in use in each round. */
export interface Sea {
  shore: readonly (readonly [x: number, y: number])[];
  lands: readonly (readonly number[])[];
}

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
  /** What stands in the way of throws (trees.ts), and what floods when it rains (river.ts). */
  trees?: Tree[];
  river?: River;
  /** Only in a yard where it is winter. */
  frost?: Frost;
  /** Indoors: which of the lanes is up on the beams. It ends where it comes down on to the first one. */
  loft?: number;
  /** Where the sign by the gate is, and how far to the right of it the gate hangs. The path forks there, and `lanes` are the short way and then the long one (fork.ts). */
  gate?: Point & { post: number };
  /** What is grown there, in the order the path goes by. */
  beds?: Bed[];
  /** A railway: where it comes out of its tunnel, and where it leaves the yard. A train comes along it to a timetable (see railway.ts). */
  rails?: [from: Point, to: Point];
  /** Round an island: the shore, and which of the lanes, or beaches, somebody lands on in each round (sea.ts). */
  sea?: Sea;
  /** Where the scarecrow stands to begin with, on the grass. Without this a place is found for him. */
  scarecrow?: Point;
  /** The foot of the windmill, and the way the wind blows in each round, the first one first (mill.ts and wind.ts). */
  mill?: Point;
  winds?: readonly Breeze[];
  /** What is different about this yard, for the first hint. */
  tip?: string;
  /** In the open: which of the lanes is only for what flies. */
  air?: number;
  /** In the open: the gate, if there is one among the fences. */
  wicket?: Wicket;
}

/** What there is to put down in an open field besides fences (see kit.ts), and one of them where it is. */
export type KitId = "pond" | "mud" | "hay" | "gate";
export interface Laid extends Point {
  kind: KitId;
}

/** Of the two ways through an open field with a gate in it: how far along both they part, how far along the open one the gate is, and how far from the henhouse they meet again (see twoways.ts). */
export interface TwoWays {
  at: number;
  gate: number;
  meets: number;
}

/** The gate in an open field, by the middle of it: whether it goes across and not down, how long the way is with it shut and with it open, and the two ways, or null if it makes no difference. */
export interface Wicket extends Point {
  flat: boolean;
  long: readonly [shut: number, open: number];
  ways: TwoWays | null;
}

/** A path worked out as points an even step apart. */
export interface Path {
  xs: Float32Array;
  ys: Float32Array;
  n: number;
  length: number;
}

/** A gosling, and the raider it has hold of or is after, or 0. */
export interface Gosling extends Point {
  prey: number;
}

/** Where a bird is while she is away from her own place, which stays hers. */
export interface Outing extends Point {
  /** How high up she is. */
  z: number;
  /** Ticks since she left. */
  t: number;
  /** The raider she is after, or 0 on her way home. */
  prey: number;
  /** Mabel: she has it by the leg. */
  held: boolean;
  brood: Gosling[];
  /** Olive: the raiders she has hit since she left her post. */
  hit: number[];
  /** Olive on her night flight: the path she is following, and how far along it she is. The path is -1 the rest of the time. */
  lane: number;
  d: number;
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
  /** Goldie: scratches left this round. Shelly and Pepper: how many more times they go off after this one. */
  left: number;
  /** Ticks of a round until her trick is ready again, and left of it if it is one that lasts. */
  rest: number;
  power: number;
  /** The raider she threw at last, and how many times running. */
  mark: number;
  streak: number;
  /** Eggs Goldie has given up this round, or times Tom has got up. */
  used: number;
  /** The bird who is her friend, by number, or 0. */
  friend: number;
  /** 1 if she has done her trick, and may do it once more before she rests. */
  encore: number;
  /** The goose and the owl: where she has got to, or null while she is at home. */
  out: Outing | null;
  s: Stats;
  /** Raiders seen off. */
  tally: number;
  /** Dot: her lantern is out until this tick, or 0 if it is lit. */
  dimUntil: number;
  /** Rounds still to be held before the egg under her hatches, or 0 without one (see hatch.ts). */
  sits: number;
  /** There is a cuckoo's egg under her until this tick, and she will not get off it (see cuckoo.ts). 0 without one. */
  broody: number;
  /** The Wren who sits on this bird's back, or null. She is in the yard, but not in `towers` (see wren.ts). */
  rider: Bird | null;
}

/** An iron basket of hot coals on the grass, which thaws the path near it. Nobody's bird, and nobody's supper. */
export interface Brazier extends Point {
  id: number;
}

/** On its way down off a beam, or up on to one: where it left, how high that was, and the ticks it takes and has left. */
export interface Leap extends Point {
  up: number;
  long: number;
  t: number;
}

/** The scarecrow, who is part of the yard and nobody's bird (see scarecrow.ts). */
export interface Scarecrow extends Point {
  /** Where he stood for the last round to be held, and for how many of them he has stood there, or as good as. */
  wasX: number;
  wasY: number;
  rounds: number;
  /** The tick lightning frightened the magpie off his arm, if it has. She never comes back. */
  flew?: number;
}

/** The sheepdog, who is nobody's bird either (see dog.ts). */
export interface Sheepdog extends Point {
  /** At home by the henhouse, on her way out, waiting where she was sent for somebody to come by, herding, or on her way back. */
  doing: "home" | "out" | "wait" | "herd" | "back";
  /** Ticks she has been doing it. */
  t: number;
  face: 1 | -1;
  /** Ticks until she has her breath back. */
  rest: number;
  /** The path she was sent to and how far along it, and the raider she was sent after, or 0. */
  lane: number;
  d: number;
  after: number;
  /** How many times she has been sent out. */
  trips: number;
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
  /** Easier to hurt until this tick, after a fright. */
  spookUntil: number;
  /** 1 if the bees on it will go on to somebody else. */
  swarm: number;
  /** On fire until this tick, and the damage a second that does. */
  burnUntil: number;
  burn: number;
  /** In a lantern's light this tick. */
  lit: boolean;
  flash: number;
  /** Ticks into a bite, or -1 when it is not eating. */
  bite: number;
  /** The bosses: ticks until the next trick, left of the wind-up, and left of the dash. */
  wait: number;
  windup: number;
  dash: number;
  /** A boar: the tree he is after, or -1, and how far he is on his way from the path to it, from 0 to 1. */
  goal: number;
  astray: number;
  stride: number;
  /** How far along the path it moved this tick: less than nothing for one on its way back. */
  v: number;
  /** How far it has been pushed back so far, all told. */
  shoved: number;
  /** Eggs it has taken from the henhouse and is running for the hedge with. */
  loot: number;
  /** The bird a raccoon has under his arm, just as she was when he took her. */
  bird: Bird | null;
  /** Seen off once already, and got up again by a rat king. It pays nothing, and will not be got up twice. */
  risen: boolean;
  /** The heron, the moth and Barnacle: not 0 while off the path. See strays.ts. */
  off: number;
  /** The Dot a moth has her eye on, the other one of a pair of lynxes, or 0, and whether that other one has been seen off. */
  lamp: number;
  twin: number;
  wild: boolean;
  /** Gale: she has the wind under her wings. */
  soars: boolean;
  /** Between a beam and the floor, or null. */
  leap: Leap | null;
  /** A hedgehog: rolled up until this tick, belly up until this one, and how many times he has rolled up so far. */
  curlUntil: number;
  overUntil: number;
  curls: number;
  /** Corn a rook has in her beak and is making for the hedge with. */
  beak: number;
  /** How many times Barnacle has taken to the water. */
  swims: number;
  /** It has stopped short at the scarecrow until this tick, which it does once. 0 if it has not met him yet. */
  balk: number;
  /** The vegetable bed it is eating from, or -1, and how many mouthfuls it has had. For Burdock, how many whole beds (see supper.ts). */
  table: number;
  fed: number;
  /** A train has hit it, and will not again before this tick. */
  struck: number;
  /** Ticks it still has to run from the sheepdog (see dog.ts). */
  herd: number;
  /** It is running for the hedge with the golden egg (see golden.ts). */
  gold: boolean;
  /** A goat who has had her hay, or a cuckoo who has laid. Neither does it twice. */
  sated: boolean;
  /** It has the lost chick on its back (see chick.ts). */
  chick: boolean;
  /** What the trophy has done to it, or how long there is of that still to go. What it means hangs on which trophy it is (see trophies.ts). */
  token: number;
  /** Dressed as a hen, whom no bird aims at, and too surprised at having lost the costume to move until this tick (see disguise.ts). */
  hen: boolean;
  caught: number;
  /** Staring at Percy's tail until this tick, and how far across the yard he is (see peacock.ts). */
  gazeUntil: number;
  gazeAt: number;
  /** Easier to hurt until this tick for having seen it, by this share. */
  aweUntil: number;
  awe: number;
  /** In a daze, and slow, until this tick. */
  dazeUntil: number;
  /** It has seen it, and will not look again before this tick. */
  seenUntil: number;
  /** It has stopped for the full show, which it does once. */
  gala: boolean;
}

/** Where a raider was seen off, and is sitting until a tick, in case a rat king comes by. `id` is the one it had. */
export interface Fallen extends Point {
  id: number;
  kind: RaiderId;
  round: number;
  lane: number;
  d: number;
  face: 1 | -1;
  until: number;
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
  /** What it will have left of its life when it meets a tree, if there is one in its way. */
  stop?: number;
  dmg: number;
  pierce: number;
  /** The raiders it has hit already. */
  hit: number[];
  skips: number;
  lob: Lob | null;
  s: Stats;
}

/** One of Hector's pumpkins, on its way down the path (see pumpkins.ts). */
export interface Pumpkin extends Point {
  id: number;
  /** The Hector who rolled it. */
  from: number;
  /** The path it is on, how far along, which way it is going, and how much further it goes and how far it has come. */
  lane: number;
  d: number;
  way: 1 | -1;
  left: number;
  came: number;
  /** Where he stood from the place it came on to the path at, and the ticks since it left him. */
  ox: number;
  oy: number;
  t: number;
  /** How far round it has turned. */
  spin: number;
  big: boolean;
  /** The raiders it has hit on its way this way. */
  hit: number[];
  s: Stats;
}

/** A loaded corn cart on its way to the henhouse (see cart.ts). */
export interface Cart extends Point {
  /** The round it came with, the path it is on, how far along, and how far it moved this tick. */
  round: number;
  lane: number;
  d: number;
  v: number;
  face: 1 | -1;
  /** Corn on it now, and when it set out. */
  load: number;
  full: number;
}

/** A lost chick on her way down the path (see chick.ts). */
export interface LostChick extends Point {
  /** The round she came with, the path she is on, how far along, and how far she moved this tick. */
  round: number;
  lane: number;
  d: number;
  v: number;
  /** How far to the side of the path she is, just after she has been put down. */
  ox: number;
  oy: number;
  face: 1 | -1;
  /** Skipping is for when there is nobody left to run from. Home, she hops about by the door for a moment. */
  doing: "walk" | "look" | "run" | "skip" | "held" | "home";
  /** Ticks she has been doing it. */
  t: number;
  /** How far along she stops to look at something next. */
  next: number;
  /** The raider who has her, or 0, and the tick from which she can be picked up again. */
  by: number;
  safe: number;
}

/** Something that happened, for the sounds and the sparks. */
export type GameEvent =
  | { t: "throw"; kind: ShotKind }
  | { t: "hit"; kind: ShotKind; x: number; y: number }
  | { t: "clang" | "up" | "lay" | "bite" | "honk" | "nip" | "swoop"; x: number; y: number }
  | { t: "off"; x: number; y: number; kind: RaiderId; corn: number }
  | { t: "in"; kind: RaiderId; eggs: number }
  | { t: "grab" | "saved" | "fled"; x: number; y: number; eggs: number }
  | { t: "burst"; x: number; y: number }
  /** A throw met a tree, and the river came up. */
  | { t: "leaves"; x: number; y: number }
  | { t: "rain" }
  /** A raccoon has taken a bird from her place, or she is back in it. */
  | { t: "snatched" | "returned"; x: number; y: number; kind: FlockId }
  /** He got away with her, and this much corn came back. */
  | { t: "taken"; x: number; y: number; kind: FlockId; corn: number }
  /** A rat king has lifted his spoon, or banged his lid and got `n` raiders up. */
  | { t: "spoon"; x: number; y: number }
  | { t: "roused"; x: number; y: number; r: number; n: number }
  | { t: "boom"; x: number; y: number; r: number; big: boolean }
  | { t: "land" | "crow" | "swat"; x: number; y: number; r: number }
  /** A boar has shaken a tree's apples down. */
  | { t: "shed"; x: number; y: number; r: number }
  /** The other last bosses, as each starts on its trick, and what comes of it. */
  | { t: "paw" | "gnaw" | "dam" | "bay" | "freeze" | "dive"; x: number; y: number }
  | { t: "corn"; x: number; y: number; n: number }
  | { t: "gone"; x: number; y: number; kind: FlockId }
  /** `mid` is the middle of how far it goes, if the wind has pushed that away from her. */
  | { t: "trick"; x: number; y: number; r: number; kind: FlockId; mid?: Point }
  | { t: "spared"; x: number; y: number; n: number }
  /** The corn cart is home, with this much on it; or somebody has had a mouthful; or there is none left. */
  | { t: "cart"; x: number; y: number; n: number }
  | { t: "nibble" | "emptied"; x: number; y: number }
  /** `early` is the corn for sending it on top of another, if it was. */
  | { t: "round"; n: number; boss: boolean; early?: number }
  | { t: "held"; n: number; bonus: number }
  /** Two birds have become friends, halfway between them, and one has had something to eat from the other. */
  | { t: "friends" | "fed"; x: number; y: number }
  /** Somebody has been knocked off a beam, or has sprung from one or on to one, and has landed. */
  | { t: "tumble" | "spring" | "thud"; x: number; y: number }
  /** A hedgehog has rolled up, or been knocked over on to his back. */
  | { t: "curled" | "tipped"; x: number; y: number }
  /** A rook has helped herself to corn, or it is back in the store, or she has got away with it. */
  | { t: "pinched" | "repaid" | "flown"; x: number; y: number; n: number }
  /** There is something on the stall to pick from. */
  | { t: "market" }
  /** An egg has been put under a bird, and somebody has come out of it. */
  | { t: "sat"; x: number; y: number }
  | { t: "hatched"; x: number; y: number; kind: FlockId }
  /** A bird has earned another star, which makes this many. */
  | { t: "star"; x: number; y: number; n: number }
  /** The heron has jabbed at the water, and got a Puddles. The moth has left the path, and put a lantern out. A lynx has lost her twin. */
  | { t: "jab" | "dunk" | "flit" | "dim" | "howl"; x: number; y: number }
  | { t: "dash" | "won" | "lost" }
  /** The gate has been swung, or butted, or it has had enough and fallen open, or it is fit to be shut again. */
  | { t: "swing" | "butt" | "worn" | "rested"; x: number; y: number }
  /** A plant has been eaten, and then the last one in a bed. Burdock has had a whole bed to himself. */
  | { t: "munch" | "bare" | "gobbled"; x: number; y: number }
  /** A dare has been held, for this much corn, or is lost. */
  | { t: "dared"; won: boolean; n: number }
  /** A train is about to come, has got to a crossing, and has hit somebody. */
  | { t: "whistle" | "rattle" | "struck"; x: number; y: number }
  /** The sheepdog has got to where she was sent, and somebody is there. */
  | { t: "bark"; x: number; y: number }
  /** The golden egg has been taken, or won back, or is gone for good. */
  | { t: "goldOut" | "goldBack" | "goldGone"; x: number; y: number }
  /** It is still there after a round, and has paid this much. */
  | { t: "goldPaid"; n: number }
  /** A ferret has gone down a burrow, or is up out of the other end. */
  | { t: "burrowed" | "surfaced"; x: number; y: number }
  /** A goat has had a mouthful of hay, or the last of a bale. */
  | { t: "chewed" | "eaten"; x: number; y: number }
  /** A bird has been left with a cuckoo's egg, or it has been taken off her. */
  | { t: "cuckooed" | "relieved"; x: number; y: number }
  /** Hector has set a pumpkin rolling, it has bowled into somebody, and it has gone to bits. */
  | { t: "roll" | "bowl" | "splat"; x: number; y: number; big: boolean }
  /** Wren has hopped on to another bird. */
  | { t: "hop"; x: number; y: number }
  /** The lost chick has been picked up, or put down again, or carried off through the hedge. */
  | { t: "caught" | "letGo" | "lostAgain"; x: number; y: number }
  /** She is home, with this much corn, or none if she has joined the flock. */
  | { t: "chickHome"; x: number; y: number; n: number }
  /** Lightning has struck the scarecrow, or the hills if there is none to `hit`. */
  | { t: "bolt"; x: number; y: number; hit: boolean }
  /** What a trophy has done to somebody: tripped over the log, been blown back, or found the door on the latch. */
  | { t: "tripped" | "puffed" | "rattled"; x: number; y: number }
  /** A raider has lost his costume, for this much corn if it was the player who pulled it off. */
  | { t: "unmasked"; x: number; y: number; n: number }
  /** Percy has put his tail up. */
  | { t: "fan"; x: number; y: number; r: number };

/** The gate at a fork (see gate.ts). */
export interface Gate {
  /** The path it is open to: 0 for the short way and 1 for the long one. */
  way: number;
  /** How many more raiders it can turn from the short way. */
  left: number;
  /** It has fallen open, and has to be quite rested before it can be shut. */
  worn: boolean;
  /** Ticks until it can be moved again, after it has been butted. */
  stuck: number;
}

/** A raider still behind the hedge: when it comes out, the round it belongs to, and the path it takes. */
export interface Coming {
  kind: RaiderId;
  at: number;
  round: number;
  lane: number;
  /** It is dressed as a hen. */
  hen?: boolean;
}

/** What a yard can be won with (see honours.ts), and the handicaps it can be played under. */
export type MedalId = "held" | "eggs" | "goldie" | "few" | "hurry" | "golden";
export type RuleId = "lean" | "swift" | "keeps" | "pairs" | "notricks" | "nostop";

/** What there is to be dared to do (see dares.ts). */
export type DareId = "tricks" | "line" | "rush" | "tough" | "clock" | "both" | "sleep" | "murk";

export interface Dare {
  id: DareId;
  /** The round it is for, and the last one it goes on through. */
  round: number;
  last: number;
  /** Corn for holding it. */
  pay: number;
  /** On offer; taken, and good so far; or lost, though the round is not over. */
  state: "open" | "taken" | "lost";
  /** Whoever is to sleep. */
  kind: FlockId | null;
  /** How far from the henhouse the line across the path is. */
  line: number;
  /** The seconds there are for it, and the tick they are up. */
  secs: number;
  by: number;
}

/** What can be had on market day (see market.ts). */
export type PerkId =
  | "faces" | "red" | "blue" | "money" | "door" | "hurry"
  | "hay" | "mud" | "elbow" | "friends" | "warm"
  | "honey" | "bounce" | "light"
  | "twice" | "encore" | "tom" | "nests";

/** What the last bosses leave behind them, for whoever holds their yards (see trophies.ts). */
export type TrophyId = "claw" | "fish" | "dust" | "mittens" | "tusk" | "log" | "scarf" | "bell" | "latch" | "carrot" | "feather" | "whistle" | "spyglass";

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
  /** Raiders seen off not long ago, the oldest first. See ratking.ts. */
  fallen: Fallen[];
  shots: Shot[];
  /** Raiders still to come, and when, from every round that has been sent. */
  queue: Coming[];
  nextId: number;
  /** What the market has on offer hangs on this. */
  seed: number;
  seenOff: number;
  /** The last round to have been sent. It is ahead of `round` while there are raiders about, and further ahead if some were sent early. */
  sent: number;
  /** The corn cart, while there is one on the path. */
  cart: Cart | null;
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
  /** What has been picked on market days, how many markets are still to be had, and what is on the stall now. */
  perks: PerkId[];
  owed: number;
  offer: PerkId[];
  /** The kinds of bird that have ever been put down. */
  had: FlockId[];
  /** The braziers standing, in a winter yard. */
  braziers: Brazier[];
  /** The tick a beaver's dam breaks, and what of the path a white wolf has frozen. */
  dam: number;
  glaze: Glaze[];
  /** The gate, in a yard where the path forks. */
  gate: Gate | null;
  /** What sort of a game this is. A season is played in yards like any other. */
  way: Way;
  /** Which leg of a season this is (see season.ts), or null if it is a game by itself. */
  season: Season | null;
  /** The bird who came along from the leg before, until she is put down. */
  guest: Bird | null;
  /** Eggs that have ever been put under a hen, and who has hatched and is waiting to be put down for nothing. */
  sat: number;
  gift: FlockId | null;
  /** The scarecrow, in any yard with room for him. */
  scarecrow: Scarecrow | null;
  /** How many plants are left in each vegetable bed, in the order the yard has them. */
  beds: number[];
  /** The dare there is, those there have been since they last began again, and how many have been held. */
  dare: Dare | null;
  dared: DareId[];
  dares: number;
  /** How the last raiders got on, for a dare to go by: how near the henhouse any but a boss came, the tick the last was out of the hedge, and how many they were about for after that. */
  lately: { left: number; out: number; took: number };
  /** The fences that are up in an open field, by number (see openfield.ts). */
  fences: number[];
  /** What else has been put down in one, and how the gate there is, if that is part of it: open or shut, and the ticks until it can be swung again (see wicket.ts). */
  kit: Laid[];
  wicket: { open: boolean; rest: number };
  /** Ticks into the railway's timetable, which goes round and round for as long as there is a round out. 0 where there is no railway. */
  train: number;
  /** Which puzzle this is, if it is one (see puzzles.ts). */
  puzzle: Puzzling | null;
  /** The sheepdog. Ask for her through `dogOf`, as she is not in every sort of game. */
  dog: Sheepdog | null;
  /** The golden egg is in the henhouse. It is not one of `eggs`. Ask `goldIs` in golden.ts, as not every game has one. */
  golden: boolean;
  /** The mouthfuls that goats have had out of each hay bale since the yard was last quiet, in the order the yard has them (see hay.ts). */
  hay: number[];
  /** Hector's pumpkins, while they roll. */
  pumpkins: Pumpkin[];
  /** This is a field that a friend laid out (see swap.ts), and how many rounds they held of it. */
  rival: { round: number } | null;
  /** The lost chick, while there is one on the path. */
  chick: LostChick | null;
  /** Ticks since a storm blew up, or 0 without one (see storm.ts). */
  storm: number;
  /** The trophy that was brought along, if there is one (see trophies.ts), and how many times it has done its thing for the last round it did it in. */
  trophy: TrophyId | null;
  did: { round: number; times: number };
  /** Two players on the same side, or null if there is only the one. */
  team: Team | null;
  events: GameEvent[];
}

/** A yard to be held, or one of the other things there are to play. Only a yard has a record, medals and handicaps to win it under. */
export type Way = "yard" | "puzzle" | "fox" | "field" | "rush" | "duel" | "team";

/** The yards of a season in the order they come, and which of them it has got to, counted from 0. */
export interface Season {
  route: number[];
  leg: number;
}

/** One of two players: Red is 0, and Blue is 1. */
export type Side = 0 | 1;

/** Two players on the same side (see team.ts). */
export interface Team {
  /** Whose hand is up. `corn` is theirs, and `other` is what the other one has (see purse.ts). */
  hand: Side;
  other: number;
  /** Who gets the next odd grain. */
  odd: Side;
  /** The kinds of bird that are Red's, and those that are Blue's. */
  flocks: [FlockId[], FlockId[]];
  /** Raiders seen off by the birds of each. */
  off: [number, number];
}

/** What a puzzle keeps count of: which it is, the birds still to be put down for nothing, and those who were there from the start, who stay where they are. */
export interface Puzzling {
  id: string;
  hand: FlockId[];
  fixed: number[];
}

/** Where a bird would go if she were put down here, and why not if she cannot. */
export interface Spot extends Point {
  ok: boolean;
  lane: number;
  d: number;
  why: string;
}
