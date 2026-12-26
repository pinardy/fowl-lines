import type { Bird, Coming, Game, Raider, RuleId } from "./types";
import { freshBeds } from "./beds";
import { daredTough } from "./dared";
import { newDog } from "./dog";
import { findTwin } from "./lynx";
import { freshGate } from "./gate";
import { BUCKET_HP, RAIDERS } from "./raiders";
import { toughIn } from "./legs";
import { HZ } from "./rounds";
import { newScarecrow } from "./scarecrow";
import { YARDS, pathOf, pointAt } from "./yards";

// How everything is when it is new: a game, a bird and a raider. Something added to a bird or a raider in types.ts has
// to be given a value here, and then old saved games have it as well (see revive.ts).

/** `seed` is what makes one game's market days different from the next one's. */
export function newGame(map: number, rules: readonly RuleId[] = [], seed: number = 1): Game {
  const yard = YARDS[map];
  return {
    map,
    tick: 0,
    corn: yard.corn,
    eggs: yard.eggs,
    round: 0,
    phase: "build",
    onward: false,
    towers: [],
    raiders: [],
    fallen: [],
    shots: [],
    queue: [],
    nextId: 1,
    seed,
    seenOff: 0,
    sent: 0,
    cart: null,
    rules: [...rules],
    eggsLost: 0,
    goldie: false,
    peak: 0,
    hurried: 0,
    watched: true,
    medals: [],
    perks: [],
    owed: 0,
    offer: [],
    had: [],
    braziers: [],
    dam: 0,
    glaze: [],
    gate: freshGate(map),
    way: "yard",
    season: null,
    guest: null,
    sat: 0,
    gift: null,
    scarecrow: newScarecrow(map),
    beds: freshBeds(map),
    dare: null,
    dared: [],
    dares: 0,
    lately: { left: 0, out: 0, took: 0 },
    fences: [],
    kit: [],
    wicket: { open: false, rest: 0 },
    train: 0,
    puzzle: null,
    dog: newDog(map),
    golden: true,
    hay: [],
    pumpkins: [],
    rival: null,
    chick: null,
    storm: 0,
    trophy: null,
    did: { round: 0, times: 0 },
    team: null,
    events: [],
  };
}

/** What every bird starts with. Whatever is missing from one in an old saved game is filled in from here too. */
export const NEW_BIRD: Omit<Bird, "id" | "kind" | "x" | "y" | "up" | "face" | "spent" | "s"> = {
  lane: 0,
  d: 0,
  aim: "first",
  cd: 20,
  act: 999,
  age: 0,
  hp: 1,
  stunUntil: 0,
  left: 0,
  rest: 0,
  power: 0,
  mark: 0,
  streak: 0,
  used: 0,
  friend: 0,
  encore: 0,
  out: null,
  tally: 0,
  dimUntil: 0,
  sits: 0,
  broody: 0,
  rider: null,
};

/** The same for a raider. */
export const NEW_RAIDER: Omit<Raider, "id" | "kind" | "round" | "x" | "y" | "hp" | "max" | "wait" | "stride"> = {
  lane: 0,
  d: 0,
  face: -1,
  bucket: 0,
  bucketMax: 0,
  slow: 0,
  slowUntil: 0,
  sting: 0,
  stunUntil: 0,
  shownUntil: 0,
  spookUntil: 0,
  swarm: 0,
  burnUntil: 0,
  burn: 0,
  lit: false,
  flash: 0,
  bite: -1,
  windup: 0,
  dash: 0,
  goal: -1,
  astray: 0,
  v: 0,
  loot: 0,
  shoved: 0,
  bird: null,
  risen: false,
  off: 0,
  lamp: 0,
  twin: 0,
  wild: false,
  soars: false,
  leap: null,
  curlUntil: 0,
  overUntil: 0,
  curls: 0,
  beak: 0,
  balk: 0,
  table: -1,
  fed: 0,
  struck: 0,
  swims: 0,
  herd: 0,
  gold: false,
  sated: false,
  chick: false,
  token: 0,
  hen: false,
  caught: 0,
  gazeUntil: 0,
  gazeAt: 0,
  aweUntil: 0,
  awe: 0,
  dazeUntil: 0,
  seenUntil: 0,
  gala: false,
};

/** Brings a raider out on to its path, at the hedge if it does not say. */
export function spawn(g: Game, { kind, round, lane, hen = false }: Omit<Coming, "at">, d: number = 0): Raider {
  const tough = toughIn(g, round, kind) * daredTough(g, round);
  const hp = Math.round(RAIDERS[kind].hp * tough);
  const bucket = kind === "bucket" ? Math.round(BUCKET_HP * tough) : 0;
  const { x, y } = pointAt(pathOf(g.map, lane), d);
  const id = g.nextId++;
  const r: Raider = {
    ...NEW_RAIDER,
    id,
    kind,
    round,
    lane,
    d,
    x,
    y,
    hp,
    max: hp,
    bucket,
    bucketMax: bucket,
    wait: kind === "reynard" ? 5 * HZ : 3 * HZ,
    stride: ((id + 1) * 1.7) % 6,
    hen,
  };
  g.raiders.push(r);
  findTwin(g, r);
  return r;
}
