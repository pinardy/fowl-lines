import type { Game, KitId, Laid, Point } from "./types";
import { hayWhy, layWhy, setLay, tryLay, type Trial } from "./fencing";
import { FLOCK } from "./flock";
import { MUDDY, gapTo, gateIn, inWet, lieWith, nearestWay, pathsRound, settleOn } from "./openfield";
import { BIRD_ROOM, BOUNDS } from "./yards";

// The rest of what there is to put down in an open field, besides fences: a pond, for Puddles to swim in and raiders to go
// round, mud to slow them, a bale of hay for a bird to see further from, and a gate (see wicket.ts).
//
// They come the way fences do, so there is nothing new to be learnt: they cost nothing, there are only so many, and one
// that is taken up is there to be put down again. But it is one lot for all four kinds, so that each is instead of another,
// and which it is to be is worth thinking over.

/** How many there are to begin with, and how many rounds have to be held for each one more. */
export const FIRST_THINGS = 1;
export const THINGS_EVERY = 4;

const thingsIn = (g: Game): number => FIRST_THINGS + Math.floor(g.round / THINGS_EVERY);
export const thingsLeft = (g: Game): number => Math.max(0, thingsIn(g) - g.kit.length);
/** The round after which there is one more. */
export const nextThing = (g: Game): number => (Math.floor(g.round / THINGS_EVERY) + 1) * THINGS_EVERY;

/** How far from where the path is a finger can be, and still mean it. */
const REACH = 90;
/** How far a bale goes from where it is put, to where there is room for it. */
const NUDGE = 28;
/** How far apart the middles of two bales are, or one and the scarecrow. */
const APART = 54;
const near = (a: Point, b: Point, by: number): boolean => Math.hypot(a.x - b.x, a.y - b.y) < by;

/** Why something cannot be put down just there, whatever it would do to the path, or nothing if it can. `kit` is what else there is. */
function whyNotHere(g: Game, fences: readonly number[], kit: readonly Laid[], thing: Laid): string {
  const { kind } = thing;
  if (kind === "pond") {
    if (inWet(lieWith([], kit).ponds, thing, 0)) return "There is a pond there";
    return g.scarecrow && inWet(lieWith([], [thing]).ponds, g.scarecrow, 9) ? "The scarecrow is there" : "";
  }
  if (kind === "gate") return "";
  const ways = pathsRound(fences, kit);
  if (!ways) return "";
  const lie = lieWith(ways, kit);
  const there = g.towers.find((b) => (FLOCK[b.kind].ground === "path") === (kind === "mud") && near(b, thing, kind === "mud" ? MUDDY : BIRD_ROOM * 2));
  if (kind === "mud") {
    if (kit.some((k) => k.kind === "mud" && near(k, thing, MUDDY * 2))) return "There is mud there";
    return there ? `${FLOCK[there.kind].name} is there` : "";
  }
  if (thing.x < BOUNDS.x0 + 14 || thing.x > BOUNDS.x1 - 14 || thing.y < BOUNDS.y0 || thing.y > BOUNDS.y1 - 14) return "Out of the yard";
  if (there) return `${FLOCK[there.kind].name} is there`;
  if (g.scarecrow && near(g.scarecrow, thing, APART)) return "The scarecrow is there";
  if (kit.some((k) => k.kind === "hay" && near(k, thing, APART))) return "There is hay there";
  const gate = gateIn(kit);
  return hayWhy(lie, gate < 0 ? fences : [...fences, gate], thing);
}

/** What would come of putting something down, and where it would go. */
interface KitTrial extends Trial {
  thing: Laid;
}

/** Tries something at a place. `from` is where it is now, if it is there already and is being moved. There is only ever one gate, so another is the same one moved. */
export function tryThing(g: Game, kind: KitId, at: Point, from: Laid | null = null): KitTrial {
  const old = from ?? (kind === "gate" ? (g.kit.find((k) => k.kind === "gate") ?? null) : null);
  const rest = g.kit.filter((k) => k !== old);
  // To the nearest whole unit, as a code for the field says no more than that (see swap.ts).
  let thing = settleOn(kind, kind === "hay" ? { x: Math.round(at.x), y: Math.round(at.y) } : at);
  let far = false;
  if (kind === "mud") {
    // It is put on the path that is there now, as it makes no difference to it.
    const ways = pathsRound(g.fences, rest)!;
    const { path, d, gap } = nearestWay(ways, at);
    const i = Math.round(d / 4);
    far = gap > REACH;
    if (!far) thing = { kind, x: path.xs[i], y: path.ys[i] };
  }
  const fences = kind === "gate" ? g.fences.filter((id) => id !== gateIn([thing])) : g.fences;
  let trial = tryLay(g, fences, [...rest, thing]);
  const no = (why: string): KitTrial => ({ ...trial, thing, why, bird: null, at: null });
  if (layWhy(g)) return no(layWhy(g));
  if (!old && thingsLeft(g) < 1) return no("None left");
  if (far) return no("Mud goes on the path");
  let here = whyNotHere(g, fences, rest, thing);
  // There is often only a little room for a bale, and a finger is not that exact, so it goes to the nearest place there is.
  for (let by = 4; here && kind === "hay" && by <= NUDGE; by += 4)
    for (let i = 0; here && i < 16; i++) {
      const close: Laid = { kind, x: Math.round(at.x + Math.cos((i / 8) * Math.PI) * by), y: Math.round(at.y + Math.sin((i / 8) * Math.PI) * by) };
      if (whyNotHere(g, fences, rest, close)) continue;
      here = "";
      thing = close;
      trial = tryLay(g, fences, [...rest, thing]);
    }
  return here ? no(here) : { ...trial, thing };
}

/** Puts something down, or moves it. */
export const putThing = (g: Game, kind: KitId, at: Point, from: Laid | null = null): boolean => setLay(g, tryThing(g, kind, at, from));

/** What would come of taking something up. */
export function tryWithout(g: Game, thing: Laid): Trial {
  const trial = tryLay(g, g.fences, g.kit.filter((k) => k !== thing));
  return !layWhy(g) ? trial : { ...trial, why: layWhy(g), bird: null, at: null };
}
export const takeUp = (g: Game, thing: Laid): boolean => g.kit.includes(thing) && setLay(g, tryWithout(g, thing));

/** What is under a finger, out of what has been put down. With fences in hand it has to be right on it, as those go close by. */
export function thingAt(g: Game, at: Point, fencing: boolean = false): Laid | null {
  const under = ({ kind, x, y }: Laid): boolean => {
    if (kind === "pond") return inWet([{ x, y, rx: 56, ry: 48 }], at, 0);
    if (kind === "gate") return gapTo(gateIn([{ kind, x, y }]), at) < 26 && near(at, { x, y }, 46);
    return near(at, { x, y }, fencing ? 24 : kind === "hay" ? 32 : 40);
  };
  // A bale or a bird by the side of the mud is easier to miss than the mud is.
  return g.kit.find((k) => k.kind !== "mud" && under(k)) ?? g.kit.find(under) ?? null;
}
