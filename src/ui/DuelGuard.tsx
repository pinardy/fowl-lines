import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import type { FlockId, GameEvent } from "../game/types";
import { canMove, setAim, upgrade } from "../game/birds";
import { gotIn, holderOf, ownOf, type Duel } from "../game/duel";
import { himOrHer } from "../game/flock";
import { nameOf } from "../game/fox";
import { inDark, onBale } from "../game/ground";
import { canBuy, pricesIn } from "../game/market";
import { onBank } from "../game/river";
import { birdOf } from "../game/state";
import { YARDS } from "../game/yards";
import { startMusic } from "../audio/music";
import { setMuted, unlockAudio } from "../audio/sounds";
import { Particles } from "../render/particles";
import { HIM } from "../render/scarecrow";
import { BirdPanel } from "./BirdPanel";
import { FIRE } from "./Brazier";
import { CornChip } from "./CornChip";
import { Flag, MenuButton, NAMES, Phone, Score, colourOf } from "./DuelBits";
import { hintFor } from "./hints";
import { Egg, Icon } from "./Icons";
import { hear, sound } from "./noises";
import { RaiderPicture } from "./Pictures";
import { STRAWMAN, ScarecrowPanel } from "./Scarecrow";
import { Shop, affordable, crowded } from "./Shop";
import type { Change, Store } from "./store";
import { UndoButton, useUndo } from "./Undo";
import { useHand } from "./useHand";
import { useKeys } from "./useKeys";
import { useLoop } from "./useLoop";

// A player's own flock, while the other is not raiding it. It is an ordinary yard between two rounds, but for the button that
// sends the next one, which hands over the phone instead.

/** The most of those who got in that there are pictures of. */
const FACES = 5;
/** There are too few rounds for her to pay for herself, and nobody is paid for theirs. */
const NOT_HERE: FlockId = "goldie";

interface Props {
  d: Duel;
  store: Store;
  onStore: Change;
  paused: boolean;
  onMenu(open: boolean): void;
  onDone(): void;
  sheet: ReactNode;
}

