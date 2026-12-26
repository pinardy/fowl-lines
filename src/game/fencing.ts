import type { Bird, Game, Laid, Path, Point, RuleId } from "./types";
import { FLOCK } from "./flock";
import { newGame } from "./fresh";
import { strawSpot } from "./moving";
import { FENCES, MUDDY, alongWays, fieldWith, gapTo, gateIn, inWet, lieWith, nearestWay, pathsRound, seatOn, tidy, tidyKit, type Lie } from "./openfield";
import { restat } from "./restat";
import { byGate } from "./twoways";
import { PATH_HALF, faceAt, pathOf, pointAt } from "./yards";

// Putting fences up in an open field, and taking them down again, which can only be done between rounds. The fences
// themselves, and the way round them, are in openfield.ts. The rest of what there is to put down is in kit.ts, but whatever is
// changed in a field comes through here, to see that everybody and everything in it still has somewhere to be.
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
export function lay<T extends Pick<Game, "map"> & Partial<Pick<Game, "fences" | "kit">>>(kept: T): T {
  const kit = tidyKit(kept.kit);
  const fences = tidy(kept.fences).filter((id) => id !== gateIn(kit));
  const map = fieldWith(fences, kit);
  if (map !== null) return { ...kept, fences, kit, map };
  // Rather the fences than nothing at all.
  return kit.length ? lay({ ...kept, kit: [] }) : { ...kept, fences: [], kit, map: fieldWith([])! };
}

/** Why a field cannot be laid out another way just now, or nothing if it can. A friend's is as it came (see swap.ts). */
export const layWhy = (g: Game): string => (g.rival ? "This field stays as it is" : g.phase === "build" ? "" : "Not during a round");

/** What would come of putting something up, or taking it down. */
export interface Trial {
  fences: number[];
  kit: Laid[];
  /** The path there would be, or null if there would be none, and the shorter one with the gate open, if there is a gate that makes one. */
  path: Path | null;
  open: Path | null;
  /** Why it cannot be done, or nothing if it can, and the bird it is on account of, or the place. */
  why: string;
  bird: Bird | null;
  at: Point | null;
}

type Seat = Pick<Bird, "x" | "y" | "lane" | "d">;

/** Where everybody would be with the field laid out like this. Those who stand on the path go along with it. */
function reseat(g: Game, lie: Lie): Map<Bird, Seat> | Bird {
  const seats = new Map<Bird, Seat>();
  const taken: Point[] = [];
  for (const b of g.towers) {
    const seat = seatOn(lie, b, taken);
    if (!seat) return b;
    if (FLOCK[b.kind].ground !== "path") continue;
    seats.set(b, seat);
    taken.push(seat);
  }
  return seats;
}

/** How near a bale can be to the middle of the path, to a fence, and to a pond. There has to be room for one between a path and the fence it goes along, as that is where a bird wants it. */
const HAY_ROOM = { path: PATH_HALF + 14, fence: 20, pond: 24 };
/** Why a bale cannot be somewhere, or nothing if it can. */
export function hayWhy({ ways, ponds, gate }: Lie, fences: readonly number[], at: Point): string {
  if (nearestWay(ways, at).gap < HAY_ROOM.path) return "Not on the path";
  if (inWet(ponds, at, HAY_ROOM.pond)) return "Not in the pond";
  if (byGate(gate, at)) return "Too near the gate";
  return fences.some((id) => gapTo(id, at) < HAY_ROOM.fence) ? "Not on a fence" : "";
}

/** Works out what would come of these fences and these things, and nothing else. The mud goes along with the path. */
export function tryLay(g: Game, fences: number[], kit: readonly Laid[]): Trial {
  const paths = pathsRound(fences, kit);
  const trial: Trial = { fences, kit: [...kit], path: paths?.[0] ?? null, open: paths?.[1] ?? null, why: "", bird: null, at: null };
  const no = (why: string, at: Point | null = null): Trial => ({ ...trial, why, at });
  if (!paths) return no("Leave a way through");
  const lie = lieWith(paths, kit);
  const gate = gateIn(kit);
  const up = gate < 0 ? fences : [...fences, gate];
  const muddy: Point[] = [];
  for (const [i, k] of trial.kit.entries()) {
    if (k.kind === "hay" && hayWhy(lie, up, k)) return no("Hay is in the way", k);
    if (k.kind !== "mud") continue;
    // It is no matter to mud if it is by the gate.
    const at = alongWays({ ...lie, gate: undefined }, k, muddy, MUDDY * 2);
    if (!at) return no("No room for the mud", k);
    trial.kit[i] = { kind: "mud", x: at.x, y: at.y };
    muddy.push(at);
  }
  const seats = reseat(g, lie);
  if (seats instanceof Map) return trial;
  const { name, ground } = FLOCK[seats.kind];
  return { ...no(ground === "path" ? `No room for ${name}` : ground === "water" ? `${name} is swimming there` : `${name} is in the way`), bird: seats };
}

export function tryFences(g: Game, ids: readonly number[], up: boolean): Trial {
  const change = new Set(ids);
  // Where the gate is there is no room for a fence.
  const gate = gateIn(g.kit);
  const fences = tidy(up ? [...g.fences, ...ids.filter((id) => id !== gate)] : g.fences.filter((id) => !change.has(id)));
  const trial = tryLay(g, fences, g.kit);
  if (layWhy(g)) return { ...trial, why: layWhy(g), bird: null, at: null };
  if (fences.length - g.fences.length > fencesLeft(g)) return { ...trial, why: "No fences left", bird: null, at: null };
  return trial;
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

/** Lays the field out the way it was tried, if it can be done. */
export function setLay(g: Game, { fences, kit, path, open, why }: Trial): boolean {
  if (why || !path) return false;
  const seats = reseat(g, lieWith(open ? [path, open] : [path], kit));
  const map = fieldWith(fences, kit);
  if (map === null || !(seats instanceof Map)) return false;
  g.fences = fences;
  g.kit = tidyKit(kit);
  g.map = map;
  // One still rolling would be on a path that is not there any more.
  g.pumpkins = [];
  if (gateIn(kit) < 0) g.wicket = { open: false, rest: 0 };
  for (const [b, seat] of seats) Object.assign(b, seat);
  for (const b of g.towers) b.face = seats.has(b) ? (pointAt(pathOf(map, b.lane), b.d).dx > 0.35 ? -1 : 1) : faceAt(map, b);
  stepAside(g);
  restat(g);
  return true;
}

/** Puts fences up, or takes them down, all of them or none. */
export function setFences(g: Game, ids: readonly number[], up: boolean): boolean {
  const trial = tryFences(g, ids, up);
  return trial.fences.length !== g.fences.length && setLay(g, trial);
}
