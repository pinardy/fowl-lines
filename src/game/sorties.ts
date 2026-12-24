import type { Bird, Game, Outing, PathPoint, Point, Raider } from "./types";
import { canAim, canHit, hurt, isFlying, isUnder, pickTarget, shove, show } from "./engine";
import { liftOf } from "./ground";
import { pushedBack } from "./mischief";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { pathOf, pathsOf, pointAt } from "./yards";

// The two who do not throw things but go themselves. Mabel the goose runs out from her nest, takes a raider by the leg
// and pecks at it until it is gone. Olive the owl swoops from her post, hits whoever she is after, and flies back.
// While one is away her place in the yard is still hers: `x` and `y` do not change, and `out` says where she has got to.

/** How far from her nest Mabel will hang on to a raider, as a share of her range. She does not haul one beyond her range. */
const LEASH = 1.3;
/** The share of her speed she keeps when there is nobody to run at. Geese waddle. */
const WADDLE = 0.4;
/** How near is near enough to take hold, and how far a raider can get before she has lost it. */
const NEAR = 7;
const LOST = 34;
/** How far from her a gosling will go for a raider of its own. */
const BROOD_REACH = 80;
/** Olive's post is this high. */
export const POST = 17;
/** The share of her speed Olive flies home at, and how far off she will call on somebody else first. */
const HOMING = 0.62;
const CALL_REACH = 150;
/** On her night flight: how many times faster she goes, and how near the path she hits people. */
const FLIGHT = 2.2;
const SWEEP = 36;

/** Where a bird has her feet, which for Mabel is wherever she has run to. Olive's are off the ground, so hers count from her post. */
export const feetOf = (b: Bird): Point => (b.kind === "goose" && b.out ? { x: b.out.x, y: b.out.y } : { x: b.x, y: b.y });

/** Still in the hedge, or as good as in the henhouse, where nobody should go after it. */
export const isOutOfBounds = (r: Raider): boolean => r.x > 1005 || r.x < 58;

/** How much of its speed each raider with a goose on its leg has lost. One who is seeing stars has let go. */
export function gripsOn(g: Game): Map<number, number> {
  const grips = new Map<number, number>();
  for (const b of g.towers) {
    if (!b.out?.held || b.stunUntil > g.tick) continue;
    for (const { prey } of [b.out, ...b.out.brood.filter((one) => holds(g, one))]) {
      const r = g.raiders.find((one) => one.id === prey);
      if (r) grips.set(prey, Math.max(grips.get(prey) ?? 0, RAIDERS[r.kind].boss ? b.s.grip : 1));
    }
  }
  return grips;
}

const setOut = (b: Bird, z: number): Outing => ({ x: b.x, y: b.y, z, t: 0, prey: 0, held: false, brood: [], hit: [], lane: -1, d: 0 });
const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Moves somebody towards a place, and returns how far there is still to go. */
function go(who: Point, to: Point, far: number): number {
  const left = gap(who, to);
  if (left <= far) {
    who.x = to.x;
    who.y = to.y;
    return 0;
  }
  who.x += ((to.x - who.x) / left) * far;
  who.y += ((to.y - who.y) / left) * far;
  return left - far;
}

/** Just behind a raider, and a little nearer the front, where its leg is. */
const heelOf = (r: Raider): Point => ({ x: r.x - r.face * (RAIDERS[r.kind].girth * 0.55 + 21), y: r.y + 3 });
const isAbove = (g: Game, r: Raider): boolean => r.hp > 0 && !isUnder(g, r) && !isFlying(g, r) && !isOutOfBounds(r);

/** Whether a gosling has got to the raider it went for. */
function holds(g: Game, one: { x: number; y: number; prey: number }): boolean {
  const r = one.prey ? g.raiders.find((other) => other.id === one.prey) : undefined;
  return !!r && gap(one, heelOf(r)) <= NEAR;
}

