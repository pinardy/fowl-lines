import type { FlockDef, FlockId, Stats, Up, Upgrade } from "./types";
import { BARN, CARROT, CREAM, CREAM_DEEP, INK, LEAF, STRAW, STRAW_DEEP } from "../palette";

// The flock: the birds, with their names and feathers, and two rosettes each to upgrade.

const step = (name: string, cost: number, blurb: string, apply: Upgrade["apply"]): Upgrade => ({ name, cost, blurb, apply });

export const FLOCK: Record<FlockId, FlockDef> = {
  henrietta: {
    id: "henrietta",
    name: "Henrietta",
    breed: "hen",
    role: "Eggs",
    size: 1,
    cost: 100,
    ground: "grass",
    shot: "egg",
    tip: "Throws eggs at one raider at a time.",
    blurb: "The backbone of any yard. Throws an egg at whatever is in reach, and does not miss often.",
    colors: { body: CREAM, belly: CREAM_DEEP, wing: "#f0e2c2", comb: BARN, beak: STRAW, leg: STRAW, tail: CREAM_DEEP, eye: INK },
    look: { comb: 1, wattle: 1, tail: "tuft" },
    base: { range: 135, rate: 1.05, dmg: 2, pierce: 1, speed: 540 },
    paths: [
      [
        step("Long throw", 70, "+25% range.", (s) => {
          s.range *= 1.25;
        }),
        step("Hard-boiled", 190, "Damage 2 → 4. Each egg hits 2 raiders. Double damage to buckets.", (s) => {
          s.dmg += 2;
          s.pierce += 1;
          s.bucket = 2;
        }),
        step("Double yolks", 1000, "Her eggs burst. Everything near a raider she hits is hit just as hard.", (s) => {
          s.splash = 48;
        }),
      ],
      [
        step("Quick wings", 90, "+35% throwing speed.", (s) => {
          s.rate *= 1.35;
        }),
        step("Three at once", 240, "Throws 3 eggs at a time instead of 1.", (s) => {
          s.shots = 3;
          s.spread = 0.2;
        }),
        step("One each", 1200, "Throws 5 eggs at a time instead of 3, each at a raider of its own.", (s) => {
          s.shots = 5;
          s.apart = 1;
        }),
      ],
    ],
  },
  pip: {
    id: "pip",
    name: "Pip",
    breed: "chick",
    role: "Rapid",
    size: 1,
    cost: 160,
    ground: "grass",
    shot: "egg",
    tip: "Short reach, very fast. Put her on a corner.",
    blurb: "Small, loud, everywhere. Three eggs for every one of Henrietta's, but she has to be close.",
    colors: { body: "#f8d976", belly: STRAW, wing: "#ecbd48", comb: "#ecbd48", beak: CARROT, leg: CARROT, tail: STRAW, eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
    base: { range: 92, rate: 3.2, dmg: 1, pierce: 1, speed: 560 },
    paths: [
      [
        step("Faster still", 120, "+33% throwing speed.", (s) => {
          s.rate *= 1.33;
        }),
        step("Blur", 300, "+50% throwing speed. Damage 1 → 2.", (s) => {
          s.rate *= 1.5;
          s.dmg += 1;
        }),
        step("Gets her eye in", 1300, "Each throw in a row at the same raider does 1 more damage, up to 8 more.", (s) => {
          s.focus = 8;
        }),
      ],
      [
        step("Sharp eyes", 80, "+25% range.", (s) => {
          s.range *= 1.25;
        }),
        step("Both wings", 260, "Throws 2 eggs at a time instead of 1.", (s) => {
          s.shots = 2;
          s.spread = 0.16;
        }),
        step("Bouncing eggs", 1100, "Each egg bounces on to 2 more raiders.", (s) => {
          s.skips = 2;
        }),
      ],
    ],
  },
  dot: {
    id: "dot",
    name: "Dot",
    breed: "hen",
    role: "Lantern",
    size: 1,
    cost: 140,
    ground: "grass",
    shot: "clod",
    tip: "Her lantern shows up moles. Her clods bring down birds.",
    blurb:
      "Speckled and unbothered. A mole in her lantern's light can be hit by everyone, and after dark the others see as far in it as they do by day. Her clods do little harm on the ground, but four times as much to anything in the air.",
    colors: { body: "#d6d0c8", belly: "#b9b2a9", wing: "#aaa39a", comb: "#cf5d4f", beak: STRAW, leg: STRAW, tail: "#aaa39a", eye: INK },
    look: { comb: 0.8, wattle: 0.8, tail: "tuft", spots: "#8d867e", lantern: true },
    base: { range: 150, rate: 0.95, dmg: 1, pierce: 1, speed: 520, flyer: 4 },
    paths: [
      [
        step("Bright wick", 90, "+33% range, for her lantern and her throws.", (s) => {
          s.range *= 1.33;
        }),
        step("Beacon", 280, "Chickens in her light get +20% range.", (s) => {
          s.beacon = 0.2;
        }),
        step("Lighthouse", 1400, "Her light and her throws reach the whole yard.", (s) => {
          s.range = 1300;
        }),
      ],
      [
        step("Heavy clods", 100, "Damage 1 → 2, and still 4 times that to flying raiders.", (s) => {
          s.dmg += 1;
        }),
        step("Hawk's bane", 260, "+50% throwing speed. Flying raiders she hits are grounded for 5 seconds.", (s) => {
          s.rate *= 1.5;
          s.ground = 5;
        }),
        step("Mud pies", 1200, "Damage 2 → 4. Her clods burst, and ground every flying raider they catch.", (s) => {
          s.dmg += 2;
          s.splash = 60;
        }),
      ],
    ],
  },
  clover: {
    id: "clover",
    name: "Clover",
    breed: "hen",
    role: "Honey",
    size: 1,
    cost: 170,
    ground: "grass",
    shot: "honey",
    tip: "Honey slows raiders to half speed.",
    blurb: "Keeper of the beehives. Her honey sticks feet, so raiders walk at half speed for a few seconds. It does nothing to what is flying.",
    colors: { body: "#7a5a3a", belly: "#e7b84a", wing: "#664a2f", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: "#e7b84a", eye: INK },
    look: { comb: 0.9, wattle: 0.9, tail: "tuft", spots: "#e7b84a" },
    base: { range: 125, rate: 0.85, dmg: 0, pierce: 1, speed: 460, slow: 0.5, slowFor: 3.5 },
    paths: [
      [
        step("Thick honey", 110, "Slows raiders by 67% instead of 50%, for 5 seconds instead of 3.5.", (s) => {
          s.slow = 0.67;
          s.slowFor = 5;
        }),
        step("Bees", 280, "Raiders stuck in honey take 2 damage every second.", (s) => {
          s.sting = 2;
        }),
        step("Swarm", 1500, "Bees do 6 damage every second instead of 2. When their raider is seen off, they go on to the next.", (s) => {
          s.sting = 6;
          s.swarm = 1;
        }),
      ],
      [
        step("Big pot", 130, "Honey splashes on every raider near where it lands, not just one.", (s) => {
          s.splash = 46;
        }),
        step("Sticky wings", 220, "+50% throwing speed. +20% range.", (s) => {
          s.rate *= 1.5;
          s.range *= 1.2;
        }),
        step("Set solid", 1300, "A raider with no honey on it stops dead for 1.5 seconds when hers lands.", (s) => {
          s.stun = 1.5;
        }),
      ],
    ],
  },
  goldie: {
    id: "goldie",
    name: "Goldie",
    breed: "hen",
    role: "Corn",
    size: 1,
    cost: 220,
    ground: "grass",
    shot: null,
    tip: "Scratches up corn while raiders are about.",
    blurb: "Throws nothing. Scratches up corn four times a round, which pays for everyone else. Put her out of the way.",
    colors: { body: "#e9b65a", belly: "#cf9840", wing: "#d9a44a", comb: BARN, beak: CARROT, leg: STRAW_DEEP, tail: "#cf9840", eye: INK },
    look: { comb: 1.1, wattle: 1.1, tail: "tuft" },
    base: { corn: 9 },
    paths: [
      [
        step("Good ground", 170, "14 corn per scratch instead of 9.", (s) => {
          s.corn += 5;
        }),
        step("Golden cobs", 420, "24 corn per scratch instead of 14.", (s) => {
          s.corn = 24;
        }),
        step("Corn-fed", 1800, "Shares it out. Chickens near her do 25% more damage.", (s) => {
          s.range = 140;
          s.feed = 0.25;
        }),
      ],
      [
        step("Early bird", 140, "+25 corn at the start of every round.", (s) => {
          s.early = 25;
        }),
        step("Broody", 380, "+1 egg for the henhouse at the end of every round, up to 30.", (s) => {
          s.lay = 1;
        }),
        step("Nest egg", 1600, "The first 4 eggs taken each round are her own, not the henhouse's.", (s) => {
          s.guard = 4;
        }),
      ],
    ],
  },
  puddles: {
    id: "puddles",
    name: "Puddles",
    breed: "hen",
    role: "Stones",
    size: 1,
    cost: 200,
    ground: "water",
    shot: "stone",
    tip: "Only goes on water. Stones skip on to two more raiders.",
    blurb: "The pond's own, and the only bird that can be put on water. Skims a stone that skips from one raider on to the next.",
    colors: { body: "#fbfaf4", belly: "#e9e4d4", wing: "#e3ddca", comb: "#e3ddca", beak: CARROT, leg: CARROT, tail: "#e3ddca", eye: INK },
    look: { comb: 0, wattle: 0, tail: "tuft" },
    base: { range: 165, rate: 1, dmg: 2, pierce: 1, speed: 560, skips: 2 },
    paths: [
      [
        step("Flat stones", 120, "Each stone skips to 4 more raiders instead of 2.", (s) => {
          s.skips += 2;
        }),
        step("Heavy stones", 300, "Damage 2 → 4. Double damage to buckets.", (s) => {
          s.dmg += 2;
          s.bucket = 2;
        }),
        step("Gathers pace", 1400, "Each stone skips to 8 raiders instead of 4, and does 2 more damage with every skip.", (s) => {
          s.skips += 4;
          s.gather = 2;
        }),
      ],
      [
        step("Quick flick", 110, "+40% throwing speed.", (s) => {
          s.rate *= 1.4;
        }),
        step("Long skim", 250, "+33% range. +25% throwing speed.", (s) => {
          s.range *= 1.33;
          s.rate *= 1.25;
        }),
        step("Bow wave", 1300, "Damage 2 → 4. Her stones push raiders back down the path.", (s) => {
          s.dmg += 2;
          s.knock = 10;
        }),
      ],
    ],
  },
  ziggy: {
    id: "ziggy",
    name: "Ziggy",
    breed: "rooster",
    role: "Quills",
    size: 1,
    cost: 260,
    ground: "grass",
    shot: "quill",
    tip: "Quills go through four raiders, buckets and all.",
    blurb:
      "Long reach, slow hands. A quill goes through four raiders in a line, and through a bucket as if it were not there. Stand him at the end of a straight.",
    colors: { body: "#f4efe6", belly: "#d9d2c5", wing: "#cfc8ba", comb: LEAF, beak: STRAW, leg: STRAW, tail: BARN, eye: INK },
    look: { comb: 2.6, wattle: 1.2, tail: "plume" },
    base: { range: 195, rate: 0.75, dmg: 3, pierce: 4, speed: 800 },
    paths: [
      [
        step("Barbed", 160, "Damage 3 → 5.", (s) => {
          s.dmg += 2;
        }),
        step("Clean through", 380, "Damage 5 → 8. Each quill hits 10 raiders instead of 4. +20% range.", (s) => {
          s.pierce = 10;
          s.dmg += 3;
          s.range *= 1.2;
        }),
        step("First impressions", 1800, "Triple damage to a raider nobody has hurt yet.", (s) => {
          s.fresh = 3;
        }),
      ],
      [
        step("Quick pluck", 150, "+40% throwing speed.", (s) => {
          s.rate *= 1.4;
        }),
        step("Fan of quills", 400, "Throws 3 quills at a time instead of 1.", (s) => {
          s.shots = 3;
          s.spread = 0.22;
        }),
        step("Pincushion", 2000, "Throws 11 quills at a time, in every direction.", (s) => {
          s.shots = 11;
          s.spread = (Math.PI * 2) / 11;
        }),
      ],
    ],
  },
  rusty: {
    id: "rusty",
    name: "Rusty",
    breed: "rooster",
    role: "Crow",
    size: 1,
    cost: 280,
    ground: "grass",
    shot: null,
    tip: "Crows raiders back down the path, and moles and hawks into reach.",
    blurb:
      "Throws nothing. His crow sends everything near him back down the path and leaves it blinking. It also frightens moles out of the ground and birds out of the air for a few seconds.",
    colors: { body: "#dd8d50", belly: "#bd6d38", wing: "#c47540", comb: BARN, beak: STRAW, leg: STRAW, tail: LEAF, eye: INK },
    look: { comb: 1.7, wattle: 1.5, tail: "plume" },
    base: { range: 115, every: 5.5, knock: 46, stun: 0.7, ground: 4 },
    paths: [
      [
        step("Big lungs", 140, "+33% range.", (s) => {
          s.range *= 1.33;
        }),
        step("Ear-splitting", 360, "The crow deals 6 damage and pushes raiders back 50% further.", (s) => {
          s.dmg = 6;
          s.knock += 24;
        }),
        step("Bloodcurdling", 1900, "Raiders who hear him take 50% more damage from everybody for 4 seconds.", (s) => {
          s.spook = 4;
        }),
      ],
      [
        step("Early riser", 160, "Crows every 3.7 seconds instead of 5.5.", (s) => {
          s.every *= 0.67;
        }),
        step("Rally", 340, "Chickens in his range throw 25% faster.", (s) => {
          s.rally = 0.25;
        }),
        step("Up with the lark", 1700, "Chickens in his range get their tricks back in half the time.", (s) => {
          s.brisk = 1;
        }),
      ],
    ],
  },
  duke: {
    id: "duke",
    name: "Duke",
    breed: "rooster",
    role: "Boot",
    size: 1.05,
    cost: 340,
    ground: "grass",
    shot: "boot",
    tip: "Lobs a boot that hits everything where it lands.",
    blurb:
      "Heavyweight of the hayloft. Lobs an old boot that hurts everything near where it lands, and knocks a bucket clean off. It cannot reach what is flying.",
    colors: { body: "#4b5670", belly: "#374058", wing: "#3a445e", comb: BARN, beak: STRAW, leg: STRAW_DEEP, tail: STRAW, eye: CREAM },
    look: { comb: 2, wattle: 1.8, tail: "plume" },
    base: { range: 155, rate: 0.5, dmg: 5, splash: 54, bucket: 3 },
    paths: [
      [
        step("Size twelve", 200, "+35% blast radius.", (s) => {
          s.splash *= 1.35;
        }),
        step("Steel toecap", 460, "Damage 5 → 11. Stuns raiders for 0.6 seconds.", (s) => {
          s.dmg += 6;
          s.stun = 0.6;
        }),
        step("Hobnails", 2400, "The boot bounces, and lands on two more lots of raiders.", (s) => {
          s.skips = 2;
        }),
      ],
      [
        step("Loose laces", 180, "+35% throwing speed.", (s) => {
          s.rate *= 1.35;
        }),
        step("The pair", 420, "+50% throwing speed. +20% range.", (s) => {
          s.rate *= 1.5;
          s.range *= 1.2;
        }),
        step("High kick", 2200, "Damage 5 → 9. His boots hit what is flying too, and ground it for 3 seconds.", (s) => {
          s.dmg += 4;
          s.high = 1;
          s.ground = 3;
        }),
      ],
    ],
  },
  tom: {
    id: "tom",
    name: "Tom",
    breed: "rooster",
    role: "Wall",
    size: 1.12,
    cost: 90,
    ground: "path",
    shot: null,
    tip: "Stands on the path. Raiders stop to eat him first.",
    blurb:
      "The biggest bird in the yard. Stands in the path, throws nothing, and takes a long time to eat. Everything stops behind him, which is where a boot ought to land. Moles go underneath.",
    colors: { body: "#6b4a34", belly: "#523624", wing: "#7d5a3f", comb: "#c23b3b", beak: "#c9a26b", leg: "#c26a6a", tail: "#8a6440", eye: INK },
    look: { comb: 0.7, wattle: 2.4, tail: "plume", spots: "#a58363" },
    base: { hp: 120 },
    paths: [
      [
        step("Thick feathers", 80, "+100% health.", (s) => {
          s.hp *= 2;
        }),
        step("Pecks back", 200, "Raiders take 3 damage for every bite. +25% health.", (s) => {
          s.thorns = 3;
          s.hp *= 1.25;
        }),
        step("Ruffled", 900, "Raiders take 10 damage for every bite instead of 3, and are shoved back down the path.", (s) => {
          s.thorns = 10;
          s.knock = 45;
        }),
      ],
      [
        step("Second wind", 100, "Back to full health at the start of every round.", (s) => {
          s.mend = 1;
        }),
        step("Immovable", 260, "4 times the health.", (s) => {
          s.hp *= 4;
        }),
        step("Not done yet", 1100, "Once a round, gets up again with full health when he has been eaten.", (s) => {
          s.lives = 1;
        }),
      ],
    ],
  },
  shelly: {
    id: "shelly",
    name: "Shelly",
    breed: "chick",
    role: "Mine",
    size: 1,
    cost: 30,
    ground: "path",
    shot: null,
    once: true,
    tip: "Digs into the path and goes off underfoot. Once.",
    blurb: "Digs into the path for a couple of seconds, then goes off under the first raider to step on her. Moles too. Cheap, and gone afterwards.",
    colors: { body: "#fbe9a6", belly: "#f3d67a", wing: "#efcc6c", comb: "#efcc6c", beak: CARROT, leg: CARROT, tail: "#f3d67a", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none", shell: true },
    base: { dmg: 14, splash: 62 },
    paths: null,
  },
  pepper: {
    id: "pepper",
    name: "Pepper",
    breed: "chick",
    role: "Blast",
    size: 1,
    cost: 120,
    ground: "grass",
    shot: null,
    once: true,
    tip: "Goes off at once and hits everything near her.",
    blurb:
      "Hatched in the chilli patch. Swells for a second, then goes off, and everything near her is hit: in the air, under the ground, bucket or no bucket. Once.",
    colors: { body: "#dc5038", belly: "#bd3d2b", wing: "#c5432f", comb: LEAF, beak: STRAW, leg: STRAW_DEEP, tail: "#bd3d2b", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
    base: { dmg: 32, splash: 118 },
    paths: null,
  },
  goose: {
    id: "goose",
    name: "Mabel",
    breed: "goose",
    role: "Chaser",
    size: 1,
    cost: 210,
    ground: "grass",
    shot: null,
    goes: true,
    tip: "Runs out and holds one raider by the leg.",
    blurb: "A goose. Runs out at one raider on foot, takes it by the leg and pecks until it is gone. The rest walk past.",
    colors: { body: "#f6f4ee", belly: "#cfd3d4", wing: "#8f9aa3", comb: "#6d7a86", beak: "#ef8a2f", leg: "#e07b28", tail: "#a9b2b8", eye: INK },
    look: { comb: 0, wattle: 0, tail: "tuft" },
    base: { range: 130, rate: 1.4, dmg: 2, speed: 165, grip: 0.35 },
    paths: [
      [
        step("Strong neck", 130, "Damage 2 → 4.", (s) => {
          s.dmg += 2;
        }),
        step("Good grip", 320, "Damage 4 → 8. Slows bosses by 60% instead of 35%.", (s) => {
          s.dmg += 4;
          s.grip = 0.6;
        }),
        step("Marching orders", 1500, "Damage 8 → 20. Hauls whoever she has back up the path.", (s) => {
          s.dmg += 12;
          s.haul = 22;
        }),
      ],
      [
        step("Big feet", 110, "Runs 40% faster. +25% range.", (s) => {
          s.speed *= 1.4;
          s.range *= 1.25;
        }),
        step("Wing-beat", 340, "Damage 2 → 4, to everybody on foot beside her.", (s) => {
          s.dmg += 2;
          s.splash = 46;
        }),
        step("Goslings", 1700, "Damage 4 → 8. Two goslings run out with her and hold a raider each.", (s) => {
          s.dmg += 4;
          s.brood = 2;
        }),
      ],
    ],
  },
  owl: {
    id: "owl",
    name: "Olive",
    breed: "owl",
    role: "Swoop",
    size: 1,
    cost: 400,
    ground: "grass",
    shot: null,
    goes: true,
    tip: "Swoops a long way and hits hard, most of all what flies.",
    blurb: "An owl. Swoops on one raider at a time from a long way off, and hits twice as hard if it flies. The dark is nothing to her.",
    colors: { body: "#8a6242", belly: "#e6cfa4", wing: "#6b4930", comb: "#6b4930", beak: STRAW, leg: STRAW_DEEP, tail: "#5b3d28", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
    base: { range: 230, rate: 0.42, dmg: 12, speed: 420, flyer: 2 },
    paths: [
      [
        step("Sharp talons", 240, "Damage 12 → 20.", (s) => {
          s.dmg += 8;
        }),
        step("Up and away", 480, "Damage 20 → 38. Carries raiders back up the path.", (s) => {
          s.dmg += 18;
          s.knock = 60;
        }),
        step("Withering look", 2200, "Swoops twice as often. Whoever she leaves with under half their health gives up, bosses aside.", (s) => {
          s.rate *= 2;
          s.daunt = 0.5;
        }),
      ],
      [
        step("Soft feathers", 200, "Swoops 40% more often.", (s) => {
          s.rate *= 1.4;
        }),
        step("Two at a time", 460, "Hits a second raider on each swoop. +15% range.", (s) => {
          s.calls = 1;
          s.range *= 1.15;
        }),
        step("Doing the rounds", 2200, "Hits 4 raiders on each swoop instead of 2, and grounds flyers for 3 seconds.", (s) => {
          s.calls = 3;
          s.ground = 3;
        }),
      ],
    ],
  },
  turkey: {
    id: "turkey",
    name: "Hector",
    breed: "turkey",
    role: "Pumpkins",
    size: 1.08,
    cost: 360,
    ground: "grass",
    shot: null,
    tip: "Rolls pumpkins down the path. Likes a long straight.",
    blurb: "A turkey. Rolls a pumpkin down the path that hits everybody on foot, until it comes to a corner.",
    colors: { body: "#6f4028", belly: "#532d1d", wing: "#8a5a36", comb: "#c8433a", beak: "#e8c27a", leg: "#c98a5e", tail: "#8f4a2a", eye: INK },
    look: { comb: 0, wattle: 2, tail: "none" },
    base: { range: 270, every: 4, dmg: 9, bucket: 2, speed: 170 },
    paths: [
      [
        step("Prize pumpkins", 220, "Damage 9 → 15.", (s) => {
          s.dmg += 6;
        }),
        step("Skittles", 480, "Damage 15 → 32. Buckets fly off.", (s) => {
          s.dmg += 17;
          s.bucket = 4;
        }),
        step("Bowled over", 2300, "Damage 32 → 64. Bowls raiders back down the path.", (s) => {
          s.dmg += 32;
          s.knock = 70;
        }),
      ],
      [
        step("Good shove", 200, "Pumpkins roll 40% further.", (s) => {
          s.range *= 1.4;
        }),
        step("Knows the way", 440, "Pumpkins follow the path round corners. Damage 9 → 15.", (s) => {
          s.bends = 1;
          s.dmg += 6;
        }),
        step("There and back", 2200, "Damage 15 → 25. Pumpkins roll back again, and hit everybody twice.", (s) => {
          s.dmg += 10;
          s.again = 1;
        }),
      ],
    ],
  },
  wren: {
    id: "wren",
    name: "Wren",
    breed: "wren",
    role: "Rider",
    size: 1,
    cost: 170,
    ground: "back",
    shot: null,
    tip: "Makes the bird she sits on quicker.",
    blurb: "The smallest bird in the yard. Sits on somebody's back and makes them 30% quicker.",
    colors: { body: "#a9713f", belly: "#ecd9b4", wing: "#80502b", comb: "#80502b", beak: "#8a6a3c", leg: "#b5835a", tail: "#80502b", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
    base: { rally: 0.3 },
    paths: [
      [
        step("Giddy up", 130, "Her bird is 45% quicker instead of 30%.", (s) => {
          s.rally = 0.45;
        }),
        step("At a gallop", 340, "Her bird is 70% quicker instead of 45%.", (s) => {
          s.rally = 0.7;
        }),
        step("Hold on tight", 1900, "Her bird is twice as quick, and hits 25% harder.", (s) => {
          s.rally = 1;
          s.feed = 0.25;
        }),
      ],
      [
        step("Sharp eyes", 120, "Her bird reaches 15% further.", (s) => {
          s.beacon = 0.15;
        }),
        step("Steady now", 300, "Her bird is never dizzy, and reaches 30% further.", (s) => {
          s.nerve = 1;
          s.beacon = 0.3;
        }),
        step("Old tricks", 1200, "Her bird's trick is ready again in a third of the time.", (s) => {
          s.brisk = 2;
        }),
      ],
    ],
  },
  peacock: {
    id: "peacock",
    name: "Percy",
    breed: "peacock",
    role: "Showing off",
    size: 1,
    cost: 260,
    ground: "grass",
    shot: null,
    tip: "Raiders stop to stare at his tail, and are easier to hurt.",
    blurb: "A peacock. Throws nothing. Raiders stop to stare at his tail, and take 30% more damage from everybody else.",
    colors: { body: "#2f6fb5", belly: "#1f8a86", wing: "#d8b98a", comb: "#24508c", beak: "#e9dcc0", leg: "#b39a86", tail: "#2f8f63", eye: INK },
    look: { comb: 0, wattle: 0, tail: "none" },
    base: { range: 125, every: 7, stare: 1.4, awe: 0.3, linger: 2 },
    paths: [
      [
        step("Long train", 130, "+30% range.", (s) => {
          s.range *= 1.3;
        }),
        step("All eyes on him", 340, "Raiders stare for 2.4 seconds instead of 1.4.", (s) => {
          s.stare += 1;
        }),
        step("Starry-eyed", 1700, "They walk on in a daze: half speed for 4 seconds, and still easy to hurt.", (s) => {
          s.daze = 4;
        }),
      ],
      [
        step("Bright eyes", 150, "45% more damage instead of 30%.", (s) => {
          s.awe = 0.45;
        }),
        step("Dazzling", 380, "65% more damage instead of 45%, for 1 second longer.", (s) => {
          s.awe = 0.65;
          s.linger += 1;
        }),
        step("Showstopper", 1900, "Double damage instead of 65% more, and to bosses too.", (s) => {
          s.awe = 1;
          s.regal = 1;
        }),
      ],
    ],
  },
};

/** In the order they stand in the shop. */
export const FLOCK_ORDER: readonly FlockId[] = ["henrietta", "pip", "dot", "clover", "goldie", "puddles", "ziggy", "rusty", "duke", "tom", "shelly", "pepper", "goose", "owl", "turkey", "wren", "peacock"];

/** A bird who does nothing. Each one's own numbers go on top of this. */
export const PLAIN: Stats = {
  range: 0,
  rate: 0,
  dmg: 0,
  pierce: 1,
  shots: 1,
  spread: 0,
  speed: 0,
  splash: 0,
  slow: 0,
  slowFor: 0,
  sting: 0,
  skips: 0,
  flyer: 1,
  bucket: 1,
  stun: 0,
  knock: 0,
  every: 0,
  corn: 0,
  early: 0,
  lay: 0,
  hp: 0,
  thorns: 0,
  mend: 0,
  rally: 0,
  beacon: 0,
  ground: 0,
  apart: 0,
  focus: 0,
  gather: 0,
  fresh: 1,
  spook: 0,
  swarm: 0,
  high: 0,
  guard: 0,
  lives: 0,
  feed: 0,
  brisk: 0,
  haste: 0,
  burn: 0,
  treat: 0,
  grip: 0,
  haul: 0,
  brood: 0,
  calls: 0,
  daunt: 0,
  stars: 0,
  bends: 0,
  again: 0,
  nerve: 0,
  stare: 0,
  awe: 0,
  linger: 0,
  daze: 0,
  regal: 0,
  steady: 1,
};

/** What a bird can do with these upgrades, before her neighbours are counted. */
export function statsOf(kind: FlockId, up: Up): Stats {
  const def = FLOCK[kind];
  const stats = { ...PLAIN, ...def.base };
  if (def.paths) for (const path of [0, 1]) for (let i = 0; i < up[path]; i++) def.paths[path][i].apply(stats);
  return stats;
}

/** Steps to a path, and how many of them pin the rosette on. */
export const STEPS = 3;
export const PINNED = 2;

/** Whether the next step on a path can be bought: she can wear one rosette, and take only the first step of the other. */
export function canUpgrade(up: Up, path: number): boolean {
  const mine = up[path];
  const other = up[1 - path];
  return mine < STEPS && !(mine >= PINNED - 1 && other >= PINNED);
}

/** Whether she wears a rosette, of either colour. */
export const isPinned = (up: Up): boolean => up[0] >= PINNED || up[1] >= PINNED;

/** Seconds Shelly takes to dig in, and Pepper to go off. */
export const SHELLY_DIG = 2;
export const PEPPER_FUSE = 1;
/** Goldie's scratches in a round, and the seconds between them. */
export const SCRATCHES = 4;
export const SCRATCH_EVERY = 5;
/** The share of what was spent on a bird that comes back when she is sold. */
export const SELL_BACK = 0.7;

/** For whoever is talking about a bird. */
export const himOrHer = (kind: FlockId): "him" | "her" => (FLOCK[kind].breed === "rooster" || FLOCK[kind].breed === "turkey" || FLOCK[kind].breed === "peacock" ? "him" : "her");
