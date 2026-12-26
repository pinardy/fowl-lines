import type { Daylight, Game, GameEvent } from "../game/types";
import { FLOCK } from "../game/flock";
import { RAIDERS } from "../game/raiders";
import { HEIGHT, WIDTH, YARDS, pathOf } from "../game/yards";
import { BARN, CREAM, CREAM_DEEP, STRAW } from "../palette";
import { lastEaten, scrapsOf } from "./beds";
import { showChick } from "./chick";
import { showGold } from "./golden";
import type { Particles } from "./particles";
import { PUMPKIN_BITS } from "./turkey-wren";
import { showTrick } from "./tricks";
import { showTrophy } from "./trophies";
import { showUnmasked } from "./disguise";

// What each thing that happens looks like.

/** Where the path meets the henhouse. A yard's paths all end at the same door. */
const doorY = (map: number): number => pathOf(map).ys[pathOf(map).n - 1];
/** Where a word goes about somebody who has got away: by the hedge, or on the beach. */
const byWayOut = (g: Game, x: number, gap: number): number => (YARDS[g.map].sea ? Math.max(190, Math.min(WIDTH - gap, x)) : WIDTH - gap);
const SOIL: Record<Daylight, string> = { day: "#7a5233", dusk: "#7a5233", night: "#4a3d52" };