/** Mabel's turn. `pace` is how much of a tick it is to her, with a skunk about. */
export function runGoose(g: Game, b: Bird, pace: number) {
  const { s } = b;
  b.cd = Math.max(0, b.cd - pace);
  if (b.out) b.out.t++;
  let prey = b.out?.prey ? g.raiders.find((r) => r.id === b.out!.prey) : undefined;
  if (prey && (!isAbove(g, prey) || gap(prey, b) > s.range * LEASH)) prey = undefined;
  if (!prey) {
    if (b.out) {
      b.out.prey = 0;
      b.out.held = false;
    }
    // Somebody nobody else has got, if there is one.
    const taken = g.raiders.filter((r) => g.towers.some((other) => other !== b && other.out?.held && (other.out.prey === r.id || other.out.brood.some((one) => one.prey === r.id))));
    prey = pickTarget(g, b, taken) ?? pickTarget(g, b) ?? undefined;
    if (prey) {
      if (!b.out) g.events.push({ t: "honk", x: b.x, y: b.y });
      b.out ??= setOut(b, 0);
      b.out.prey = prey.id;
    }
  }
  const { out } = b;
  if (!out) return;
  const run = s.speed / HZ;
  if (!prey) {
    if (Math.abs(b.x - out.x) > 2) b.face = b.x > out.x ? 1 : -1;
    const left = go(out, b, run * WADDLE);
    runBrood(g, b, out, run);
    // Goslings go to bed when she does.
    if (!left) b.out = null;
    return;
  }
  const heel = heelOf(prey);
  const left = go(out, heel, run);
  if (left > LOST) out.held = false;
  else if (left <= NEAR) out.held = true;
  b.face = out.held ? prey.face : prey.x > out.x ? 1 : -1;
  if (out.held) {
    // What she has by the leg stays where everybody can see it.
    if (RAIDERS[prey.kind].digs || RAIDERS[prey.kind].flies) show(g, prey, 2 / HZ);
    if (s.haul && !RAIDERS[prey.kind].boss && gap(prey, b) < s.range) prey.d = pushedBack(g, prey, s.haul / HZ);
    if (b.cd <= 0) {
      b.cd = HZ / s.rate;
      b.act = 0;
      g.events.push({ t: "nip", x: prey.x, y: prey.y - 8 });
      // A leg is well below a bucket.
      const how = { through: true, from: b.id };
      if (s.splash) for (const r of g.raiders) if (r !== prey && isAbove(g, r) && gap(r, prey) <= s.splash) hurt(g, r, s.dmg, how);
      hurt(g, prey, s.dmg, how);
    }
  }
  runBrood(g, b, out, run);
}

/** The goslings run along behind her, and while she has somebody they each take hold of whoever is nearest. */
function runBrood(g: Game, b: Bird, out: Outing, run: number) {
  while (out.brood.length < b.s.brood) out.brood.push({ x: out.x, y: out.y, prey: 0 });
  out.brood.forEach((one, i) => {
    let mine = one.prey ? g.raiders.find((r) => r.id === one.prey) : undefined;
    const fits = (r: Raider) => isAbove(g, r) && !RAIDERS[r.kind].boss && r.id !== out.prey && gap(r, out) <= BROOD_REACH && !out.brood.some((other) => other !== one && other.prey === r.id);
    if (!out.held || (mine && !fits(mine))) mine = undefined;
    if (out.held && !mine) mine = g.raiders.filter(fits).sort((p, q) => gap(p, one) - gap(q, one))[0];
    one.prey = mine?.id ?? 0;
    if (mine && (RAIDERS[mine.kind].digs || RAIDERS[mine.kind].flies) && holds(g, one)) show(g, mine, 2 / HZ);
    go(one, mine ? heelOf(mine) : { x: out.x - b.face * (22 + i * 15), y: out.y + (i % 2 ? 2 : -3) }, run);
  });
}

/** Filled in by `pointAt`, and read straight away. */
const at: PathPoint = { x: 0, y: 0, dx: 0, dy: 0 };

