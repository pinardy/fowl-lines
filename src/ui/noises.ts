import type { FlockId, GameEvent } from "../game/types";
import { RAIDERS } from "../game/raiders";
import { play, type SfxName } from "../audio/sounds";

// What everything sounds like. The sounds themselves are made in audio/sounds.ts.

const lastPlayed: Partial<Record<SfxName, number>> = {};
/** Plays a sound, but not again within `gap` milliseconds. */
export function sound(name: SfxName, gap: number = 0) {
  const now = performance.now();
  if (gap && now - (lastPlayed[name] ?? 0) < gap) return;
  lastPlayed[name] = now;
  play(name);
}

/** What always sounds the same. A number is the gap to leave before the same sound again. */
const NOISES: Partial<Record<GameEvent["t"], readonly (SfxName | [SfxName, number])[]>> = {
  hit: [["splat", 110]],
  clang: [["guard", 90]],
  land: [["thump", 80]],
  leaves: [["flap", 160]],
  bite: [["peck", 120]],
  nip: [["peck", 120]],
  nibble: [["peck", 160]],
  honk: [["dizzy", 400]],
  swoop: [["wallop", 120]],
  crow: [["crow", 300]],
  corn: [["crate", 200]],
  lay: ["cheep"],
  sat: ["pick"],
  hatched: ["crack", "cheep", "bell3"],
  star: ["cheep"],
  up: ["crate"],
  friends: ["cheep"],
  gone: ["down"],
  spared: ["splat"],
  burst: ["dizzy"],
  dash: ["yip"],
  swat: ["wallop"],
  jab: ["swingHeavy"],
  dunk: ["splat", "down"],
  flit: ["flap"],
  dim: ["down"],
  howl: ["yip", "dizzy"],
  paw: ["dirt"],
  shed: ["wallop", "flap"],
  gnaw: ["peck"],
  dam: ["thump", "dirt"],
  bay: ["yip"],
  freeze: ["guard"],
  dive: ["splat", "down"],
  spoon: ["swingHeavy"],
  tumble: [["yip", 200]],
  spring: ["yip"],
  thud: [["thump", 80]],
  roused: ["wallop", "guard"],
  grab: ["yip"],
  fled: ["crack"],
  saved: ["cheep"],
  curled: [["guard", 90]],
  tipped: [["dizzy", 200]],
  pinched: [["flap", 100], "tick"],
  repaid: [["crate", 200]],
  flown: ["down"],
  snatched: ["yip", "dizzy"],
  returned: ["cheep", "pick"],
  taken: ["down"],
  cart: ["crate", "bell3"],
  emptied: ["down"],
  rain: ["dirt"],
  swing: ["swingHeavy"],
  worn: ["crack", "down"],
  rested: ["cheep"],
  butt: ["wallop", "guard"],
  munch: [["peck", 120]],
  bare: ["down"],
  gobbled: ["crack"],
  whistle: ["look"],
  rattle: ["roll"],
  struck: [["wallop", 120]],
  bark: ["yip"],
  goldOut: ["yip", "bell3"],
  goldBack: ["bell3", "cheep"],
  goldGone: ["crack", "down"],
  goldPaid: [["crate", 200]],
  burrowed: [["dirt", 120]],
  surfaced: [["dirt", 120], ["yip", 200]],
  chewed: [["peck", 160]],
  eaten: ["down"],
  cuckooed: ["dizzy"],
  relieved: ["pick", "cheep"],
  roll: [["roll", 200]],
  bowl: [["wallop", 110]],
  splat: [["splat", 110]],
  hop: ["cheep"],
  caught: ["yip", "cheep"],
  letGo: ["cheep", "pick"],
  lostAgain: ["down"],
  chickHome: ["cheep", "bell3"],
  bolt: ["thunder"],
  tripped: [["wallop", 160]],
  puffed: [["flap", 200]],
  rattled: [["guard", 300]],
  unmasked: ["yip", "flap"],
  fan: [["flap", 300]],
  held: ["bell"],
  won: ["win"],
  lost: ["lose"],
};

/** What each trick sounds like, if not like a throw. */
const TRICKS: Partial<Record<FlockId, SfxName>> = { henrietta: "splat", pip: "pick", dot: "look", clover: "splat", goldie: "bell3", rusty: "super", tom: "wallop", goose: "dizzy", owl: "look", turkey: "swingHeavy", wren: "pick", peacock: "bell3" };

/** Makes the noise for something that has happened, if there is one. The market's bell is rung as its sheet goes up. */
export function hear(e: GameEvent) {
  if (e.t === "throw") sound(e.kind === "boot" ? "swingHeavy" : "egg", 90);
  else if (e.t === "off") sound(RAIDERS[e.kind].boss ? "bigBoom" : "pop", 70);
  else if (e.t === "boom") sound(e.big ? "bigBoom" : "boom");
  else if (e.t === "trick") sound(TRICKS[e.kind] ?? "throw");
  else if (e.t === "in") {
    if (e.eggs) sound("crack");
  } else if (e.t === "dared") {
    sound(e.won ? "bell3" : "down");
    if (e.won) sound("crate");
  } else if (e.t === "round") {
    sound(e.boss ? "yip" : "round");
    if (e.early !== undefined) sound("crate");
  } else for (const noise of NOISES[e.t] ?? []) typeof noise === "string" ? sound(noise) : sound(...noise);
}
