import { useEffect, useReducer, useRef, useState, type MutableRefObject, type PointerEvent, type ReactNode } from "react";
import type { GameEvent, RaiderId } from "../game/types";
import { BOO_REACH, add, bestBoo, boo, drop, eggsOf, howl, letGo, nameOf, raidOf, stepNight, type Night, type Trick } from "../game/fox";
import { HZ } from "../game/rounds";
import { birdOf } from "../game/state";
import { HEIGHT, YARDS, pathOf } from "../game/yards";
import { holdMusic, setEnergy, startMusic } from "../audio/music";
import { setMuted, unlockAudio } from "../audio/sounds";
import { CREAM, STRAW } from "../palette";
import { Particles } from "../render/particles";
import { Foe, SAYS, Shiny } from "./FoxBits";
import { FoxLine, FoxTricks, PackShop } from "./FoxPanel";
import { Rest } from "./Freeze";
import { Egg, Icon } from "./Icons";
import { hear, sound } from "./noises";
import { BirdPicture } from "./Pictures";
import { toStage, useFit } from "./stage";
import type { Change, Store } from "./store";
import { birdAt } from "./useHand";
import { useLatest } from "./useLatest";
import { TOP_SPEED, useLoop } from "./useLoop";

// Raiding a yard: the raiders are lined up and paid for, sent, and helped along from the hedge. Both a night as the fox
// (FoxNight.tsx) and two players (Duel.tsx) are made of these, and put their own sheets over it.

/** Raids go at this speed to begin with, as there is a good deal of walking in them. */
export const BRISK = 2;
/** How long a banner and what is said about a raider stay, in milliseconds. */
const BANNER = 1800;
const SAID = 4500;
/** How far outside a bird a tap still finds her. There is nothing else to be tapped, so it is a good way. */
const NEAR = 22;
/** The most new birds there are pictures of at once. */
const FACES = 5;

/** Does something `ms` after `on` comes to be something, unless it changes first. */
export function useTimer(on: unknown, ms: number, then: () => void) {
  const latest = useLatest(then);
  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(() => latest.current(), ms);
    return () => window.clearTimeout(timer);
  }, [on, ms, latest]);
}

interface Props {
  n: Night;
  store: Store;
  onStore: Change;
  /** The sheet that is up over it, which stops it, and how to ask for the menu or be rid of it. */
  sheet: string | null;
  onMenu(open: boolean): void;
  /** A raid is over, and there may be another. */
  onHeld(): void;
  /** The eggs, or anything else about the night itself, are not what they were, or it is over. */
  onChange(): void;
  /** There is no more to be done here just now. */
  done?: boolean;
  /** How fast they went last time, if that is to be kept from one raid to the next. */
  pace?: MutableRefObject<number>;
  className?: string;
  /** The first of the counters along the top. */
  counter: ReactNode;
  /** The sheets, and anything else that goes over the yard. They are given a way to start it again, if the player had stopped it. */
  children(thaw: () => void): ReactNode;
}