/** Olive hits somebody on her way past. */
function pounce(g: Game, b: Bird, r: Raider) {
  const { s } = b;
  const { flies, boss } = RAIDERS[r.kind];
  b.out!.hit.push(r.id);
  b.act = 0;
  g.events.push({ t: "swoop", x: r.x, y: r.y - (isFlying(g, r) ? 34 : 8) });
  hurt(g, r, s.dmg * (flies ? s.flyer : 1), { from: b.id });
  if (s.knock) shove(g, r, s.knock);
  if (s.ground && flies) show(g, r, s.ground);
  if (r.hp > 0 && !boss && r.hp < r.max * s.daunt) hurt(g, r, r.hp, { through: true, from: b.id });
}

/** Olive's turn. She is asked even when she is dizzy, as somebody who is in the air has to come down. */
export function runOwl(g: Game, b: Bird, pace: number) {
  const { s } = b;
  const dizzy = b.stunUntil > g.tick;
  if (!dizzy) b.cd = Math.max(0, b.cd - pace);
  const post = POST + liftOf(g.map, b);
  if (b.out && b.out.lane >= 0) {
    followPath(g, b, b.out);
    return;
  }
  if (!dizzy && b.cd <= 0 && !b.out?.prey) {
    const r = pickTarget(g, b);
    if (r) {
      b.out ??= setOut(b, post);
      b.out.prey = r.id;
      b.out.hit = [];
      b.cd = HZ / s.rate;
    }
  }
  const { out } = b;
  if (!out) return;
  out.t++;
  let prey = out.prey ? g.raiders.find((r) => r.id === out.prey) : undefined;
  if (out.prey && !(prey && canAim(g, b, prey))) {
    // Somebody else has seen it off. There may be another; if not, she has not used up her turn.
    prey = pickTarget(g, b, g.raiders.filter((r) => out.hit.includes(r.id))) ?? undefined;
    if (!prey && !out.hit.length) b.cd = Math.min(b.cd, 12);
    out.prey = prey?.id ?? 0;
  }
  const to = prey ?? b;
  if (Math.abs(to.x - out.x) > 4) b.face = to.x > out.x ? 1 : -1;
  const left = go(out, to, (s.speed / HZ) * (prey ? 1 : HOMING));
  // Down to whoever it is, up again, and down on to her post.
  const low = prey ? (isFlying(g, prey) ? 30 : 6) : post;
  out.z += (low + 44 * Math.min(1, left / 130) - out.z) * 0.2;
  if (left) return;
  if (!prey) {
    b.out = null;
    return;
  }
  pounce(g, b, prey);
  let next: Raider | undefined;
  if (out.hit.length <= s.calls)
    for (const r of g.raiders) if (canAim(g, b, r) && !out.hit.includes(r.id) && gap(r, out) <= (next ? gap(next, out) : CALL_REACH)) next = r;
  out.prey = next?.id ?? 0;
}

/** The night flight: to the henhouse end of the path with the most raiders on it, then all the way up it to the hedge. */
export function nightFlight(g: Game, b: Bird): boolean {
  const crowd = pathsOf(g.map).map((_, lane) => g.raiders.filter((r) => r.lane === lane && canHit(g, b, r)).length);
  const most = Math.max(...crowd);
  if (!most) return false;
  const lane = crowd.indexOf(most);
  b.out ??= setOut(b, POST + liftOf(g.map, b));
  Object.assign(b.out, { prey: 0, hit: [], lane, d: pathOf(g.map, lane).length });
  return true;
}

function followPath(g: Game, b: Bird, out: Outing) {
  const far = (b.s.speed / HZ) * FLIGHT;
  const path = pathOf(g.map, out.lane);
  out.t++;
  pointAt(path, out.d, at);
  const { x } = out;
  // Until she has got to it, the end of the path stays where it is.
  if (!go(out, at, far)) out.d -= far;
  if (Math.abs(out.x - x) > 1) b.face = out.x > x ? 1 : -1;
  out.z += (20 - out.z) * 0.15;
  if (out.d < path.length) for (const r of [...g.raiders]) if (canAim(g, b, r) && !out.hit.includes(r.id) && gap(r, out) <= SWEEP) pounce(g, b, r);
  if (out.d <= 60) out.lane = -1;
}
