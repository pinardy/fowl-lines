import type { Cart, Game, Raider } from "./types";
import { between } from "./fork";
import { halved } from "./honours";
import { RAIDERS } from "./raiders";
import { waitsForTrain } from "./railway";
import { cartShare } from "./river";
import { HZ } from "./rounds";
import { ownRound } from "./legs";
import { cartLane } from "./setpieces";
import { heading } from "./state";
import { faceAlong, nearestLane, pathOf, pathsOf, pointAt } from "./yards";

// The corn cart: it rolls down the path from the hedge, and whatever is still on it at the henhouse is the player's.
// Raiders on foot who come up with it leave off what they were doing to help themselves. Losing it costs nothing else.

/** Units a second it rolls at, and what that is multiplied by with raiders hanging off it, and with nobody on foot in the yard. */
const ROLL = 32;
const DRAG = 0.5;
const HURRY = 4;
/** How near a raider has to be to get at it, and how many can at once. The rest have to walk on by. */
const BESIDE = 34;
export const ROOM = 3;
/** Ticks between a raider's mouthfuls, and the share of a full load that each one is. */
const MOUTHFUL_EVERY = 48;
const MOUTHFUL = 0.02;

/** Corn on the cart as it sets out. */
export const loadOf = (round: number): number => 60 + round * 6;

/** Puts it where it has got to. */
function park(g: Game, cart: Cart) {
  const at = pointAt(pathOf(g.map, cart.lane), cart.d);
  cart.x = at.x;
  cart.y = at.y;
  cart.face = faceAlong(at, 1, cart.face);
}

/** Sends the cart out. If there is one on its way still, that one is home. */
export function sendCart(g: Game, round: number) {
  if (g.cart) home(g, g.cart);
  const own = ownRound(g, round);
  const full = loadOf(own);
  g.cart = { round, lane: cartLane(g.map, own), d: 0, v: 0, x: 0, y: 0, face: -1, load: full, full };
  park(g, g.cart);
}

/** At the henhouse: what is left goes in the store. */
function home(g: Game, cart: Cart) {
  const n = halved(g, cart.load);
  g.corn += n;
  g.cart = null;
  g.events.push({ t: "cart", x: cart.x, y: cart.y, n });
}

/** On its feet and on its way in. Bosses have bigger things in mind, and so has a rat king with his spoon up. */
const isHungry = (r: Raider, onFoot: (r: Raider) => boolean): boolean => r.hp > 0 && !r.hen && heading(r) > 0 && r.windup <= 0 && !RAIDERS[r.kind].boss && onFoot(r);
/** Where round the cart each raider likes to stand, so that they are not all in the one place. */
const placeAt = (r: Raider): number => ((r.id * 5) % 7) * 9 - BESIDE + 4;

/** Rolls the cart on by a tick, and says who is at it: those who stay beside it, and get no further than it does. */
export function rollCart(g: Game, onFoot: (r: Raider) => boolean): readonly Raider[] {
  const { cart } = g;
  if (!cart) return [];
  // In an open field somebody may have taken up the gate, and the way through it, with the cart still on its way home.
  if (!pathsOf(g.map)[cart.lane]) {
    const { lane, d } = nearestLane(g.map, cart.x, cart.y);
    Object.assign(cart, { lane, d });
  }
  const hungry = g.raiders.filter((r) => isHungry(r, onFoot));
  const thieves = hungry.filter((r) => between(g.map, cart, r) >= placeAt(r) && between(g.map, cart, r) <= BESIDE).slice(0, ROOM);
  const quiet = !hungry.length && !g.queue.length;
  cart.v = (ROLL / HZ) * (thieves.length ? DRAG : quiet ? HURRY : 1) * cartShare(g, cart) * (waitsForTrain(g, cart) ? 0 : 1);
  cart.d += cart.v;
  park(g, cart);
  if (cart.d < pathOf(g.map, cart.lane).length - 30) return thieves;
  home(g, cart);
  return [];
}

/** A raider at the cart chews, and every so often there is a mouthful less. */
export function nibble(g: Game, r: Raider) {
  const { cart } = g;
  if (!cart) return;
  r.bite = r.bite < 0 ? 0 : r.bite + 1;
  if (r.bite < MOUTHFUL_EVERY) return;
  r.bite = 0;
  cart.load = Math.max(0, cart.load - Math.ceil(cart.full * MOUTHFUL));
  g.events.push({ t: "nibble", x: cart.x, y: cart.y - 24 });
  if (cart.load > 0) return;
  g.cart = null;
  g.events.push({ t: "emptied", x: cart.x, y: cart.y });
}
