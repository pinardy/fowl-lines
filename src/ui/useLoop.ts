import { useEffect, type MutableRefObject, type RefObject } from "react";
import type { Game, GameEvent } from "../game/types";
import { heldBack, restLeft, tricksIn } from "../game/abilities";
import { moveSpot, spotFor } from "../game/birds";
import { pays } from "../game/blows";
import { secondsLeft } from "../game/dares";
import { step } from "../game/engine";
import { whyNotSwing } from "../game/gate";
import { goldIs } from "../game/golden";
import { toGo } from "../game/mischief";
import { earlyCorn, isOn } from "../game/overlap";
import { plightOf } from "../game/plight";
import { broodyKey } from "./CuckooEggs";
import { costumeKey } from "./Costumes";
import { cryFor } from "../game/raccoon";
import { kingAbout } from "../game/ratking";
import { HZ } from "../game/rounds";
import { GUEST, guestSpot } from "../game/season";
import { isShowGround } from "../game/rush";
import { birdOf, raiderOf } from "../game/state";
import { showEvents } from "../render/effects";
import { backdropKey, makeBackdrop, type Backdrop } from "../render/field";
import { dogGhost } from "../render/herding";
import type { FencePen } from "../render/meadow";
import type { Particles } from "../render/particles";
import { drawScene } from "../render/scene";
import { strawGhost } from "../render/scarecrow";
import { clearSprites } from "../render/sprites";
import { blank } from "../render/things";
import { fireGhost } from "../render/winter";
import { dogState } from "./Bramble";
import { FIRE, type Held } from "./Brazier";
import { STRAWMAN } from "./Scarecrow";
import { isSmall, useFit } from "./stage";
import { useLatest } from "./useLatest";

/** Milliseconds to a tick. */
const TICK = 1000 / HZ;
export const TOP_SPEED = 4;
/** The most ticks to catch up on in one frame. */
const MOST_STEPS = 6 * TOP_SPEED;
/** Milliseconds between looks at the numbers that change all the time, and between frames behind a sheet or while the yard is stopped. */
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
  /** The player has stopped the yard to look round it. There may be a sheet up as well. */
  frozen: boolean;
  speed: number;
  selected: number;
  placing: Held | null;
  moving: number;
  /** The sheepdog is about to be sent somewhere. */
  sending?: boolean;
  /** The fences in hand, in an open field, if there are any. */
  pen?: MutableRefObject<FencePen> | null;
  /** Which path of the picked bird is being thought about, if either. */
  trying: number | null;
  /** Moves the game on by a tick, if there is more to that than usual. */
  onTick?(): void;
  onEvent(e: GameEvent): void;
  /** Something shown round the yard has changed. */
  onChange(): void;
}

/** Ticks for one sort of weather to go over into another, and the yard as it was before. */
const FADE = 60;
function copyOf(el: HTMLCanvasElement): HTMLCanvasElement {
  const copy = blank(el.width, el.height);
  copy.drawImage(el, 0, 0);
  return copy.canvas;
}

