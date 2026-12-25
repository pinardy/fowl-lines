import type { Game, Raider, RaiderId } from "./types";
import { JAB_REACH, heron } from "./heron";
import { lynx, lynxPace } from "./lynx";
import { moth, mothPace } from "./moth";
import { queenie } from "./queenie";
import { barnacle, barnaclePace } from "./barnacle";
import { beaver } from "./beaver";
import { boar } from "./boar";
import { cuckoo } from "./cuckoo";
import { ferretPace } from "./ferret";
import { billhook } from "./billhook";
import { burdock, burdockPace, startled } from "./burdock";
import { gale, galePace } from "./gale";
import { stoker, stokerPace } from "./stoker";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { feetOf } from "./state";
import { whitewolf } from "./whitewolf";

// What the bosses do on their way: Reynard crouches, then runs, and Bruin swats whoever is near him. The rest have a file each.

/** Reynard: how long he crouches, how long he runs, and the wait between runs. */
const CROUCH = Math.round(0.9 * HZ);
const DASH = Math.round(1.3 * HZ);
const DASH_EVERY = 7 * HZ;
/** Bruin: how long he draws his paw back, the wait between swats, how far one reaches, and how long it stuns for. */
const WINDUP = Math.round(1.2 * HZ);
const SWAT_EVERY = 8 * HZ;
export const SWAT_REACH = 135;
const SWAT_STUN = 4 * HZ;

function reynard(g: Game, r: Raider) {
  if (r.dash > 0) r.dash--;
  else if (r.windup > 0) {
    if (--r.windup > 0) return;
    r.dash = DASH;
    g.events.push({ t: "dash" });
  } else if (--r.wait <= 0) {
    r.windup = CROUCH;
    r.wait = DASH_EVERY;
  }
}

function bruin(g: Game, r: Raider) {
  const near = () =>
    g.towers.filter((b) => {
      const { x, y } = feetOf(b);
      return Math.hypot(x - r.x, y - r.y) <= SWAT_REACH;
    });
  if (r.windup > 0) {
    if (--r.windup > 0) return;
    for (const b of near()) {
      b.stunUntil = g.tick + SWAT_STUN;
      if (b.kind === "tom" && b.power <= 0) b.hp -= RAIDERS[r.kind].bite;
    }
    g.events.push({ t: "swat", x: r.x, y: r.y, r: SWAT_REACH });
  } else if (--r.wait <= 0) {
    const any = near().length > 0;
    if (any) r.windup = WINDUP;
    r.wait = any ? SWAT_EVERY : 20;
  }
}

/** What each of them does with a tick, unless he is seeing stars. */
export const BOSS_TURNS: Partial<Record<RaiderId, (g: Game, r: Raider) => void>> = {
  reynard,
  bruin,
  gale,
  stoker,
  barnacle,
  heron,
  moth,
  lynx,
  queenie,
  boar,
  beaver,
  whitewolf,
  billhook,
  burdock,
  // No boss, but she has a turn of her own like them.
  cuckoo,
};

/** Knocked out of whatever he was about to do. He has to work himself up to it all over again. */
function putOff(_: Game, r: Raider) {
  r.windup = r.dash = 0;
}

/** And what becomes of some of them while they are. The rest only wait until their heads clear. */
export const BOSS_DAZED: typeof BOSS_TURNS = {
  boar: putOff,
  whitewolf: putOff,
  burdock: startled,
  cuckoo: putOff,
};

/** What the pace of some of them is multiplied by, for what they are up to. */
export const BOSS_PACE: Partial<Record<RaiderId, (g: Game, r: Raider) => number>> = {
  gale: galePace,
  stoker: stokerPace,
  moth: mothPace,
  lynx: lynxPace,
  burdock: burdockPace,
  barnacle: barnaclePace,
  ferret: ferretPace,
};

/** How far off somebody can be got at by one who is winding up, for the ring that warns of it. */
export const WARNS: Partial<Record<RaiderId, number>> = {
  bruin: SWAT_REACH,
  heron: JAB_REACH,
};
