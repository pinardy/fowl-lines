import type { Game, Raider } from "./types";
import { bedsOf, besideBeds } from "./beds";
import { RAIDERS } from "./raiders";
import { NOTICED, hasMagpie } from "./scarecrow";
import { heading, onFoot } from "./state";

// Raiders in a kitchen garden, who cannot go by a vegetable bed without stopping. Whoever is on foot and on the way in has
// one meal, of a plant or two, at the first bed with room for them. Then they have had enough, and go by the rest. Nobody
// eats who has wings, or is under the ground, or has something in their mouth already, and a boss does not stop for
// a carrot. There is only room for a few at a bed at a time, so a crowd does not all stop at the first one.
//
// Nobody eats beside the scarecrow either, until they are used to him. That is what he is for.

/** Ticks to eat a plant, and how many of them make a meal. */
export const MOUTHFUL = 48;
export const MEAL = 2;
/** How many can be at a bed at once. */
export const SEATS = 2;

/** Whether the scarecrow keeps everybody off a bed: it is in his ring, and there is no magpie on his arm. `him` is where he would be, if not where he is. */
export function isMinded(g: Game, i: number, him: { x: number; y: number } | null = g.scarecrow): boolean {
  const bed = bedsOf(g.map)[i];
  return !!g.scarecrow && !!him && Math.hypot(bed.x - him.x, bed.y - him.y) <= NOTICED && !hasMagpie(g.scarecrow, him);
}

const isHungry = (g: Game, r: Raider): boolean => {
  const { boss, flies, digs } = RAIDERS[r.kind];
  return r.fed < MEAL && !r.hen && !boss && !flies && !digs && heading(r) > 0 && onFoot(g, r) && r.balk <= g.tick;
};

/** The bed it could eat from where it is, or -1. They do not all stop at the same end of one. */
function bedFor(g: Game, r: Raider): number {
  return besideBeds(g.map).findIndex(({ from, to }, i) => {
    const seat = from + ((to - from) * ((r.id * 3) % 5)) / 5;
    return r.d >= seat && r.d <= to && g.beds[i] > 0 && !isMinded(g, i) && g.raiders.filter((o) => o !== r && o.table === i).length < SEATS;
  });
}

/** Has a raider stop at a bed, or go on with what it is eating there. `v` is how far it could get this tick: whoever is held, or seeing stars, cannot eat. Returns whether it is at one. */
export function sup(g: Game, r: Raider, v: number): boolean {
  if (!g.beds.length) return false;
  const was = r.table;
  r.table = -1;
  if (v <= 0 || !isHungry(g, r)) return false;
  const beside = besideBeds(g.map)[was];
  // Pushed away from it, it has to find itself another place.
  const stays = beside && r.d >= beside.from && r.d <= beside.to && g.beds[was] > 0;
  r.table = stays ? was : bedFor(g, r);
  if (r.table < 0) return false;
  r.bite = stays && r.bite >= 0 ? r.bite + 1 : 0;
  if (r.bite >= MOUTHFUL) {
    r.bite = 0;
    r.fed++;
    munch(g, r.table);
  }
  return true;
}

/** One plant fewer. */
export function munch(g: Game, i: number) {
  const { x, y } = bedsOf(g.map)[i];
  if (g.beds[i] <= 0) return;
  g.beds[i]--;
  g.events.push({ t: "munch", x, y });
  if (!g.beds[i]) g.events.push({ t: "bare", x, y });
}