/** Everything React shows of a game that has to be right straight away, and then what only has to be right soon. */
function shownOf(g: Game, selected: number): [state: string, counts: string] {
  const b = birdOf(g, selected);
  const r = raiderOf(g, selected);
  const tricks = g.phase === "wave" ? tricksIn(g) : [];
  return [
    `${g.eggs}|${goldIs(g)}|${g.round}|${g.sent}|${g.phase}|${g.gate && `${g.gate.way}${whyNotSwing(g.gate)}`}|${g.wicket.open}${g.wicket.rest > 0}|${!!g.cart}|${g.chick?.doing === "home"}|${cryFor(g)}|${g.dare && `${g.dare.id}${g.dare.state}${secondsLeft(g)}`}|${kingAbout(g)}|${broodyKey(g)}|${costumeKey(g)}|${b ? `${b.up}${b.aim}${heldBack(g, b)}` : r ? `${r.loot}${r.gold}${!!r.bird}${r.beak}${r.chick}` : selected ? "gone" : ""}|${tricks.map((t) => `${t.kind}${t.ready}${t.on}`)}|${dogState(g)}`,
    `${g.corn}|${g.team?.other}|${toGo(g)}|${g.towers.length}|${earlyCorn(g)}|${b ? `${Math.ceil(b.hp)}|${b.tally}|${Math.ceil(restLeft(g, b) / HZ)}` : r ? `${Math.ceil(r.hp)}|${Math.ceil(r.bucket)}|${pays(g, r)}|${plightOf(g, r)}` : ""}|${tricks.map((t) => t.wait)}`,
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
    // The same, but it goes on while the yard is stopped, for what is there to help the player and not part of the yard.
    let awake = 0;
    let drawn = 0;
    let backdrop: Backdrop | null = null;
    let shownMap = 0;
    let fading: { was: HTMLCanvasElement; from: number } | null = null;
    let shown = "";
    let shownCounts = "";
    let countedAt = 0;

    const passOn = (g: Game) => {
      if (!g.events.length) return;
      showEvents(g, g.events, latest.current.particles.current);
      for (const e of g.events) latest.current.onEvent(e);
      g.events.length = 0;
    };

    /** Moves the game on by as many ticks as have gone by, and says in how many of them anything moved. */
    const run = (g: Game, passed: number): number => {
      const { sheet, frozen, speed, particles } = latest.current;
      let steps = 0;
      if (!sheet && frozen) {
        // Whatever is in the air comes down, and what the player does still throws up its stars.
        owed += passed;
        for (; owed >= TICK; owed -= TICK) if (particles.current.step()) steps++;
      } else if (!sheet) {
        owed += passed * speed;
        while (owed >= TICK && steps < MOST_STEPS) {
          if (latest.current.onTick) latest.current.onTick();
          else step(g);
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

    /** Draws the yard, but only when something in it can have moved, and slowly behind a sheet or while it is stopped. */
    const draw = (g: Game, time: number, steps: number) => {
      const { canvas, sheet, frozen, placing, moving, sending, pen, trying, selected, particles, pointer } = latest.current;
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      if (!el || !ctx) return;
      const k = Math.max(0.5, Math.min(3, Math.round(fit.current.scale * (window.devicePixelRatio || 1) * 10) / 10));
      const moon = isOn(g, "moon");
      if (backdrop?.key !== backdropKey(g.map, k, moon)) {
        // In a boss rush the weather comes on over the yard, and not all at once.
        fading = isShowGround(g.map) && drawn && shownMap !== g.map && isShowGround(shownMap) ? { was: copyOf(el), from: awake } : null;
        shownMap = g.map;
        backdrop = makeBackdrop(g.map, k, moon);
        el.width = backdrop.back.width;
        el.height = backdrop.back.height;
        drawn = 0;
      }
      const waited = time - drawn >= (sheet === "won" ? WON_FRAME : SHEET_FRAME);
      const due = sheet ? waited : steps > 0 || placing !== null || !!sending || !!pen || (frozen && waited);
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
        ghost: placing && placing !== FIRE && placing !== STRAWMAN ? { kind: placing, spot: moved ? moveSpot(g, moved, x, y) : moving === GUEST && g.guest ? guestSpot(g, x, y) : spotFor(g, placing, x, y), show } : null,
        moving: moved,
        fire: placing === FIRE ? fireGhost(g, x, y, show) : null,
        dog: sending ? dogGhost(g, x, y, show) : null,
        straw: placing === STRAWMAN ? strawGhost(g, x, y, show) : null,
        // Only while nothing is moving, with nothing in the way and nothing in hand.
        marks: (g.phase === "build" || frozen) && !sheet && !placing && !pen,
        pen: sheet ? null : pen?.current,
        now: awake,
        trying,
      });
      const left = fading ? 1 - (awake - fading.from) / FADE : 0;
      if (!fading || left <= 0) return void (fading = null);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = left;
      ctx.drawImage(fading.was, 0, 0);
      ctx.globalAlpha = 1;
    };

    const loop = (time: number) => {
      const g = latest.current.game.current;
      const passed = Math.min(100, time - last);
      last = time;
      // The flames, the snow and everybody's breath stop too.
      if (!latest.current.frozen) clock += passed / TICK;
      awake += passed / TICK;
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
