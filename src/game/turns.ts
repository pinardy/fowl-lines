import type { Bird, Game } from "./types";
import { pickTarget } from "./aim";
import { blast, crow } from "./blows";
import { isBroody } from "./cuckoo";
import { isAsleep } from "./dared";
import { FLOCK, PEPPER_FUSE, SCRATCH_EVERY, SHELLY_DIG } from "./flock";
import { between } from "./fork";
import { shareLunch } from "./friends";
import { isBuried } from "./frost";
import { reekOn } from "./mischief";
import { runPercy } from "./peacock";
import { runHector } from "./pumpkins";
import { restat } from "./restat";
import { isUp, wetShare } from "./river";
import { HZ } from "./rounds";
import { throwAgain, throwAt } from "./shots";
import { runGoose, runOwl } from "./sorties";
import { isFlying } from "./state";
import { perch } from "./wren";

// The birds' turn.

/** What becomes of a chick who has gone off: that is the end of her, unless there is a second helping. */
function goesAgain(b: Bird): boolean {
  if (b.left > 0) {
    b.left--;
    b.age = 0;
    return true;
  }
  b.hp = -1;
  return false;
}

export function runBirds(g: Game) {
  let gone = false;
  const up = isUp(g);
  for (const b of g.towers) {
    b.age++;
    b.act++;
    const s = b.s;
    perch(b);
    // Whatever it was, a Wren who knows how has shaken it off already.
    if (b.rider?.s.nerve) b.stunUntil = Math.min(b.stunUntil, g.tick);
    if (b.kind === "tom") {
      if (b.hp <= 0 && b.used < s.lives) {
        // Not this time.
        b.used++;
        b.hp = s.hp;
        g.events.push({ t: "up", x: b.x, y: b.y });
      } else if (b.hp <= 0) {
        g.events.push({ t: "gone", x: b.x, y: b.y, kind: "tom" });
        gone = true;
      }
      continue;
    }
    // How much of a tick it is to her, with a skunk about or the river up.
    const pace = (1 - reekOn(g, b)) * (up ? wetShare(g.map, b) : 1);
    // Dizzy or not, she comes down where she went up.
    if (b.kind === "owl" && !isBroody(g, b)) runOwl(g, b, pace);
    if (b.stunUntil > g.tick || isAsleep(g, b) || isBroody(g, b)) continue;
    switch (b.kind) {
      case "shelly":
        if (b.age < SHELLY_DIG * HZ || isBuried(g, b)) break;
        if (g.raiders.some((r) => r.hp > 0 && !r.off && !isFlying(g, r) && Math.abs(between(g.map, r, b)) < 15)) {
          blast(g, b.x, b.y, s.splash, s.dmg, { air: false, under: true, from: b.id, honey: s });
          g.events.push({ t: "boom", x: b.x, y: b.y, r: s.splash, big: false });
          gone = !goesAgain(b) || gone;
        }
        break;
      case "pepper":
        if (b.age < PEPPER_FUSE * HZ) break;
        blast(g, b.x, b.y, s.splash, s.dmg, { air: true, under: true, bucket: 3, from: b.id, honey: s });
        g.events.push({ t: "boom", x: b.x, y: b.y - 10, r: s.splash, big: true });
        gone = !goesAgain(b) || gone;
        break;
      case "goldie":
        if (g.phase !== "wave" || b.left <= 0 || (b.cd -= pace) > 0) break;
        b.left--;
        b.cd = SCRATCH_EVERY * HZ;
        b.act = 0;
        g.corn += s.corn;
        g.events.push({ t: "corn", x: b.x, y: b.y, n: s.corn });
        shareLunch(g, b);
        break;
      case "rusty": {
        if ((b.cd -= pace) > 0) break;
        b.cd = 0;
        if (!crow(g, b, s.range, s.knock)) break;
        b.cd = Math.round(s.every * HZ);
        b.act = 0;
        g.events.push({ t: "crow", x: b.x, y: b.y - 40, r: s.range });
        break;
      }
      case "goose":
        runGoose(g, b, pace);
        break;
      case "turkey":
        runHector(g, b, pace);
        break;
      case "peacock":
        runPercy(g, b, pace);
        break;
      default: {
        if (!FLOCK[b.kind].shot || (b.cd -= pace) > 0) break;
        b.cd = 0;
        const target = pickTarget(g, b);
        if (target) throwAt(g, b, target);
        if (target) throwAgain(g, b, target);
      }
    }
  }
  if (gone) {
    g.towers = g.towers.filter((b) => !(b.hp <= 0 && (b.kind === "tom" || FLOCK[b.kind].once)));
    restat(g);
  }
}
