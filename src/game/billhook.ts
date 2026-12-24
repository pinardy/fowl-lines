import type { Game, Raider } from "./types";
import { forkOf } from "./fork";
import { butt } from "./gate";
import { HZ } from "./rounds";

// Billhook, the old billy goat, who is the last boss at Crossroads. He does not go where a gate sends him. A little way
// short of it he stops and paws the ground, and then he puts his head down, runs at it, and knocks it over to the other
// way. Until he gets there it can still be swung, so what matters is which way it is open as he hits it.

/** How far short of the gate he stops, how long he paws the ground for, and how near he has to be to hit it. */
export const PAWS_AT = 170;
const PAWS = Math.round(1.2 * HZ);
const HITS_AT = 14;
/** The longest he runs for, if somebody is in his way, and the wait before he has another go. */
const CHARGE = 3 * HZ;
const AGAIN = 6 * HZ;

/** Whether he is about to go for the gate: pawing the ground, or on his way. */
export const isCharging = (r: Raider): boolean => r.kind === "billhook" && (r.windup > 0 || r.dash > 0);

export function billhook(g: Game, r: Raider) {
  const fork = forkOf(g.map);
  if (r.wait > 0) r.wait--;
  if (!fork) return;
  const left = fork.at - r.d;
  if (r.dash > 0) {
    r.dash--;
    if (left > HITS_AT) return;
    r.dash = 0;
    if (left <= 0) return;
    r.wait = AGAIN;
    butt(g);
  } else if (r.windup > 0) {
    if (--r.windup > 0) return;
    r.dash = CHARGE;
    g.events.push({ t: "dash" });
  } else if (left > 0 && left <= PAWS_AT && r.wait <= 0) r.windup = PAWS;
}