export function showEvents(g: Game, events: readonly GameEvent[], p: Particles) {
  const soil = SOIL[YARDS[g.map].time];
  for (const e of events)
    switch (e.t) {
      case "hit":
        if (e.kind === "egg") {
          p.splat(e.x, e.y, 4);
          p.shards(e.x, e.y, [CREAM, CREAM_DEEP], 2, 2.2);
        } else if (e.kind === "honey") p.drops(e.x, e.y, "#f0b840", 6);
        else if (e.kind === "clod") p.dust(e.x, e.y, "#7a5233", 4);
        else if (e.kind === "stone") p.drops(e.x, e.y, "#cfe8f2", 3);
        else p.spark(e.x, e.y, 7);
        break;
      case "clang":
        p.spark(e.x, e.y, 8);
        p.shards(e.x, e.y, ["#9aa3ab", "#c3cad0"], 2, 2);
        break;
      case "off": {
        const boss = RAIDERS[e.kind].boss;
        p.dust(e.x, e.y - 6, "#e9d9b8", boss ? 16 : 5);
        p.stars(e.x, e.y - 12, STRAW, boss ? 14 : 3);
        if (boss || e.corn >= 18) p.word(e.x, e.y - 34, `+${e.corn}`, STRAW, boss ? 24 : 16);
        break;
      }
      case "boom":
        p.boom(e.x, e.y, e.r * (e.big ? 0.6 : 0.7), e.big ? "#dc5038" : soil, !e.big);
        if (e.big) p.ring(e.x, e.y, e.r, "#f0c24f");
        break;
      case "land":
        p.thump(e.x, e.y, e.r * 0.7, soil);
        break;
      case "crow":
        p.ring(e.x, e.y + 40, e.r, CREAM, 0, 22);
        p.ring(e.x, e.y + 40, e.r * 0.6, STRAW, 0, 18);
        break;
      case "corn":
        p.word(e.x, e.y - 50, `+${e.n}`, STRAW, 18);
        p.dust(e.x + 8, e.y, soil, 5);
        break;
      case "lay":
        p.word(e.x, e.y - 50, "+1 egg", CREAM, 17);
        break;
      case "sat":
        p.word(e.x, e.y - 50, "-1 egg", CREAM, 17);
        p.dust(e.x, e.y, STRAW, 7);
        break;
      case "hatched":
        p.shards(e.x, e.y - 8, [CREAM, CREAM_DEEP], 12, 3.4);
        p.stars(e.x, e.y - 14, STRAW, 12);
        p.feathers(e.x, e.y - 20, FLOCK[e.kind].colors.body, 8, 2.4);
        break;
      case "star":
        p.stars(e.x, e.y - 30, STRAW, 4 + 4 * e.n);
        p.word(e.x, e.y - 58, "Quicker!", STRAW, 17);
        break;
      case "honk":
        p.word(e.x, e.y - 58, "Honk!", CREAM, 15);
        break;
      case "nip":
        p.spark(e.x, e.y, 5);
        break;
      case "swoop":
        p.feathers(e.x, e.y, "#8a6242", 3, 1.6);
        p.spark(e.x, e.y, 9);
        break;
      case "bite":
        p.feathers(e.x, e.y, "#7d5a3f", 3, 1.8);
        break;
      case "gone":
        p.feathers(e.x, e.y - 24, FLOCK[e.kind].colors.body, 16, 3);
        p.dust(e.x, e.y, "#e9d9b8", 8);
        break;
      case "trick":
        showTrick(p, e);
        break;
      case "bark":
        p.dust(e.x, e.y, "#e9d9b8", 7);
        break;
      case "roll":
        p.dust(e.x, e.y, soil, e.big ? 12 : 6);
        break;
      case "bowl":
        p.spark(e.x, e.y, e.big ? 13 : 8);
        p.shards(e.x, e.y, PUMPKIN_BITS, 2, 2.2);
        break;
      case "splat":
        p.shards(e.x, e.y - 8, PUMPKIN_BITS, e.big ? 22 : 11, e.big ? 4 : 3);
        p.dust(e.x, e.y, soil, 5);
        break;
      case "unmasked":
        showUnmasked(p, e);
        break;
      case "hop":
        p.feathers(e.x, e.y - 44, FLOCK.wren.colors.body, 4, 1.6);
        break;
      case "fan":
        p.ring(e.x, e.y, e.r, "#8fe0d2", 0, 22);
        p.stars(e.x, e.y - 34, STRAW, 5);
        break;
      case "spared":
        p.word(e.x, e.y - 50, `${e.n} saved`, CREAM, 17);
        p.shards(e.x, e.y - 10, [CREAM, CREAM_DEEP], 5, 2.5);
        break;
      case "friends":
        p.hearts(e.x, e.y - 34, 3, 9);
        p.spark(e.x, e.y - 20, 16);
        p.ring(e.x, e.y - 20, 40, "#ee6f80");
        break;
      case "fed":
        p.hearts(e.x, e.y - 60, 1, 8);
        break;
      case "swat":
        p.ring(e.x, e.y, e.r, BARN, 0, 20);
        p.thump(e.x, e.y, 40, soil);
        break;
      case "jab":
        p.drops(e.x, e.y, "#cfe8f2", 8);
        break;
      case "dunk":
        p.drops(e.x, e.y - 14, "#cfe8f2", 14);
        p.ring(e.x, e.y, 44, "#cfe8f2");
        break;
      case "flit":
        p.dust(e.x, e.y - 20, "#eef5d2", 8);
        break;
      case "dim":
        p.dust(e.x, e.y - 24, "#eef5d2", 12);
        p.word(e.x, Math.max(80, e.y - 142), "Lantern out", "#f6a08e", 18);
        break;
      case "howl":
        p.ring(e.x, e.y - 20, 90, BARN, 0, 24);
        p.ring(e.x, e.y - 20, 60, BARN, 0, 20);
        break;
      case "tumble":
        p.dust(e.x, e.y, "#e9c888", 6);
        break;
      case "thud":
        p.thump(e.x, e.y, 30, soil);
        break;
      case "shed":
        p.thump(e.x, e.y, 30, soil);
        p.apples(e.x, e.y, e.r, 26);
        p.shards(e.x, e.y - 40, ["#439350", "#79c06c", "#2f7a43"], 12, 3);
        break;
      case "paw":
        p.dust(e.x, e.y, soil, 6);
        break;
      case "gnaw":
        p.shards(e.x, e.y - 20, ["#e0bd86", "#b98a54"], 8, 2.6);
        break;
      case "dam":
        p.drops(e.x, e.y, "#cfe8f2", 14);
        p.ring(e.x, e.y, 60, "#cfe8f2");
        break;
      case "bay":
        for (const size of [50, 80, 110]) p.ring(e.x, e.y - 60, size, "#e6f7fc", 0, 10 + size / 4);
        break;
      case "dive":
        p.drops(e.x, e.y - 8, "#e6f7fc", 18);
        p.ring(e.x, e.y, 52, "#e6f7fc");
        break;
      case "freeze":
        p.ring(e.x, e.y, 90, "#e6f7fc", 0, 20);
        p.stars(e.x, e.y - 10, "#ffffff", 14);
        break;
      case "up":
        p.stars(e.x, e.y - 30, STRAW, 10);
        p.ring(e.x, e.y - 20, 34, STRAW);
        break;
      case "in":
        if (e.eggs) p.word(100, Math.min(HEIGHT - 30, doorY(g.map) - 46), `-${e.eggs}`, "#f6a08e", 24);
        break;
      case "grab":
        p.word(100, Math.min(HEIGHT - 30, e.y - 46), `-${e.eggs}`, "#f6a08e", 24);
        p.dust(e.x, e.y, "#e9d9b8", 6);
        break;
      case "saved":
        p.word(e.x, e.y - 50, e.eggs === 1 ? "+1 egg" : `+${e.eggs} eggs`, CREAM, 19);
        p.ring(e.x, e.y - 12, 34, CREAM);
        break;
      case "fled":
        p.word(byWayOut(g, e.x, 150), Math.max(60, e.y - 46), "Got away", "#f6a08e", 20);
        break;
      case "leaves":
        p.shards(e.x, e.y, ["#439350", "#79c06c"], 4, 2.6);
        break;
      case "cart":
        p.word(e.x + 46, e.y - 60, `Corn home: +${e.n}`, STRAW, 24);
        p.stars(e.x, e.y - 20, STRAW, 14);
        p.ring(e.x, e.y - 12, 44, STRAW);
        break;
      case "nibble":
        p.shards(e.x, e.y, ["#f0c24f", "#c99a2a"], 3, 2.2);
        break;
      case "emptied":
        p.word(e.x, e.y - 50, "All eaten", "#f6a08e", 22);
        p.shards(e.x, e.y - 14, ["#a9743f", "#7a4a29"], 10, 3);
        p.dust(e.x, e.y, soil, 10);
        break;
      case "burst":
        p.dust(e.x, e.y, soil, 12);
        p.ring(e.x, e.y - 12, 44, "#f7b7b2");
        break;
      case "snatched":
        p.feathers(e.x, e.y - 24, FLOCK[e.kind].colors.body, 14, 3);
        p.ring(e.x, e.y - 16, 44, BARN);
        break;
      case "returned":
        p.word(e.x, e.y - 62, `${FLOCK[e.kind].name} is back`, CREAM, 19);
        p.feathers(e.x, e.y - 24, FLOCK[e.kind].colors.body, 6, 2);
        p.ring(e.x, e.y - 16, 40, CREAM);
        break;
      case "taken":
        p.word(byWayOut(g, e.x, 220), Math.max(120, e.y - 72), `${FLOCK[e.kind].name} is gone`, "#f6a08e", 22);
        if (e.corn) p.word(byWayOut(g, e.x, 220), Math.max(148, e.y - 44), `+${e.corn}`, STRAW, 20);
        break;
      case "curled":
        p.shards(e.x, e.y - 14, ["#e4c79c", "#7d5a3d"], 5, 2.2);
        break;
      case "tipped":
        p.dust(e.x, e.y, soil, 8);
        p.stars(e.x, e.y - 18, STRAW, 4);
        break;
      case "pinched":
        p.word(176, Math.min(HEIGHT - 30, e.y - 46), `-${e.n}`, STRAW, 22);
        p.shards(e.x, e.y - 20, [STRAW, "#c99a2a"], 5, 2.4);
        break;
      case "repaid":
        p.word(e.x, e.y - 58, `+${e.n}`, STRAW, 19);
        p.shards(e.x, e.y - 24, [STRAW, "#c99a2a"], 6, 2.6);
        break;
      case "flown":
        p.word(byWayOut(g, e.x, 150), Math.max(60, e.y - 46), "Got away", "#f6a08e", 20);
        break;
      case "swing":
        p.dust(e.x + 60, e.y, soil, 4);
        break;
      case "worn":
        p.word(e.x, e.y - 58, "Worn out", "#f6a08e", 22);
        p.dust(e.x + 60, e.y, soil, 9);
        break;
      case "rested":
        p.ring(e.x, e.y - 8, 44, CREAM);
        break;
      case "butt":
        p.word(e.x, e.y - 58, "Stuck!", "#f6a08e", 24);
        p.shards(e.x + 62, e.y - 14, [CREAM, "#94643a"], 12, 3.4);
        p.thump(e.x + 62, e.y, 44, soil);
        break;
      case "munch": {
        const { x, y } = lastEaten(g, e);
        p.shards(x, y - 8, [...scrapsOf(g, e)], 6, 2.6);
        break;
      }
      case "bare":
        p.dust(e.x, e.y, soil, 10);
        break;
      case "gobbled":
        p.word(e.x, e.y - 118, "Faster!", "#f6a08e", 24);
        break;
      case "whistle":
        p.dust(e.x, e.y - 58, "#fffaf0", 7);
        break;
      case "struck":
        p.thump(e.x, e.y, 34, soil);
        p.stars(e.x, e.y - 18, STRAW, 6);
        break;
      case "roused":
        p.ring(e.x, e.y, e.r, STRAW, 0, 20);
        p.spark(e.x, e.y - 24, 10);
        if (e.n) p.word(e.x, e.y - 62, `${e.n} up again`, STRAW, 20);
        break;
      case "burrowed":
        p.dust(e.x, e.y - 4, soil, 7);
        break;
      case "surfaced":
        p.dust(e.x, e.y - 4, soil, 12);
        p.shards(e.x, e.y - 8, [soil, "#96703f"], 7, 3);
        break;
      case "chewed":
        p.shards(e.x, e.y - 10, [STRAW, "#fbe7a8", "#c99a2a"], 9, 2.6);
        break;
      case "eaten":
        p.shards(e.x, e.y - 10, [STRAW, "#fbe7a8", "#c99a2a"], 14, 3.2);
        p.word(e.x, e.y - 74, "Hay eaten", "#f6a08e", 22);
        break;
      case "cuckooed":
        p.ring(e.x, e.y - 16, 44, "#8fdcf0");
        p.feathers(e.x, e.y - 30, "#6f86a3", 4, 2);
        break;
      case "relieved":
        p.shards(e.x, e.y - 4, ["#7fd0e6", "#c9f0f8", "#2f7f9c"], 12, 3.2);
        p.ring(e.x, e.y - 14, 38, "#8fdcf0");
        break;
      case "lostAgain":
        p.word(byWayOut(g, e.x, 150), Math.max(60, e.y - 46), "Lost again", "#f6a08e", 20);
        break;
      case "caught":
      case "letGo":
      case "chickHome":
        showChick(e, p);
        break;
      case "bolt":
        if (!e.hit) break;
        p.shards(e.x, e.y - 60, [STRAW, "#fbe7a8"], 9, 3);
        p.dust(e.x, e.y - 76, "#c9c4d6", 6);
        break;
      default:
        if (!showTrophy(e, p)) showGold(g, e, p);
    }
}