export function DuelGuard({ d, store, onStore, paused, onMenu, onDone, sheet }: Props) {
  const side = holderOf(d);
  const n = ownOf(d);
  const { g } = n;
  const game = useRef(g);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());
  const [, redraw] = useReducer((k) => k + 1, 0);
  const [selected, setSelected] = useState(0);
  const [hovered, setHovered] = useState<FlockId | null>(null);
  const [trying, setTrying] = useState<number | null>(null);
  /** What happened in the raid has been read, or at any rate something has been done since. */
  const [read, setRead] = useState(false);
  const { gone, sellAny, undo } = useUndo(g);
  const { placing, moving, pointer, hold, pickUp, pressCard, onYard } = useHand({
    game,
    particles,
    speed: 1,
    onHold() {
      setSelected(0);
      setRead(true);
    },
    onTap(id) {
      if (id && id !== selected) sound("tap");
      if (id) setRead(true);
      setSelected(birdOf(g, id) || id === HIM ? id : 0);
    },
    onChange: redraw,
  });
  useLoop({ game, canvas, particles, pointer, sheet: paused ? "pause" : null, frozen: false, speed: 1, selected, placing, moving, trying, onEvent: (e: GameEvent) => hear(e), onChange: redraw });
  useEffect(() => setMuted(store.muted), [store.muted]);
  useEffect(() => startMusic(YARDS[g.map].time), [g.map]);

  const sellBird = (id: number) => {
    if (!sellAny(id)) return;
    sound("crate");
    setSelected(0);
    redraw();
  };
  const undoSale = () => {
    const back = undo();
    if (!back) return;
    sound("pick");
    if (!selected && !placing) setSelected(back.id);
    redraw();
  };
  const done = () => {
    if (g.towers.length) onDone();
    else sound("tick");
  };
  useKeys({
    sheet: paused,
    onEscape() {
      if (paused) onMenu(false);
      else if (placing) hold(null);
      else if (selected) setSelected(0);
      else onMenu(true);
    },
    onGo() {},
    onNext() {},
    onFaster() {},
    onSell: () => selected && sellBird(selected),
    onUndo: undoSale,
    onBrazier() {},
    onGate() {},
    onCard: (kind) => kind !== NOT_HERE && canBuy(g, kind) && hold(placing === kind ? null : kind),
    onTrick() {},
  });

  const chosen = birdOf(g, selected);
  const straw = selected === HIM && g.scarecrow;
  const full = crowded(g);
  const kind = placing === FIRE || placing === STRAWMAN ? null : placing;
  const setting = g.round === 0;
  const hint = paused
    ? ""
    : placing === STRAWMAN
      ? "Put him on the grass, near the path."
      : kind && moving
        ? `Put ${himOrHer(kind)} down anywhere. It costs nothing.`
        : kind || hovered
          ? hintFor(g, { placing: kind, moving: false, hovered, armed: false, auto: false, gilded: true, met: [] })
          : !setting || chosen || straw
            ? ""
            : g.towers.length
              ? "Tap a bird to upgrade or move her."
              : "Pick a bird, then put her down beside the path.";
  const thieves = gotIn(n);
  const music = store.music && !store.muted;
  return (
    <div className={`game duel ${colourOf(side)}`}>
      <canvas ref={canvas} className={`field${placing ? " carrying" : ""}`} {...onYard} />
      <Flag side={side} />
      <div className="hud">
        <CornChip corn={g.corn} robbed={0} />
        {d.turn > 0 && <Score d={d} now={side} size={28} />}
      </div>
      <div className="hud right">
        <button className={`round-btn${music ? "" : " off"}`} onClick={() => onStore((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }))} aria-label={music ? "Music off" : "Music on"}>
          <Icon name="music" />
        </button>
        <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
          <Icon name={store.muted ? "mute" : "sound"} />
        </button>
        <MenuButton onMenu={() => onMenu(true)} />
      </div>
      {hint && <div className="hint">{hint}</div>}
      {n.news && !read && !hint && !paused && (
        <div className="fox-note news duel-news" role="status">
          <span aria-label={`${n.news.eggs} eggs stolen`}>
            <Egg size={38} />
            <b>{n.news.eggs ? `−${n.news.eggs}` : "All safe!"}</b>
          </span>
          {thieves.length > 0 && (
            <span className="got-in" aria-label={`Got in: ${thieves.map(nameOf).join(", ")}`}>
              {thieves.slice(0, FACES).map((kind) => (
                <RaiderPicture key={kind} kind={kind} w={70} h={50} />
              ))}
            </span>
          )}
        </div>
      )}
      {gone && !placing && <UndoButton map={g.map} gone={gone} onUndo={undoSale} />}
      <aside className={`side${chosen || straw ? " picked" : ""}`}>
        {chosen ? (
          <BirdPanel
            g={g}
            t={chosen}
            dark={inDark(g, chosen)}
            hay={onBale(g.map, chosen)}
            bank={onBank(g.map, chosen)}
            corn={g.corn}
            keeps={false}
            onClose={() => setSelected(0)}
            onPick={setSelected}
            onUpgrade={(id, path) => {
              if (!upgrade(g, id, path)) sound("tick");
              redraw();
            }}
            onTry={setTrying}
            onAim={(id, aim) => {
              sound("tick");
              setAim(g, id, aim);
              redraw();
            }}
            onSell={sellBird}
            onMove={canMove(g, chosen) ? pickUp : undefined}
            onTrick={() => sound("tick")}
            onSit={() => {}}
          />
        ) : straw ? (
          <ScarecrowPanel g={g} him={straw} onClose={() => setSelected(0)} onMove={() => hold(STRAWMAN)} />
        ) : (
          <Shop prices={pricesIn(g)} afford={affordable(g) & ~full} full={full} placing={kind} onPress={pressCard} onHover={setHovered} without={NOT_HERE} />
        )}
        <button
          className="go duel-done"
          onClick={() => {
            unlockAudio();
            done();
          }}
          disabled={!g.towers.length}
          aria-label={`Ready: pass the phone to ${NAMES[side ? 0 : 1]}`}
        >
          <Phone h={56} />
          <b>Ready</b>
        </button>
      </aside>
      {sheet}
    </div>
  );
}
