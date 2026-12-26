import type { Bird, Game, Raider } from "./types";
import { hurt, shove, show } from "./blows";
import { charge } from "./boar";
import { pounce } from "./burdock";
import { BOSS_DAZED, BOSS_PACE, BOSS_TURNS } from "./bosses";
import { isBelow } from "./burrows";
import { nibble, rollCart } from "./cart";
import { PIGGYBACK, lostAgain, pickUp, wander } from "./chick";
import { driven } from "./dog";
import { strut } from "./disguise";
import { goDown } from "./ferret";
import { between } from "./fork";
import { frostShare, isSliding } from "./frost";
import { leanOn, tickGate } from "./gate";
import { graze } from "./goat";
import { mudShare } from "./ground";
import { isHuddled } from "./hedgehog";
import { SWIFT } from "./honours";
import { hasteOf, takeGold } from "./golden";
import { comeDown, holdOn } from "./loft";
import { flee, grab, loseEggs } from "./mischief";
import { gazeShare, isStaring } from "./peacock";
import { deepMud } from "./perks";
import { LADEN, snatch } from "./raccoon";
import { RAIDERS } from "./raiders";
import { restat } from "./restat";
import { isUp, wadeShare } from "./river";
import { pinch } from "./rook";
import { HZ } from "./rounds";
import { ownRound } from "./legs";
import { mindHim, placeOf } from "./scarecrow";
import { bossTakes, hurryOf, isRush } from "./rush";
import { moonPace } from "./setpieces";
import { gripsOn } from "./sorties";
import { heading, isFlying, isOnWing, isUnder, isWinged, onFoot } from "./state";
import { sup } from "./supper";
import { stray } from "./strays";
import { swatted, trip, trophyPace } from "./trophies";
import { tickWicket } from "./wicket";
import { gustOn } from "./wind";
import { faceAlong, pathOf } from "./yards";

// The raiders' turn: each does what it does, works out how far it gets, is held up by a Tom or a corn cart, and walks on.

/** Ticks between a raider's bites. */
const BITE_EVERY = 48;
/** How many times faster Reynard runs than he walks. */
const RUN = 4;
/** The share of its speed that something shot down out of the air keeps. */
const GROUNDED = 0.6;

/** What bees and burning do to it, once a second. */
function smart(g: Game, r: Raider) {
  if ((g.tick + r.id) % HZ || isBelow(r)) return;
  if (r.sting > 0 && r.slowUntil > g.tick) hurt(g, r, r.sting, { through: true, under: true });
  if (r.burnUntil > g.tick) hurt(g, r, r.burn, { through: true, under: true });
}

/** How far it would get this tick with nobody in its way. `grip` is the share of its speed it has lost to a goose, and `up` is whether the river is. */
function paceOf(g: Game, r: Raider, grip: number, up: boolean): number {
  if (r.stunUntil > g.tick || r.windup > 0 || r.goal >= 0 || r.leap || isHuddled(g, r)) return 0;
  const { speed } = RAIDERS[r.kind];
  const walks = onFoot(g, r);
  let v = (speed / HZ) * (g.rules.includes("swift") ? SWIFT : 1) * moonPace(g.map, r, ownRound(g, r.round)) * (BOSS_PACE[r.kind]?.(g, r) ?? 1);
  if (isRush(g)) v *= hurryOf(r);
  if (r.dash > 0) v *= RUN;
  else if (r.slowUntil > g.tick && !(walks && isSliding(g, r))) v *= 1 - r.slow;
  if (isWinged(r) && r.shownUntil > g.tick) v *= GROUNDED;
  if (isOnWing(g, r) && !RAIDERS[r.kind].boss) v *= gustOn(g, r);
  if (walks) v *= deepMud(g, r, mudShare(g.map, r)) * frostShare(g, r) * (up ? wadeShare(g.map, r) : 1);
  if (r.bird) v *= LADEN;
  if (r.chick) v *= PIGGYBACK;
  v *= hasteOf(r) * strut(g, r) * gazeShare(g, r);
  return r.dash > 0 ? v : v * (1 - grip);
}

/** The Tom just ahead of it, if there is one. It can go underneath him, unless he has dug in. */
function tomAhead(g: Game, r: Raider, toms: readonly Bird[]): Bird | undefined {
  if (r.off) return undefined;
  const under = isUnder(g, r);
  const reach = 16 + RAIDERS[r.kind].girth * 0.4;
  return toms.filter((b) => {
    const gap = between(g.map, r, b) * heading(r);
    return b.hp > 0 && (!under || b.power > 0) && gap >= -6 && gap <= reach;
  }).pop();
}

