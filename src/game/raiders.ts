import type { RaiderDef, RaiderId } from "./types";

// What comes out of the hedge.

export const RAIDERS: Record<RaiderId, RaiderDef> = {
  fox: { id: "fox", name: "Fox", hp: 4, speed: 50, corn: 4, eggs: 1, bite: 4, girth: 17, blurb: "The ordinary sort. Plenty of them." },
  weasel: { id: "weasel", name: "Weasel", hp: 3, speed: 92, corn: 5, eggs: 1, bite: 3, girth: 15, blurb: "Not much to it, but twice as quick as a fox." },
  bucket: {
    id: "bucket",
    name: "Bucket fox",
    hp: 6,
    speed: 44,
    corn: 9,
    eggs: 2,
    bite: 4,
    girth: 17,
    blurb: "A fox with a bucket on. Eggs ring off the bucket until it falls off; quills go through it, and a boot knocks it flying.",
  },
  magpie: {
    id: "magpie",
    name: "Magpie",
    hp: 4,
    speed: 105,
    corn: 6,
    eggs: 1,
    bite: 2,
    flies: true,
    girth: 14,
    blurb: "Flies, and fast. Honey and boots cannot reach it.",
  },
  mole: {
    id: "mole",
    name: "Mole",
    hp: 9,
    speed: 40,
    corn: 9,
    eggs: 1,
    bite: 5,
    digs: true,
    girth: 16,
    blurb: "Tunnels. Nothing can aim at it until Dot's lantern or Rusty's crow shows it. Shelly and Pepper get it anyway.",
  },
  hawk: {
    id: "hawk",
    name: "Hawk",
    hp: 11,
    speed: 70,
    corn: 10,
    eggs: 2,
    bite: 6,
    flies: true,
    girth: 17,
    blurb: "Flies, and takes some stopping. Dot's clods do it four times the harm.",
  },
  badger: { id: "badger", name: "Badger", hp: 30, speed: 32, corn: 18, eggs: 3, bite: 10, girth: 20, blurb: "Slow, and very hard to put off." },
  wolf: { id: "wolf", name: "Wolf", hp: 46, speed: 58, corn: 25, eggs: 4, bite: 14, girth: 22, blurb: "As tough as a badger and quicker than a fox." },
  reynard: {
    id: "reynard",
    name: "Reynard",
    hp: 520,
    speed: 30,
    corn: 250,
    eggs: 10,
    bite: 40,
    boss: true,
    girth: 28,
    blurb: "An old fox who has been in more henhouses than you have. Crouches, then runs. Honey will not hold him when he does.",
  },
  bruin: {
    id: "bruin",
    name: "Bruin",
    hp: 1700,
    speed: 20,
    corn: 500,
    eggs: 99,
    bite: 150,
    boss: true,
    girth: 34,
    blurb: "The bear. Swats the birds nearest the path, and they see stars for a while. If he gets in, that is the end of the eggs.",
  },
};

/** In the order they are met. */
export const RAIDER_ORDER: readonly RaiderId[] = ["fox", "weasel", "bucket", "magpie", "mole", "hawk", "badger", "wolf", "reynard", "bruin"];

/** How much a bucket takes before it falls off, in the first rounds. */
export const BUCKET_HP = 8;
