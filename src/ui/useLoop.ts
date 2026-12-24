import { useEffect, type MutableRefObject, type RefObject } from "react";
import type { Game, GameEvent } from "../game/types";
import { heldBack, restLeft, tricksIn } from "../game/abilities";
import { moveSpot, spotFor } from "../game/birds";
import { step } from "../game/engine";
import { toGo } from "../game/mischief";
import { earlyCorn, isOn } from "../game/overlap";
import { cryFor } from "../game/raccoon";
import { kingAbout } from "../game/ratking";
import { HZ } from "../game/rounds";
import { birdOf } from "../game/state";
import { showEvents } from "../render/effects";
import { backdropKey, makeBackdrop, type Backdrop } from "../render/field";
import type { Particles } from "../render/particles";
import { drawScene } from "../render/scene";
import { clearSprites } from "../render/sprites";
import { fireGhost } from "../render/winter";
import { FIRE, type Held } from "./Brazier";
import { isSmall, useFit } from "./stage";
import { useLatest } from "./useLatest";

/** Milliseconds to a tick. */
const TICK = 1000 / HZ;
export const TOP_SPEED = 4;
/** The most ticks to catch up on in one frame. */
const MOST_STEPS = 6 * TOP_SPEED;
/** Milliseconds between looks at the numbers that change all the time, and between frames behind a sheet. */
const COUNTS_EVERY = 80;
const SHEET_FRAME = 60;
const WON_FRAME = 30;

interface Given {
  game: MutableRefObject<Game>;
  canvas: RefObject<HTMLCanvasElement>;
  particles: MutableRefObject<Particles>;
  pointer: MutableRefObject<{ x: number; y: number; show: boolean }>;
  /** The sheet that is up, which stops the game. */
  sheet: string | null;
  speed: number;
  selected: number;
  placing: Held | null;
  moving: number;
  /** Which path of the picked bird is being thought about, if either. */
  trying: number | null;
  onEvent(e: GameEvent): void;
  /** Something shown round the yard has changed. */
  onChange(): void;
}

/** Everything React shows of a game that has to be right straight away, and then what only has to be right soon. */
function shownOf(g: Game, selected: number): [state: string, counts: string] {
  const b = birdOf(g, selected);
  const tricks = g.phase === "wave" ? tricksIn(g) : [];
  return [
    `${g.eggs}|${g.round}|${g.sent}|${g.phase}|${!!g.cart}|${cryFor(g)}|${kingAbout(g)}|${b ? `${b.up}${b.aim}${heldBack(g, b)}` : selected ? "gone" : ""}|${tricks.map((t) => `${t.kind}${t.ready}${t.on}`)}`,
    `${g.corn}|${toGo(g)}|${g.towers.length}|${earlyCorn(g)}|${b ? `${Math.ceil(b.hp)}|${b.tally}|${Math.ceil(restLeft(g, b) / HZ)}` : ""}|${tricks.map((t) => t.wait)}`,
  ];
}

/** Moves the game on, draws the yard, and passes on what happens. */
export function useLoop(given: Given) {
  const fit = useFit();
  const latest = useLatest(given);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let clock = 0;
    let drawn = 0;
    let backdrop: Backdrop | null = null;
    let shown = "";
    let shownCounts = "";
    let countedAt = 0;

    const passOn = (g: Game) => {
      if (!g.events.length) return;
      showEvents(g, g.events, latest.current.particles.current);
      for (const e of g.events) latest.current.onEvent(e);
      g.events.length = 0;
    };

    /** Moves the game on by as many ticks as have gone by, and says how many that was. */
    const run = (g: Game, passed: number): number => {
      const { sheet, speed, particles } = latest.current;
      let steps = 0;
      if (!sheet) {
        owed += passed * speed;
        while (owed >= TICK && steps < MOST_STEPS) {
          step(g);
          passOn(g);
          particles.current.step();
          owed -= TICK;
          steps++;
        }
        if (steps === MOST_STEPS) owed = 0;
      }
      passOn(g);
      return steps;
    };

    /** Draws the yard, but only when something in it can have moved, and slowly behind a sheet. */
    const draw = (g: Game, time: number, steps: number) => {
      const { canvas, sheet, placing, moving, trying, selected, particles, pointer } = latest.current;
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      if (!el || !ctx) return;
      const k = Math.max(0.5, Math.min(3, Math.round(fit.current.scale * (window.devicePixelRatio || 1) * 10) / 10));
      const moon = isOn(g, "moon");
      if (backdrop?.key !== backdropKey(g.map, k, moon)) {
        backdrop = makeBackdrop(g.map, k, moon);
        el.width = backdrop.back.width;
        el.height = backdrop.back.height;
        drawn = 0;
      }
      const due = sheet ? time - drawn >= (sheet === "won" ? WON_FRAME : SHEET_FRAME) : steps > 0 || placing !== null;
      if (!due && drawn) return;
      drawn = time;
      const { x, y, show } = pointer.current;
      const moved = placing ? birdOf(g, moving) : undefined;
      drawScene(ctx, g, {
        tick: clock,
        selected,
        particles: particles.current,
        backdrop,
        k,
        words: isSmall(fit.current) ? 1.4 : 1,
        ghost: placing && placing !== FIRE ? { kind: placing, spot: moved ? moveSpot(g, moved, x, y) : spotFor(g, placing, x, y), show } : null,
        moving: moved,
        fire: placing === FIRE ? fireGhost(g, x, y, show) : null,
        // Only while it is quiet, with nothing in the way and nothing in hand.
        marks: g.phase === "build" && !sheet && !placing,
        trying,
      });
    };

    const loop = (time: number) => {
      const g = latest.current.game.current;
      const passed = Math.min(100, time - last);
      last = time;
      clock += passed / TICK;
      draw(g, time, run(g, passed));
      // React is told when something it shows has changed; the counts, no more often than it takes to read them.
      const [state, counts] = shownOf(g, latest.current.selected);
      if (state !== shown || (counts !== shownCounts && time - countedAt >= COUNTS_EVERY)) {
        shown = state;
        shownCounts = counts;
        countedAt = time;
        latest.current.onChange();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      clearSprites();
    };
  }, [fit, latest]);
}