/** Stopped by Tom, it bites him. */
function bite(g: Game, r: Raider, tom: Bird) {
  if (isUnder(g, r)) show(g, r, 1);
  if (r.stunUntil > g.tick || r.caught > g.tick || r.windup > 0 || r.goal >= 0 || isHuddled(g, r) || isStaring(g, r)) return;
  r.bite = r.bite < 0 ? 0 : r.bite + 1;
  if (r.bite < BITE_EVERY) return;
  r.bite = 0;
  if (tom.power > 0) g.events.push({ t: "clang", x: tom.x, y: tom.y - 30 });
  else {
    tom.hp -= RAIDERS[r.kind].bite;
    tom.act = 0;
    g.events.push({ t: "bite", x: tom.x, y: tom.y - 30 });
  }
  if (tom.s.thorns) hurt(g, r, tom.s.thorns, { through: true, from: tom.id });
  if (tom.s.knock) shove(g, r, tom.s.knock);
}

/** Moves it along its path. */
function walk(g: Game, r: Raider, v: number) {
  if (r.off) return stray(g, r, v);
  const way = heading(r);
  r.v = v && v * way;
  r.d += r.v;
  r.stride += Math.abs(v) * 0.3;
  const at = placeOf(g, r, r.d);
  r.x = at.x;
  r.y = at.y;
  // Whoever is being herded has turned tail.
  r.face = isStaring(g, r) ? (r.gazeAt > r.x ? 1 : -1) : faceAlong(at, v < 0 ? (way > 0 ? -1 : 1) : way, r.face);
}

/** At one end of the path or the other: through the hedge with what it took, or into the henhouse. */
function arrive(g: Game, r: Raider) {
  if (heading(r) < 0) {
    if (r.d > 0) return;
    lostAgain(g, r);
    flee(g, r, loseEggs(g, r.loot, true));
  } else if (r.d >= pathOf(g.map, r.lane).length) {
    if (swatted(g, r)) return;
    if (grab(g, r)) takeGold(g, r, r.loot);
    else if (!pinch(g, r)) {
      const eggs = loseEggs(g, isRush(g) && RAIDERS[r.kind].boss ? bossTakes(r) : RAIDERS[r.kind].eggs);
      g.events.push({ t: "in", kind: r.kind, eggs });
      if (!takeGold(g, r, eggs)) r.hp = 0;
    }
  }
}

export function moveRaiders(g: Game) {
  tickGate(g);
  tickWicket(g);
  const toms = g.towers.filter((b) => b.kind === "tom");
  const grips = gripsOn(g);
  const up = isUp(g);
  const thieves = rollCart(g, (r) => !isFlying(g, r) && !isUnder(g, r) && !r.astray);
  const crawl = g.cart?.v ?? 0;
  wander(g);
  for (const r of g.raiders) {
    if (r.hp <= 0) continue;
    if (r.flash > 0) r.flash--;
    smart(g, r);
    if (r.hp <= 0) continue;
    holdOn(g, r);
    (r.stunUntil <= g.tick ? BOSS_TURNS : BOSS_DAZED)[r.kind]?.(g, r);
    let v = trophyPace(g, r, paceOf(g, r, grips.get(r.id) ?? 0, up));
    const tom = tomAhead(g, r, toms);
    const sups = sup(g, r, tom || r.herd > 0 ? 0 : v);
    if (sups) v = 0;
    if (tom) {
      v = 0;
      bite(g, r, tom);
    } else if (g.cart && v > 0 && thieves.includes(r)) {
      v = Math.min(v, crawl);
      nibble(g, r);
    } else if (!sups) r.bite = -1;
    const was = r.d;
    walk(g, r, r.herd > 0 ? driven(g, r, v) : mindHim(g, r, v));
    leanOn(g, r, was);
    goDown(g, r, was);
    trip(g, r, was);
    graze(g, r, grips.get(r.id));
    charge(g, r);
    pounce(g, r);
    comeDown(g, r);
    pickUp(g, r);
    if (!isStaring(g, r) && snatch(g, r)) restat(g);
    else arrive(g, r);
  }
}
