import { useCallback, useEffect, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { Aim, Bird, FlockId, Game, MedalId, PerkId } from "../game/types";
import { ABILITIES, heldBack, restLeft, tricksIn } from "../game/abilities";
import { canMove, move, moveSpot, place, sell, setAim, spotFor, upgrade } from "../game/birds";
import { putBrazier, takeUp } from "../game/braziers";
import { playOn, sendEarly, sendRound, step } from "../game/engine";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { newGame } from "../game/fresh";
import { BRAZIER, isWinter } from "../game/frost";
import { inDark, liftOf, onBale } from "../game/ground";
import { halved, isFull } from "../game/honours";
import { birdCost, pricesIn, takePerk } from "../game/market";
import { eggsOut, toGo } from "../game/mischief";
import { earlyCorn, isOn, latestRound, whyNotEarly } from "../game/overlap";
import { cryFor } from "../game/raccoon";
import { RAIDERS } from "../game/raiders";
import { kingAbout } from "../game/ratking";
import { atRisk, onBank, rainsIn, rainsNext } from "../game/river";
import { HZ, kindsIn, roundPay } from "../game/rounds";
import { warningKey, warnings } from "../game/scout";
import { SET_PIECES, setPieceOf } from "../game/setpieces";
import { useAbility, useKind } from "../game/tricks";
import { HEIGHT, ROUNDS, WIDTH, YARDS } from "../game/yards";
import { holdMusic, setEnergy, startMusic } from "../audio/music";
import { play, setMuted, unlockAudio, type SfxName } from "../audio/sounds";
import { CREAM } from "../palette";
import { showEvents } from "../render/effects";
import { backdropKey, makeBackdrop, type Backdrop } from "../render/field";
import { Particles } from "../render/particles";
import { drawScene } from "../render/scene";
import { clearSprites } from "../render/sprites";
import { brazierAt, fireGhost } from "../render/winter";
import { BirdPanel } from "./BirdPanel";
import { BrazierButton, BrazierPanel, FIRE, type Held } from "./Brazier";
import { HowTo } from "./HowTo";
import { Corn, Egg, Icon } from "./Icons";
import { MarketCorner, MarketSheet } from "./Market";
import { Scout } from "./Scout";
import { Send } from "./Send";
import { EndSheet, PauseSheet, roundName } from "./Sheets";
import { Shop, affordable, crowded } from "./Shop";
import { isSmall, toStage, useFit } from "./stage";
import { copyGame, freshSeed, live, record, type Change, type Store } from "./store";
import { CARD_KEYS, TRICK_KEYS, Tricks } from "./Tricks";

/** Milliseconds to a tick. */
const TICK = 1000 / 60;
const TOP_SPEED = 4;
/** The most ticks to catch up on in one frame. */
const MOST_STEPS = 6 * TOP_SPEED;
/** Milliseconds between looks at the numbers that change all the time, and between frames behind a sheet. */
const COUNTS_EVERY = 80;
const SHEET_FRAME = 60;
const WON_FRAME = 30;
/** How far above a finger a bird is held, so that she can be seen. */
const LIFT = 46;
/** Sending a round early takes two taps: how long the first one lasts, how soon is too soon for the second, and the
    wait after a round before the N key will send another, all in milliseconds. */
const ARMED = 3000;
const TOO_SOON = 300;
const KEY_WAIT = 600;

/** What each trick sounds like, if not like a throw. */
const TRICK_SOUNDS: Partial<Record<FlockId, SfxName>> = { henrietta: "splat", pip: "pick", dot: "look", clover: "splat", goldie: "bell3", rusty: "super", tom: "wallop", goose: "dizzy", owl: "look" };

const lastPlayed: Partial<Record<SfxName, number>> = {};
/** Plays a sound, but not again within `gap` milliseconds. */
function sound(name: SfxName, gap: number = 0) {
  const now = performance.now();
  if (gap && now - (lastPlayed[name] ?? 0) < gap) return;
  lastPlayed[name] = now;
  play(name);
}

type Sheet = "market" | "pause" | "how" | "won" | "lost" | null;

/** A pointer that went down on a card or on the yard while a bird is being put down. */
interface Press {
  id: number;
  x: number;
  y: number;
  /** Far enough to be a drag and not a tap. */
  moved: boolean;
  card: boolean;
}

interface Props {
  first: Game;
  store: Store;
  onStore: Change;
  onQuit(): void;
}

/** A yard being played. The game itself is kept in a ref and moved on every frame; React only draws what is round it. */
export function GameScreen({ first, store, onStore, onQuit }: Props) {
  const game = useRef(first);
  const fit = useFit();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [placing, setPlacing] = useState<Held | null>(null);
  // The bird the one in hand is, if she has been picked up off the bank of the river and not bought.
  const [moving, setMoving] = useState(0);
  const [selected, setSelected] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [auto, setAuto] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(first.phase === "wave" ? "pause" : first.phase === "won" ? "won" : !store.shown ? "how" : first.offer.length ? "market" : null);
  const [read, setRead] = useState<ReadonlySet<string>>(new Set<string>());
  const [hovered, setHovered] = useState<FlockId | null>(null);
  const [banner, setBanner] = useState<{ n: number; boss: boolean; early?: number } | null>(null);
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const sentAt = useRef(0);
  // The medals this yard had when the game began, and the ones it has won since.
  const had = useRef(store.medals[first.map]);
  const [fresh, setFresh] = useState<readonly MedalId[]>([]);
  // What the loop and the listeners below need to know, without being set up again every time it changes.
  const now = useRef({ placing, moving, selected, speed, auto, sheet, store, onStore, read });
  now.current = { placing, moving, selected, speed, auto, sheet, store, onStore, read };
  // Where the bird in hand is, on the yard, and whether that is over it.
  const pointer = useRef({ x: 0, y: 0, show: false });
  const press = useRef<Press | null>(null);
  const particles = useRef(new Particles());
  const backdrop = useRef<Backdrop | null>(null);
  useEffect(() => setMuted(store.muted), [store.muted]);
  // Writes the game down: after every round, and when the page is left.
  const keep = useCallback(() => {
    const g = game.current;
    now.current.onStore((s) => ({
      game: g.phase === "lost" ? null : copyGame(g),
      ...record(s, g),
    }));
  }, []);
  // Sends the next round by itself, a moment after the last, if that is what is wanted and nothing is waiting on the player.
  const autoSend = useCallback((g: Game) => {
    window.setTimeout(() => {
      const s = now.current;
      if (game.current !== g || !canvas.current || g.phase !== "build" || !s.auto || s.sheet || g.offer.length || atRisk(g).length || warnings(g, s.store.met, s.read).some((w) => w.wait)) return;
      if (sendRound(g)) redraw();
    }, 900);
  }, []);
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    let clock = 0;
    let drawn = 0;
    let shown = "";
    let shownCounts = "";
    let countedAt = 0;
    live.game = () => (game.current.phase === "lost" ? null : copyGame(game.current));
    // Sounds, sparks and sheets for what has just happened.
    const handle = (g: Game) => {
      if (g.events.length) {
        showEvents(g, g.events, particles.current);
        for (const e of g.events)
          switch (e.t) {
            case "throw":
              sound(e.kind === "boot" ? "swingHeavy" : "egg", 90);
              break;
            case "hit":
              sound("splat", 110);
              break;
            case "clang":
              sound("guard", 90);
              break;
            case "off":
              sound(RAIDERS[e.kind].boss ? "bigBoom" : "pop", 70);
              break;
            case "in":
              if (e.eggs) sound("crack");
              break;
            case "grab":
              sound("yip");
              break;
            case "saved":
              sound("cheep");
              break;
            case "fled":
              sound("crack");
              break;
            case "cart":
              sound("crate");
              sound("bell3");
              break;
            case "nibble":
              sound("peck", 160);
              break;
            case "emptied":
              sound("down");
              break;
            case "burst":
              sound("dizzy");
              break;
            case "leaves":
              sound("flap", 160);
              break;
            case "rain":
              sound("dirt");
              break;
            case "snatched":
              sound("yip");
              sound("dizzy");
              break;
            case "returned":
              sound("cheep");
              sound("pick");
              break;
            case "taken":
              sound("down");
              break;
            case "spoon":
              sound("swingHeavy");
              break;
            case "roused":
              sound("wallop");
              sound("guard");
              break;
            case "boom":
              sound(e.big ? "bigBoom" : "boom");
              break;
            case "land":
              sound("thump", 80);
              break;
            case "crow":
              sound("crow", 300);
              break;
            case "corn":
              sound("crate", 200);
              break;
            case "lay":
              sound("cheep");
              break;
            case "bite":
            case "nip":
              sound("peck", 120);
              break;
            case "honk":
              sound("dizzy", 400);
              break;
            case "swoop":
              sound("wallop", 120);
              break;
            case "gone":
              sound("down");
              break;
            case "trick":
              sound(TRICK_SOUNDS[e.kind] ?? "throw");
              break;
            case "spared":
              sound("splat");
              break;
            case "swat":
              sound("wallop");
              break;
            case "dash":
              sound("yip");
              break;
            case "up":
              sound("crate");
              break;
            case "round": {
              sound(e.boss ? "yip" : "round");
              if (e.early !== undefined) sound("crate");
              setBanner({ n: e.n, boss: e.boss, early: e.early });
              setArmed(false);
              sentAt.current = performance.now();
              const met = now.current.store.met;
              const fresh = kindsIn(g.map, e.n).filter((kind) => !met.includes(kind));
              if (fresh.length) now.current.onStore((s) => ({ met: [...new Set([...s.met, ...fresh])] }));
              break;
            }
            case "held":
              sound("bell");
              keep();
              if (now.current.auto && g.phase === "build") autoSend(g);
              break;
            case "market":
              // Not on top of another sheet. The button by the counters is there until something is picked.
              if (now.current.sheet && now.current.sheet !== "market") break;
              sound("bell3");
              setPlacing(null);
              setMoving(0);
              setSheet("market");
              break;
            case "friends":
              sound("cheep");
              break;
            case "won":
              sound("win");
              setFresh(g.medals.filter((id) => !had.current.includes(id)));
              keep();
              setSheet("won");
              break;
            case "lost":
              sound("lose");
              keep();
              setSheet("lost");
              break;
          }
        g.events.length = 0;
      }
    };
    const loop = (time: number) => {
      const g = game.current;
      const passed = Math.min(100, time - last);
      last = time;
      clock += passed / TICK;
      const { sheet, placing } = now.current;
      let steps = 0;
      if (!sheet) {
        owed += passed * now.current.speed;
        while (owed >= TICK && steps < MOST_STEPS) {
          step(g);
          handle(g);
          particles.current.step();
          owed -= TICK;
          steps++;
        }
        if (steps === MOST_STEPS) owed = 0;
      }
      handle(g);
      // The yard is only drawn when something in it can have moved, and slowly behind a sheet.
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      if (el && ctx) {
        const k = Math.max(0.5, Math.min(3, Math.round(fit.current.scale * (window.devicePixelRatio || 1) * 10) / 10));
        const moon = isOn(g, "moon");
        const key = backdropKey(g.map, k, moon);
        const due = sheet ? time - drawn >= (sheet === "won" ? WON_FRAME : SHEET_FRAME) : steps > 0 || placing !== null;
        if (backdrop.current?.key !== key) {
          backdrop.current = makeBackdrop(g.map, k, moon);
          el.width = backdrop.current.back.width;
          el.height = backdrop.current.back.height;
          drawn = 0;
        }
        const at = pointer.current;
        if (due || !drawn) {
          drawn = time;
          const moved = placing ? g.towers.find((b) => b.id === now.current.moving) : undefined;
          drawScene(ctx, g, {
            tick: clock,
            selected: now.current.selected,
            particles: particles.current,
            backdrop: backdrop.current,
            k,
            words: isSmall(fit.current) ? 1.4 : 1,
            ghost: placing && placing !== FIRE ? { kind: placing, spot: moved ? moveSpot(g, moved, at.x, at.y) : spotFor(g, placing, at.x, at.y), show: at.show } : null,
            moving: moved,
            fire: placing === FIRE ? fireGhost(g, at.x, at.y, at.show) : null,
          });
        }
      }
      const chosen = g.towers.find((b) => b.id === now.current.selected);
      const tricks = g.phase === "wave" ? tricksIn(g) : [];
      // React is told when something it shows has changed; the counts, no more often than it takes to read them.
      const state = `${g.eggs}|${g.round}|${g.sent}|${g.phase}|${!!g.cart}|${cryFor(g)}|${kingAbout(g)}|${chosen ? `${chosen.up}${chosen.aim}${heldBack(g, chosen)}` : now.current.selected ? "gone" : ""}|${tricks.map((t) => `${t.kind}${t.ready}${t.on}`)}`;
      const counts = `${g.corn}|${toGo(g)}|${g.towers.length}|${earlyCorn(g)}|${chosen ? `${Math.ceil(chosen.hp)}|${chosen.tally}|${Math.ceil(restLeft(g, chosen) / HZ)}` : ""}|${tricks.map((t) => t.wait)}`;
      if (state !== shown || (counts !== shownCounts && time - countedAt >= COUNTS_EVERY)) {
        shown = state;
        shownCounts = counts;
        countedAt = time;
        redraw();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const onHide = () => document.visibilityState === "hidden" && keep();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", keep);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", keep);
      live.game = null;
      clearSprites();
    };
  }, [fit, keep, autoSend]);
  const g = game.current;
  useEffect(() => {
    if (selected && ![...g.towers, ...g.braziers].some((b) => b.id === selected)) setSelected(0);
  });
  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), 2200);
    return () => window.clearTimeout(timer);
  }, [banner]);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARMED);
    return () => window.clearTimeout(timer);
  }, [armed]);
  const busy = g.phase === "wave";
  const last = latestRound(g);
  const boss = busy && Array.from({ length: last - g.round }, (_, i) => kindsIn(g.map, last - i)).some((kinds) => kinds.some((kind) => RAIDERS[kind].boss));
  const time = YARDS[g.map].time;
  // The bosses have a tune of their own.
  useEffect(() => startMusic(boss ? "boss" : time), [boss, time]);
  useEffect(() => setEnergy(busy ? 1 : 0), [busy]);
  useEffect(() => {
    holdMusic(sheet !== null && sheet !== "how" && sheet !== "market");
    return () => holdMusic(false);
  }, [sheet]);
  const hold = useCallback((kind: Held | null, moving: number = 0) => {
    setPlacing(kind);
    setMoving(moving);
    pointer.current.show = false;
    if (kind) setSelected(0);
  }, []);
  const putDown = useCallback(() => {
    const kind = now.current.placing;
    const g = game.current;
    if (!kind) return;
    if (kind === FIRE) {
      const { x, y } = pointer.current;
      if (putBrazier(g, x, y)) {
        sound("thump");
        particles.current.dust(x, y, "#dfeaf2", 9);
        hold(null);
        redraw();
      } else sound("tick");
      return;
    }
    const def = FLOCK[kind];
    const moved = g.towers.find((b) => b.id === now.current.moving);
    if (moved) {
      if (!move(g, moved.id, pointer.current.x, pointer.current.y)) {
        sound("tick");
        return;
      }
      sound("pick");
      particles.current.dust(moved.x, moved.y, "#e9d9b8", 7);
      hold(null);
      return;
    }
    const bird = g.corn >= birdCost(g, kind) ? place(g, kind, pointer.current.x, pointer.current.y) : null;
    if (!bird) {
      sound("tick");
      return;
    }
    sound(def.ground === "water" ? "splat" : "pick");
    particles.current.dust(bird.x, bird.y, def.ground === "water" ? "#cfe8f2" : "#e9d9b8", 7);
    if (!(def.once && g.corn >= birdCost(g, kind) && !isFull(g, kind))) hold(null);
    redraw();
  }, [hold]);
  const aimAt = (x: number, y: number, lift: boolean) => {
    const at = toStage(fit.current, x, y);
    pointer.current.show = at.x >= 0 && at.x <= WIDTH && at.y >= 0 && at.y <= HEIGHT;
    pointer.current.x = at.x;
    pointer.current.y = at.y - (lift ? LIFT : 0);
  };
  // A card can be tapped, to carry the bird to a second tap, or dragged straight out.
  const pressCard = useCallback(
    (kind: Held, e: ReactPointerEvent) => {
      unlockAudio();
      if (now.current.moving) {
        hold(null);
        return;
      }
      const g = game.current;
      if (kind === FIRE ? g.corn < BRAZIER.cost || g.braziers.length >= BRAZIER.most : g.corn < birdCost(g, kind) || isFull(g, kind)) {
        sound("tick");
        return;
      }
      if (now.current.placing === kind) {
        hold(null);
        return;
      }
      sound("tap");
      hold(kind);
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: true };
    },
    [hold],
  );
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const p = press.current;
      if (!p || !p.card || p.id !== e.pointerId) return;
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) p.moved = true;
      if (p.moved) aimAt(e.clientX, e.clientY, e.pointerType !== "mouse");
    };
    const onUp = (e: PointerEvent) => {
      const p = press.current;
      if (!p || !p.card || p.id !== e.pointerId) return;
      press.current = null;
      if (p.moved && pointer.current.show) putDown();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [putDown]);
  const onDown = (e: ReactPointerEvent) => {
    unlockAudio();
    if (e.button === 2) return;
    if (placing) {
      e.currentTarget.setPointerCapture(e.pointerId);
      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, card: false };
      aimAt(e.clientX, e.clientY, false);
      return;
    }
    const at = toStage(fit.current, e.clientX, e.clientY);
    let found = 0;
    let best = Infinity;
    // The nearest bird under the pointer, or nobody, which puts the panel away.
    for (const b of game.current.towers) {
      // One on a bale stands higher, and the bale counts as part of her.
      const lift = liftOf(game.current.map, b);
      // One who is out can be tapped where she is, or where she lives.
      for (const [x, y, up] of [[b.x, b.y, lift], ...(b.out ? [[b.out.x, b.out.y, b.out.z]] : [])]) {
        if (Math.abs(at.x - x) > 26 || at.y < y - up - 60 || at.y > y + 16) continue;
        const dist = Math.hypot(at.x - x, at.y - (y - up - 20));
        if (dist < best) {
          best = dist;
          found = b.id;
        }
      }
    }
    found ||= brazierAt(game.current, at.x, at.y)?.id ?? 0;
    if (found && found !== selected) sound("tap");
    setSelected(found);
  };
  const onDrag = (e: ReactPointerEvent) => {
    if (!placing) return;
    const p = press.current;
    if (p && !p.card && p.id === e.pointerId) {
      if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) p.moved = true;
      aimAt(e.clientX, e.clientY, p.moved && e.pointerType !== "mouse");
    } else if (!p && e.pointerType === "mouse") aimAt(e.clientX, e.clientY, false);
  };
  const onDrop = (e: ReactPointerEvent) => {
    const p = press.current;
    if (!p || p.card || p.id !== e.pointerId) return;
    press.current = null;
    if (placing) putDown();
  };
  const send = useCallback(() => {
    unlockAudio();
    if (sendRound(game.current)) redraw();
  }, []);
  const early = useCallback(() => {
    setArmed(false);
    if (sendEarly(game.current)) redraw();
    else sound("tick");
  }, []);
  // The first tap asks, and the second one sends. Two in a twitch only count as one.
  const tapEarly = useCallback(() => {
    unlockAudio();
    const time = performance.now();
    if (armed) {
      if (time - armedAt.current >= TOO_SOON) early();
      return;
    }
    sound("tick");
    armedAt.current = time;
    setArmed(true);
  }, [armed, early]);
  const faster = useCallback(() => {
    sound("tick");
    setSpeed((s) => (s >= TOP_SPEED ? 1 : s + 1));
  }, []);
  const toggleAuto = useCallback(() => setAuto((a) => !a), []);
  const sellBird = useCallback((id: number) => {
    if (sell(game.current, id) || takeUp(game.current, id)) {
      sound("crate");
      setSelected(0);
      redraw();
    }
  }, []);
  const pickUp = useCallback(
    (id: number) => {
      const b = game.current.towers.find((t) => t.id === id);
      if (!b || !canMove(game.current, b)) return;
      sound("tap");
      hold(b.kind, id);
    },
    [hold],
  );
  // She has to be put down before anybody comes.
  const quiet = g.phase === "build";
  useEffect(() => {
    if (moving && !quiet) hold(null);
  }, [moving, quiet, hold]);
  const buyUpgrade = useCallback((id: number, path: number) => {
    if (!upgrade(game.current, id, path)) sound("tick");
    redraw();
  }, []);
  // Whether it was done or not, there is something to say: if she was ready, that there was nobody in reach.
  const trickDone = useCallback((done: boolean, bird: Bird | undefined) => {
    if (!done) {
      sound("tick");
      if (bird && !heldBack(game.current, bird)) particles.current.word(bird.x, bird.y - 62, "Nobody in reach", CREAM, 17);
    }
    redraw();
  }, []);
  const doTrick = useCallback((id: number) => trickDone(useAbility(game.current, id), game.current.towers.find((b) => b.id === id)), [trickDone]);
  const doKind = useCallback(
    (kind: FlockId) => trickDone(useKind(game.current, kind), game.current.towers.find((b) => b.kind === kind && !heldBack(game.current, b))),
    [trickDone],
  );
  const changeAim = useCallback((id: number, aim: Aim) => {
    sound("tick");
    setAim(game.current, id, aim);
    redraw();
  }, []);
  const restart = () => {
    game.current = newGame(g.map, g.rules, freshSeed());
    had.current = now.current.store.medals[g.map];
    setFresh([]);
    setArmed(false);
    particles.current = new Particles();
    hold(null);
    setSelected(0);
    setSheet(null);
    setRead(new Set());
    keep();
    redraw();
  };
  const pickPerk = (id: PerkId) => {
    if (!takePerk(g, id)) return;
    sound("pick");
    // The next stall, if two were owed, comes up as this one goes.
    setSheet(null);
    keep();
    autoSend(g);
    redraw();
  };
  const leave = () => {
    keep();
    onQuit();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const s = now.current;
      if (e.key === "Escape") {
        if (s.sheet === "pause" || s.sheet === "how" || s.sheet === "market") setSheet(null);
        else {
          if (s.sheet) return;
          if (s.placing) hold(null);
          else if (s.selected) setSelected(0);
          else setSheet("pause");
        }
        return;
      }
      if (!s.sheet) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          if (game.current.phase === "build") send();
          else setSheet("pause");
        } else if (e.key === "n" || e.key === "N") {
          if (game.current.phase === "build") send();
          else if (performance.now() - sentAt.current >= KEY_WAIT) early();
        } else if (e.key === "f" || e.key === "F") faster();
        else if ((e.key === "Delete" || e.key === "Backspace") && s.selected) sellBird(s.selected);
        else if (e.key === "b" || e.key === "B") {
          const g = game.current;
          if (isWinter(g.map) && g.corn >= BRAZIER.cost && g.braziers.length < BRAZIER.most) hold(s.placing === FIRE ? null : FIRE);
        } else if (TRICK_KEYS.includes(e.key.toLowerCase())) {
          const kind = FLOCK_ORDER[TRICK_KEYS.indexOf(e.key.toLowerCase())];
          if (ABILITIES[kind] && game.current.phase === "wave") doKind(kind);
        } else {
          const i = CARD_KEYS.indexOf(e.key.toLowerCase());
          if (i >= 0 && i < FLOCK_ORDER.length) {
            const kind = FLOCK_ORDER[i];
            if (game.current.corn >= birdCost(game.current, kind) && !isFull(game.current, kind)) hold(s.placing === kind ? null : kind);
          }
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hold, faster, sellBird, send, early, doKind]);
  const yard = YARDS[g.map];
  const piece = banner && setPieceOf(g.map, banner.n);
  const chosen = g.towers.find((b) => b.id === selected) ?? null;
  const full = crowded(g);
  const afford = affordable(g) & ~full;
  const wet = atRisk(g).length;
  const fire = g.braziers.find((z) => z.id === selected);
  const told = placing === FIRE ? null : (placing ?? hovered);
  const coming = !sheet && !placing && (g.phase === "build" || (busy && auto)) ? warnings(g, store.met, read) : [];
  const tricks = busy && !placing ? tricksIn(g) : [];
  let hint = "";
  if (moving && told) hint = `Put ${FLOCK[told].breed === "rooster" ? "him" : "her"} down anywhere dry. It costs nothing.`;
  else if (told) {
    const def = FLOCK[told];
    const where = def.ground === "path" ? "on the path" : def.ground === "water" ? "on the water" : "on the grass";
    hint = `${def.name}: ${def.tip}${placing ? ` Put ${def.breed === "rooster" ? "him" : "her"} ${where}.` : ""}`;
  } else if (placing === FIRE) hint = "Put it on the grass, near the ice.";
  else if (armed && busy) {
    const trouble = warnings(g, store.met, new Set()).find((w) => w.wait);
    const them = trouble && RAIDERS[trouble.kind];
    hint = `Round ${last + 1} on top of what is here, for ${earlyCorn(g)} corn.${
      them ? ` Look out for ${them.boss ? `${them.name}: you have nobody for him` : `${them.name.toLowerCase()}s: you have nobody for them`}.` : ""
    }${wet ? " It will rain, and the bank will flood." : ""}`;
  } else if (g.round === 0 && g.phase === "build" && !g.towers.length) hint = `Pick a chicken on the right, then put her down beside the path. ${yard.tip ?? ""}`;
  else if (g.round === 0 && g.phase === "build") hint = "Press Send them when you are ready. Tap a chicken to upgrade her.";
  else if (busy && cryFor(g) && !(eggsOut(g) && g.eggs <= 0)) hint = cryFor(g);
  else if (busy && eggsOut(g))
    hint = g.eggs > 0 ? "A stoat has an egg. See it off before it gets back to the hedge." : "A stoat has your last egg! If it gets back to the hedge, that is the end.";
  else if (rainsNext(g) && (!busy || auto)) hint = wet ? "Rain next round. Tap the birds on the marked bank to move them." : "Rain next round. The marked bank will flood.";
  else if (busy && kingAbout(g)) hint = "The rat king gets raiders up again. See him off first.";
  return (
    <div className="game">
      <canvas
        ref={canvas}
        className={`field${placing ? " carrying" : ""}`}
        onPointerDown={onDown}
        onPointerMove={onDrag}
        onPointerUp={onDrop}
        onPointerCancel={() => (press.current = null)}
        onPointerLeave={(e) => e.pointerType === "mouse" && !press.current && (pointer.current.show = false)}
        onContextMenu={(e) => {
          e.preventDefault();
          hold(null);
        }}
      />
      <div className={`hud${isWinter(g.map) && (g.offer.length || g.perks.length) ? " tight" : ""}`}>
        <div className={`chip${g.eggs <= 5 ? " low" : ""}`} title="Eggs left in the henhouse">
          <Egg /> <b>{g.eggs}</b>
        </div>
        <div className="chip" title="Corn to spend">
          <Corn /> <b>{g.corn}</b>
        </div>
        <div className="chip round" title={yard.name}>
          {"Round "}
          <b>{roundName(g)}</b>
          {g.onward ? (
            ""
          ) : (
            <span>
              {" / "}
              {ROUNDS}
            </span>
          )}
        </div>
        <MarketCorner g={g} onOpen={() => setSheet("market")} onShow={() => setSheet("pause")} />
        {isWinter(g.map) && <BrazierButton corn={g.corn} out={g.braziers.length} held={placing === FIRE} onPress={pressCard} />}
        {isOn(g, "fog") && <div className="chip piece fog">{SET_PIECES.fog.name}</div>}
        {isOn(g, "moon") && <div className="chip piece moon">{SET_PIECES.moon.name}</div>}
        {g.cart && <div className="chip piece cart">{SET_PIECES.cart.name}</div>}
      </div>
      <div className="hud right">
        <button
          className={`round-btn${store.music && !store.muted ? "" : " off"}`}
          onClick={() => onStore((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }))}
          aria-label={store.music && !store.muted ? "Music off" : "Music on"}
        >
          <Icon name="music" />
        </button>
        <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
          <Icon name={store.muted ? "mute" : "sound"} />
        </button>
        <button className="round-btn" onClick={() => setSheet("pause")} aria-label="Pause">
          <Icon name="pause" />
        </button>
      </div>
      {banner && (
        <div key={banner.n} className={`banner${banner.boss ? " boss" : ""}`}>
          {"Round "}
          {banner.n}
          {banner.early !== undefined && <small className="early">{`Sent early: +${banner.early} corn`}</small>}
          {rainsIn(g.map, banner.n) && !banner.boss && <small>Rain: the river is up</small>}
          {banner.boss && <small>Something big is coming</small>}
          {piece && <small>{SET_PIECES[piece].text}</small>}
        </div>
      )}
      {coming.length > 0 && (
        <Scout
          // One at a time when there are birds to be got off the river's bank, or they cannot be seen for cards.
          warnings={wet ? coming.slice(0, 1) : coming}
          costOf={(kind) => birdCost(g, kind)}
          afford={afford}
          holding={auto && !busy && coming.some((w) => w.wait)}
          onRead={(w) => setRead((old) => new Set(old).add(warningKey(w)))}
          onPress={pressCard}
        />
      )}
      {hint && !sheet && <div className={`hint${tricks.length ? " raised" : ""}`}>{hint}</div>}
      {tricks.length > 0 && <Tricks tricks={tricks} onUse={doKind} />}
      <aside className={`side${chosen || fire ? " picked" : ""}`}>
        {chosen ? (
          <BirdPanel g={g} t={chosen} dark={inDark(g, chosen)} hay={onBale(g.map, chosen)} corn={g.corn} keeps={g.rules.includes("keeps")} onClose={() => setSelected(0)} onUpgrade={buyUpgrade} onAim={changeAim} onSell={sellBird} onMove={canMove(g, chosen) ? pickUp : undefined} bank={onBank(g.map, chosen)} onTrick={doTrick} />
        ) : fire ? (
          <BrazierPanel keeps={g.rules.includes("keeps")} onClose={() => setSelected(0)} onTake={() => sellBird(fire.id)} />
        ) : (
          <Shop prices={pricesIn(g)} afford={afford} full={full} placing={placing === FIRE ? null : placing} onPress={pressCard} onHover={setHovered} />
        )}
        <Send
          map={g.map}
          round={g.round}
          last={last}
          phase={g.phase}
          left={toGo(g)}
          pay={halved(g, roundPay(last + 1))}
          early={busy ? earlyCorn(g) : 0}
          whyNot={whyNotEarly(g)}
          armed={armed && busy}
          speed={speed}
          auto={auto}
          onSend={send}
          onEarly={tapEarly}
          onSpeed={faster}
          onAuto={toggleAuto}
        />
      </aside>
      {sheet === "market" && g.offer.length > 0 && <MarketSheet key={g.perks.length} g={g} onPick={pickPerk} onAside={() => setSheet(null)} />}
      {sheet === "pause" && <PauseSheet g={g} onResume={() => setSheet(null)} onRestart={restart} onHow={() => setSheet("how")} onQuit={leave} />}
      {sheet === "how" && (
        <HowTo
          onClose={() => {
            if (!store.shown) onStore(() => ({ shown: true }));
            setSheet(null);
          }}
        />
      )}
      {(sheet === "won" || sheet === "lost") && (
        <EndSheet
          g={g}
          won={sheet === "won"}
          medals={store.medals[g.map]}
          fresh={fresh}
          onAgain={restart}
          onQuit={leave}
          onOnward={() => {
            playOn(g);
            setSheet(null);
            redraw();
          }}
        />
      )}
    </div>
  );
}
