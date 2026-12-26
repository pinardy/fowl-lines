import type { Fallen, Game, Raider } from "./types";
import { spawn } from "./fresh";
import { landing } from "./loft";
import { isStaring } from "./peacock";
import { RAIDERS } from "./raiders";
import { HZ } from "./rounds";
import { isAloft } from "./state";
import { faceAlong, pathOf, pointAt } from "./yards";

// The rat king, who bangs on a tin lid until those who have been seen off get up and have another go. Wherever a raider
// is seen off, it sits down for a while and sees stars. That is only drawn while there is a rat king to get it up again.

/** How many are remembered at once, and how long each sits there before it slinks off home. */
export const MOST_FALLEN = 12;
export const SITS_FOR = 12 * HZ;
/** How long he takes to lift his spoon, the wait between bangs, how far one is heard, how many it gets up, and at what share of their health. */
export const LIFT_SPOON = Math.round(1.2 * HZ);
export const BANG_EVERY = 7 * HZ;
export const HEARD = 150;
export const WAKES = 3;
export const HALF_WELL = 0.5;
/** Seconds they take to find their feet. */
const FINDS_FEET = Math.round(0.7 * HZ);

/** Remembers where a raider was seen off, unless it is a boss, a rat king, or somebody who has been got up once already. */
export function sitDown(g: Game, r: Raider) {
  if (r.risen || r.kind === "ratking" || RAIDERS[r.kind].boss) return;
  // One seen off up on a beam sits on the floor.
  const { lane, d, x, y } = isAloft(g, r) ? landing(g, r) : r;
  g.fallen.push({ id: r.id, kind: r.kind, round: r.round, lane, d, x, y, face: r.face, until: g.tick + SITS_FOR });
  if (g.fallen.length > MOST_FALLEN) g.fallen.shift();
}

/** Those a bang would get up now: the last few to be seen off within earshot. */
export const inEarshot = (g: Game, king: Raider): Fallen[] =>
  g.fallen.filter((f) => f.until > g.tick && Math.hypot(f.x - king.x, f.y - king.y) <= HEARD).slice(-WAKES);

/** Gets one up from where it fell. Its bucket, its egg and its piglets are gone already, and so is the corn it was worth. */
function getUp(g: Game, f: Fallen) {
  const r = spawn(g, { kind: f.kind, round: f.round, lane: f.lane }, f.d);
  r.risen = true;
  r.hp = Math.max(1, Math.round(r.max * HALF_WELL));
  r.bucket = r.bucketMax = 0;
  r.stunUntil = g.tick + FINDS_FEET;
  r.face = faceAlong(pointAt(pathOf(g.map, f.lane), f.d), 1, r.face);
}

/** Has every rat king see to his lid, and those who have sat long enough go home. Done before anybody moves. */
export function tickKings(g: Game) {
  while (g.fallen.length && g.fallen[0].until <= g.tick) g.fallen.shift();
  for (const king of g.raiders.filter((r) => r.kind === "ratking" && r.hp > 0)) {
    if (king.stunUntil > g.tick) {
      // Knocked out of his hand. He has to start the whole wait again.
      if (king.windup > 0) {
        king.windup = 0;
        g.events.push({ t: "clang", x: king.x, y: king.y - 40 });
      }
    } else if (king.windup > 0) {
      if (--king.windup > 0) continue;
      const woken = inEarshot(g, king);
      g.fallen = g.fallen.filter((f) => !woken.includes(f));
      for (const f of woken) getUp(g, f);
      g.events.push({ t: "roused", x: king.x, y: king.y, r: HEARD, n: woken.length });
    } else if (king.wait > 0) king.wait--;
    else if (!isStaring(g, king) && inEarshot(g, king).length) {
      king.windup = LIFT_SPOON;
      king.wait = BANG_EVERY;
      g.events.push({ t: "spoon", x: king.x, y: king.y });
    }
  }
}

/** Whether there is a rat king in the yard. */
export const kingAbout = (g: Game): boolean => g.raiders.some((r) => r.kind === "ratking" && r.hp > 0);
