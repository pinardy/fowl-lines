import type { Bird, Game, Path, RuleId } from "./types";
import { FLOCK } from "./flock";
import { newGame } from "./fresh";
import { strawSpot } from "./moving";
import { FENCES, fieldWith, pathRound, seatOn, tidy } from "./openfield";
import { restat } from "./restat";
import { faceAt, pointAt } from "./yards";

// Putting fences up in an open field, and taking them down again, which can only be done between rounds. The fences
// themselves, and the way round them, are in openfield.ts.
//
// They cost nothing, but there are only so many of them: a few to begin with, and one more for each round held. If they
// cost corn, the first question every round would be a sum, a fence or half a hen. This way it is where they go, which is
// the only thing about them worth thinking over. One that is taken down is there to be put up again, so nobody is stuck
// with what they built in the first round.

/** Fences to begin with, and how many more come with each round held. */
export const FIRST_FENCES = 8;
export const MORE_FENCES = 1;

export const fencesLeft = (g: Game): number => Math.max(0, Math.min(FENCES, FIRST_FENCES + g.round * MORE_FENCES) - g.fences.length);

/** A new field, with nothing in it. */
export function newField(rules: readonly RuleId[] = [], seed: number = 1): Game {
  return { ...newGame(fieldWith([])!, rules, seed), way: "field" };
}

/** Lays a field out again as its fences say, for one that has been written down. Fences that make no sense are left out. */
export function lay<T extends Pick<Game, "map"> & Partial<Pick<Game, "fences">>>(kept: T): T {
  const fences = tidy(kept.fences);
  const map = fieldWith(fences);
  return map === null ? { ...kept, fences: [], map: fieldWith([])! } : { ...kept, fences, map };
}

/** What would come of putting some fences up, or taking some down. */
export interface Trial {
  fences: number[];
  /** The path there would be, or null if there would be none. */
  path: Path | null;
  /** Why it cannot be done, or nothing if it can, and the bird it is on account of. */
  why: string;
  bird: Bird | null;
}

/** Where everybody would be with another path. Those who stand on it go along with it. */
function reseat(g: Game, path: Path): Map<Bird, Pick<Bird, "x" | "y" | "lane" | "d">> | Bird {
  const seats = new Map<Bird, Pick<Bird, "x" | "y" | "lane" | "d">>();
  const taken: { x: number; y: number }[] = [];
  for (const b of g.towers) {
    const seat = seatOn(path, b, taken);
    if (!seat) return b;
    if (FLOCK[b.kind].ground !== "path") continue;
    seats.set(b, seat);
    taken.push(seat);
  }
  return seats;
}

export function tryFences(g: Game, ids: readonly number[], up: boolean): Trial {
  const change = new Set(ids);
  const fences = tidy(up ? [...g.fences, ...ids] : g.fences.filter((id) => !change.has(id)));
  const path = pathRound(fences);
  const no = (why: string, bird: Bird | null = null): Trial => ({ fences, path, why, bird });
  if (g.phase !== "build") return no("Not during a round");
  if (fences.length - g.fences.length > fencesLeft(g)) return no("No fences left");
  if (!path) return no("Leave a way through");
  const seats = reseat(g, path);
  if (seats instanceof Map) return no("");
  const { name, ground } = FLOCK[seats.kind];
  return no(ground === "path" ? `No room for ${name}` : `${name} is in the way`, seats);
}

/** How far apart the places are that the scarecrow tries, and how far off the last of them is. */
const APART = 14;
const FURTHEST = 1100;

/** The scarecrow gets off a path that has come his way, and goes no further than he has to. */
function stepAside(g: Game) {
  const him = g.scarecrow;
  if (!him || strawSpot(g, him.x, him.y).ok) return;
  for (let off = APART; off <= FURTHEST; off += APART)
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const at = { x: Math.round(him.x + Math.cos(a) * off), y: Math.round(him.y + Math.sin(a) * off) };
      if (strawSpot(g, at.x, at.y).ok) return void Object.assign(him, at);
    }
}

/** Puts fences up, or takes them down, all of them or none. */
export function setFences(g: Game, ids: readonly number[], up: boolean): boolean {
  const { fences, path, why } = tryFences(g, ids, up);
  if (why || !path || fences.length === g.fences.length) return false;
  const seats = reseat(g, path);
  const map = fieldWith(fences);
  if (map === null || !(seats instanceof Map)) return false;
  g.fences = fences;
  g.map = map;
  for (const [b, seat] of seats) Object.assign(b, seat);
  for (const b of g.towers) b.face = seats.has(b) ? (pointAt(path, b.d).dx > 0.35 ? -1 : 1) : faceAt(map, b);
  stepAside(g);
  restat(g);
  return true;
}