export function Raid({ n, store, onStore, sheet, onMenu, onHeld, onChange, done, pace, className, counter, children }: Props) {
  const { g } = n;
  const { map } = g;
  const { raids } = n.terms;
  const game = useRef(g);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());
  const pointer = useRef({ x: 0, y: 0, show: false });
  const fit = useFit();
  const [, redraw] = useReducer((k) => k + 1, 0);
  const [speed, setSpeed] = useState(pace?.current ?? BRISK);
  const [stopped, setStopped] = useState(false);
  const [selected, setSelected] = useState(0);
  const [banner, setBanner] = useState(0);
  const [told, setTold] = useState<{ kind: RaiderId } | null>(null);
  const busy = g.phase === "wave";
  const frozen = stopped && busy;
  const counted = useRef("");

  /** An egg gone is good news here, and the flock's corn is nobody's business. */
  const turnRound = (e: GameEvent): GameEvent[] => {
    const p = particles.current;
    if (e.t === "off" || e.t === "taken") return [{ ...e, corn: 0 }];
    if (e.t !== "in") return [e];
    if (e.eggs) {
      const path = pathOf(map);
      const y = Math.min(HEIGHT - 40, path.ys[path.n - 1] - 46);
      p.word(150, y, e.eggs === 1 ? "+1 egg" : `+${e.eggs} eggs`, STRAW, 24);
      p.stars(76, y + 34, STRAW, 5 + e.eggs * 2);
      p.ring(76, y + 34, 40, CREAM);
      sound("cheep");
    }
    return [{ ...e, eggs: 0 }];
  };

  const onTick = () => {
    stepNight(n);
    const events = g.events.splice(0);
    g.events.push(...events.flatMap(turnRound));
    // Nothing of the night's own is known to the loop, so it is seen to here.
    const counts = `${Math.ceil(n.rest.howl / HZ)}|${Math.ceil(n.rest.boo / HZ)}|${n.over}|${eggsOf(n)}`;
    if (counts === counted.current) return;
    counted.current = counts;
    onChange();
    redraw();
  };

  const onEvent = (e: GameEvent) => {
    if (e.t === "lost") return;
    if (e.t === "round") setBanner(e.n);
    if (e.t === "held") {
      onHeld();
      setStopped(false);
      if (n.news && !n.news.eggs) return sound("down");
    }
    hear(e);
  };
  useLoop({ game, canvas, particles, pointer, sheet, frozen, speed, selected, placing: null, moving: 0, trying: null, onTick, onEvent, onChange: redraw });

  useTimer(banner, BANNER, () => setBanner(0));
  useTimer(told, SAID, () => setTold(null));
  useEffect(() => setMuted(store.muted), [store.muted]);
  useEffect(() => startMusic(YARDS[map].time), [map]);
  useEffect(() => setEnergy(busy ? 1 : 0), [busy]);
  const hushed = frozen || (sheet !== null && sheet !== "how");
  useEffect(() => {
    holdMusic(hushed);
    return () => holdMusic(false);
  }, [hushed]);

  const line = (kind: RaiderId | null) => {
    unlockAudio();
    if (!add(n, kind)) sound("tick");
    else sound(kind ? "tap" : "tick");
    setSelected(0);
    if (kind) setTold({ kind });
    redraw();
  };
  const go = () => {
    unlockAudio();
    if (!letGo(n)) return;
    setSelected(0);
    setTold(null);
    redraw();
  };
  const freeze = () => {
    unlockAudio();
    sound("tap");
    setStopped(!frozen);
  };
  const faster = () => {
    sound("tick");
    const next = speed >= TOP_SPEED ? 1 : speed + 1;
    if (pace) pace.current = next;
    setSpeed(next);
  };
  /** `id` is the bird who was tapped, if it was not the button. */
  const trick = (what: Trick, id: number = 0) => {
    unlockAudio();
    if (!busy) return;
    const p = particles.current;
    if (what === "howl") {
      if (!howl(n)) return sound("tick");
      for (const r of g.raiders) p.dust(r.x, r.y, "#e9d9b8", 4);
      p.ring(960, 360, 120, CREAM, 0, 26);
      p.ring(960, 360, 70, STRAW, 0, 22);
      sound("super");
    } else {
      const bird = birdOf(g, id);
      if (id && bird?.kind === "tom" && !n.rest.boo) p.word(bird.x, bird.y - 62, "Not him", CREAM, 19);
      const at = boo(n, id ? (bird ?? null) : bestBoo(n));
      if (!at) return sound("tick");
      p.word(at.x, at.y - 66, "Boo!", STRAW, 26);
      p.ring(at.x, at.y, BOO_REACH, STRAW, 0, 22);
      p.feathers(at.x, at.y - 24, CREAM, 10, 3);
      sound("yip");
      sound("dizzy");
    }
    // Over in seconds, so it starts the yard again.
    setStopped(false);
    redraw();
  };
  const tapYard = (e: PointerEvent) => {
    unlockAudio();
    if (e.button === 2) return;
    const id = birdAt(g, toStage(fit.current, e.clientX, e.clientY), NEAR);
    if (busy) return id ? trick("boo", id) : undefined;
    setTold(null);
    setSelected(id === selected ? 0 : id);
    if (id) sound("tap");
  };

  const keys = useLatest((e: KeyboardEvent) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "escape") return onMenu(!sheet);
    if (sheet) return;
    if (key === " ") {
      e.preventDefault();
      if (busy) freeze();
      else go();
    } else if (key === "f") faster();
    else if (key === "h") trick("howl");
    else if (key === "b") trick("boo");
    else if (key === "backspace" && !busy) undo();
  });
  const undo = () => {
    if (drop(n, n.line.length - 1)) redraw();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys]);

  const music = store.music && !store.muted;
  const foe = birdOf(g, selected);
  const { news } = n;
  const lining = !busy && !n.over && !done;
  return (
    <div className={`game fox-night${className ? ` ${className}` : ""}`}>
      <canvas ref={canvas} className="field" onPointerDown={tapYard} onContextMenu={(e) => e.preventDefault()} />
      {frozen && <div className="frost" />}
      <div className="hud">
        {counter}
        <div className="chip round">
          {"Raid "}
          <b>{done && !n.over ? g.round : raidOf(n)}</b>
          <span>{` / ${raids}`}</span>
        </div>
      </div>
      <div className={`hud right${frozen ? " frozen" : ""}`}>
        <button className={`round-btn${music ? "" : " off"}`} onClick={() => onStore((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }))} aria-label={music ? "Music off" : "Music on"}>
          <Icon name="music" />
        </button>
        <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
          <Icon name={store.muted ? "mute" : "sound"} />
        </button>
        <Rest busy={busy} frozen={frozen} onFreeze={freeze} onMenu={() => onMenu(true)} />
      </div>
      {banner > 0 && busy && (
        <div key={banner} className="banner">
          {banner === raids ? "Last raid" : `Raid ${banner}`}
        </div>
      )}
      {lining && !sheet && (
        <>
          {news?.birds.map(({ id }) => {
            const b = birdOf(g, id);
            return b && <i key={id} className="fox-new" style={{ left: b.x, top: b.y + 6 }} aria-hidden="true" />;
          })}
          {foe ? (
            <Foe kind={foe.kind} />
          ) : told ? (
            <div className="fox-note" role="status">
              <b>{nameOf(told.kind)}</b>
              <span>{SAYS[told.kind]}</span>
            </div>
          ) : (
            news &&
            !n.line.length && (
              <div className="fox-note news" role="status">
                <span aria-label={`${news.eggs} eggs`}>
                  <Egg size={38} />
                  <b>{`+${news.eggs}`}</b>
                </span>
                <span aria-label={`${news.won} to spend`}>
                  <Shiny size={36} />
                  <b>{`+${news.won}`}</b>
                </span>
                {news.birds.length > 0 && (
                  <span className="new">
                    <b>New</b>
                    {news.birds.slice(0, FACES).map(({ id, kind }) => (
                      <BirdPicture key={id} kind={kind} w={52} h={54} />
                    ))}
                  </span>
                )}
              </div>
            )
          )}
          <FoxLine
            n={n}
            onDrop={(at) => {
              sound("tick");
              drop(n, at);
              redraw();
            }}
            onWait={() => line(null)}
          />
        </>
      )}
      {lining ? <PackShop n={n} onAdd={line} onGo={go} /> : <FoxTricks n={n} speed={speed} onTrick={trick} onSpeed={faster} />}
      {children(() => setStopped(false))}
    </div>
  );
}
