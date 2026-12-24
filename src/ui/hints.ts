import type { Bird, FlockId, Game } from "../game/types";
import { FLOCK, himOrHer } from "../game/flock";
import { SIT_FOR, canSit } from "../game/hatch";
import { eggsOut } from "../game/mischief";
import { earlyCorn, latestRound } from "../game/overlap";
import { cryFor } from "../game/raccoon";
import { RAIDERS } from "../game/raiders";
import { kingAbout } from "../game/ratking";
import { atRisk, rainsNext } from "../game/river";
import { warnings } from "../game/scout";
import { YARDS } from "../game/yards";
import { FIRE, type Held } from "./Brazier";

// The one line of help along the bottom of the yard: whatever matters most just now.

const WHERE = { path: "on the path", water: "on the water", grass: "on the grass" };

interface Hands {
  placing: Held | null;
  /** The bird in hand is being moved, and was not bought. */
  moving: boolean;
  /** The card the mouse is over. */
  hovered: FlockId | null;
  /** The next round has been tapped once, to be sent early. */
  armed: boolean;
  /** Rounds send themselves. */
  auto: boolean;
  /** The kinds of raider met before. */
  met: readonly string[];
  /** The bird whose panel is open. */
  picked?: Bird;
}

/** What to say about sending the next round on top of this one. */
function earlyHint(g: Game, met: readonly string[]): string {
  const trouble = warnings(g, met, new Set()).find((w) => w.wait);
  const them = trouble && RAIDERS[trouble.kind];
  const look = them ? ` Look out for ${them.boss ? `${them.name}: you have nobody for him` : `${them.name.toLowerCase()}s: you have nobody for them`}.` : "";
  return `Round ${latestRound(g) + 1} on top of what is here, for ${earlyCorn(g)} corn.${look}${atRisk(g).length ? " It will rain, and the bank will flood." : ""}`;
}

export function hintFor(g: Game, { placing, moving, hovered, armed, auto, met, picked }: Hands): string {
  if (placing === FIRE) return "Put it on the grass, near the ice.";
  const kind = placing ?? hovered;
  if (kind && moving) return `Put ${himOrHer(kind)} down anywhere dry. It costs nothing.`;
  if (kind) return `${FLOCK[kind].name}: ${FLOCK[kind].tip}${placing ? ` Put ${himOrHer(kind)} ${WHERE[FLOCK[kind].ground]}.` : ""}`;
  const busy = g.phase === "wave";
  if (busy && armed) return earlyHint(g, met);
  if (g.round === 0 && g.phase === "build")
    return g.towers.length ? "Press Send them when you are ready. Tap a chicken to upgrade her." : `Pick a chicken on the right, then put her down beside the path. ${YARDS[g.map].tip ?? ""}`;
  const stolen = busy && eggsOut(g);
  const lastEgg = stolen && g.eggs <= 0;
  if (busy && cryFor(g) && !lastEgg) return cryFor(g);
  if (lastEgg) return "A stoat has your last egg! If it gets back to the hedge, that is the end.";
  if (stolen) return "A stoat has an egg. See it off before it gets back to the hedge.";
  if (rainsNext(g) && (!busy || auto)) return atRisk(g).length ? "Rain next round. Tap the birds on the marked bank to move them." : "Rain next round. The marked bank will flood.";
  if (busy && kingAbout(g)) return "The rat king gets raiders up again. See him off first.";
  if (picked?.sits) return "She throws at half speed until the egg hatches.";
  // Only until it has been done once.
  if (picked && !g.sat && canSit(g, picked)) return `Give her an egg to sit on, and in ${SIT_FOR} rounds a free bird hatches.`;
  return "";
}
