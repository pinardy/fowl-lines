import type { Bird, FlockId, Game } from "../game/types";
import { isReady, minds } from "../game/dog";
import { FLOCK, himOrHer } from "../game/flock";
import { isBroody } from "../game/cuckoo";
import { forkOf } from "../game/fork";
import { SIT_FOR, canSit } from "../game/hatch";
import { GOLD_PAYS, goldIs, goldThief } from "../game/golden";
import { halved } from "../game/honours";
import { eggsOut } from "../game/mischief";
import { ownerOf } from "../game/purse";
import { earlyCorn, latestRound } from "../game/overlap";
import { cryFor } from "../game/raccoon";
import { RAIDERS } from "../game/raiders";
import { kingAbout } from "../game/ratking";
import { atRisk, damNext, rainsNext } from "../game/river";
import { warnings } from "../game/scout";
import { stormsNext } from "../game/storm";
import { windOf } from "../game/wind";
import { YARDS, pathOf, toHenhouse } from "../game/yards";
import { FIRE, type Held } from "./Brazier";
import type { Tool } from "./Fences";
import { STRAWMAN } from "./Scarecrow";

// The one line of help along the bottom of the yard: whatever matters most just now.

const WHERE = { path: "on the path", water: "on the water", grass: "on the grass", back: "on another bird" };

/** The round by which nobody needs telling what the ring round the gate means. */
const LEARNT = 5;
/** And what the wind does. */
const WINDY = 3;
/** How much of the path is left when it is time to hear about the dog. */
const FAR_IN = 0.6;

interface Hands {
  placing: Held | null;
  /** The bird in hand is being moved, and was not bought. */
  moving: boolean;
  /** The tray is open, in an open field, and what is in hand out of it. */
  fencing?: Tool | false;
  /** The card the mouse is over. */
  hovered: FlockId | null;
  /** The next round has been tapped once, to be sent early. */
  armed: boolean;
  /** Rounds send themselves. */
  auto: boolean;
  /** What the golden egg is for has been said. */
  gilded: boolean;
  /** The kinds of raider met before. */
  met: readonly string[];
  /** The bird whose panel is open. */
  picked?: Bird;
  /** The sheepdog has been sent somewhere before. */
  sentDog?: boolean;
}

/** What to say about sending the next round on top of this one. */
function earlyHint(g: Game, met: readonly string[]): string {
  const trouble = warnings(g, met, new Set()).find((w) => w.wait);
  const them = trouble && RAIDERS[trouble.kind];
  const look = them ? ` Look out for ${them.boss ? `${them.name}: you have nobody ready` : `${them.name.toLowerCase()}s: you have nobody for them`}.` : "";
  return `Round ${latestRound(g) + 1} on top of what is here, for ${earlyCorn(g)} corn.${look}${atRisk(g).length ? ` ${rainsNext(g) ? "It will rain" : "Brook is coming"}, and the bank will flood.` : ""}`;
}

export function hintFor(g: Game, { placing, moving, fencing, hovered, armed, auto, gilded, met, picked, sentDog = true }: Hands): string {
  if (placing === FIRE) return "Put it on the grass, near the ice.";
  if (placing === STRAWMAN && stormsNext(g)) return "Lightning stuns whoever is in his ring. Put him where they go by.";
  if (placing === STRAWMAN && g.beds.length) return "Put him by a bed, and nobody eats from it.";
  if (placing === STRAWMAN) return "Put him on the grass, near the path.";
  const kind = placing ?? hovered;
  if (fencing && !kind) return g.fences.length || fencing !== "fence" ? "" : "Draw fences on the grass. Raiders have to go round them.";
  if (kind && moving && FLOCK[kind].ground === "back") return `Put ${himOrHer(kind)} on another bird. It costs nothing.`;
  if (kind && moving && g.way === "field") return `Put ${himOrHer(kind)} down anywhere${FLOCK[kind].ground === "path" ? " on the path" : ""}. It costs nothing.`;
  if (kind && moving) return `Put ${himOrHer(kind)} down anywhere dry. It costs nothing.`;
  if (kind) return `${FLOCK[kind].name}: ${FLOCK[kind].tip}${placing ? ` Put ${himOrHer(kind)} ${WHERE[FLOCK[kind].ground]}.` : ""}`;
  const busy = g.phase === "wave";
  if (busy && armed) return earlyHint(g, met);
  if (g.team && g.round === 0 && !busy && new Set(g.towers.map((b) => ownerOf(g.team!, b.kind))).size < 2) return "Tap your own corn, then pick a bird.";
  // By the second yard of a season they know how it goes, and the rain does not keep to every fourth round there.
  if (g.round === 0 && g.phase === "build" && g.season?.leg) return (!YARDS[g.map].river && YARDS[g.map].tip) || "";
  if (g.round === 0 && g.phase === "build")
    return g.towers.length ? "Press Send them when you are ready. Tap a chicken to upgrade her." : `Pick a chicken on the right, then put her down beside the path. ${YARDS[g.map].tip ?? ""}`;
  if (!gilded && !busy && g.round > 0 && goldIs(g) === "home") return `Your golden egg pays ${halved(g, GOLD_PAYS)} corn a round, until a thief gets it.`;
  if (g.way === "field" && g.round === 3 && !busy) return "Magpies next. What flies goes straight over the fences.";
  const stolen = busy && eggsOut(g);
  const lastEgg = stolen && g.eggs <= 0;
  if (busy && cryFor(g) && !lastEgg) return cryFor(g);
  if (lastEgg) return "A stoat has your last egg! If it gets away, that is the end.";
  if (goldThief(g)) return "Your golden egg! See the thief off before it gets away.";
  if (stolen) return "A stoat has an egg. See it off before it gets away.";
  if (rainsNext(g) && (!busy || auto)) return atRisk(g).length ? "Rain next round. Tap the birds on the marked bank to move them." : "Rain next round. The marked bank will flood.";
  if (damNext(g) && (!busy || auto)) return atRisk(g).length ? "Brook dams the river next. Tap the birds on the marked bank to move them." : "Brook dams the river next round. The marked bank will flood.";
  if (!busy && g.scarecrow && stormsNext(g)) return "Lightning strikes the scarecrow next round. Tap him to move him.";
  if (busy && g.gate && g.raiders.some((r) => r.kind === "billhook" && r.d < forkOf(g.map)!.at)) return "Billhook will butt the gate the other way.";
  if (busy && g.raiders.some((r) => r.kind === "burdock" && r.goal >= 0)) return "The more Burdock eats, the faster he goes.";
  if (busy && g.towers.some((b) => isBroody(g, b))) return "Tap the cuckoo's egg, and your bird gets up again.";
  if (busy && g.gate?.worn && g.round < LEARNT) return "The gate is worn out. Shut it again when the ring is full.";
  if (busy && kingAbout(g)) return "The rat king gets raiders up again. See him off first.";
  if (!busy && windOf(g) && g.round < WINDY) return `The wind has turned. Throws go further ${windOf(g)} next round.`;
  if (picked?.sits) return "She throws at half speed until the egg hatches.";
  // Once somebody has got far enough to want herding, and only until it has been done once.
  if (busy && !sentDog && isReady(g) && g.raiders.some((r) => minds(g, r) && toHenhouse(g.map, r.lane, r.d) < pathOf(g.map, r.lane).length * FAR_IN)) return "Tap Bramble, then the path. She herds raiders back.";
  // Only until it has been done once.
  if (picked && !g.sat && canSit(g, picked)) return `Give her an egg to sit on, and in ${SIT_FOR} rounds a free bird hatches.`;
  return "";
}
