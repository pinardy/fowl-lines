import { useState, type ReactNode } from "react";
import type { FlockId } from "../game/types";
import { gotIn, holderOf, ownOf, type Duel } from "../game/duel";
import { himOrHer } from "../game/flock";
import { nameOf } from "../game/fox";
import { canBuy, pricesIn } from "../game/market";
import { birdOf } from "../game/state";
import { YARDS } from "../game/yards";
import { unlockAudio } from "../audio/sounds";
import { HIM } from "../render/scarecrow";
import { BirdPanel } from "./BirdPanel";
import { MenuButton, SoundButtons } from "./Bits";
import { FIRE } from "./Brazier";
import { CornChip } from "./CornChip";
import { Flag, NAMES, Phone, Score, colourOf } from "./DuelBits";
import { hintFor } from "./hints";
import { Egg } from "./Icons";
import { hear, sound } from "./noises";
import { RaiderPicture } from "./Pictures";
import { STRAWMAN, ScarecrowPanel } from "./Scarecrow";
import { Shop, affordable, crowded } from "./Shop";
import type { Change, Store } from "./store";
import { UndoButton, useUndo } from "./Undo";
import { useDeeds, useFlock } from "./useFlock";
import { useHand } from "./useHand";
import { useKeys } from "./useKeys";
import { useLoop } from "./useLoop";
import { useMusic } from "./usePace";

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
  const flock = useFlock(g);
  const { game, canvas, particles, redraw, selected, setSelected, letBe, trying, setTrying, onTap } = flock;
  const [hovered, setHovered] = useState<FlockId | null>(null);
  /** What happened in the raid has been read, or at any rate something has been done since. */
  const [read, setRead] = useState(false);
  const { placing, moving, pointer, hold, pickUp, pressCard, onYard } = useHand({
    game,
    particles,
    speed: 1,
    onHold() {
      setSelected(0);
      setRead(true);
    },
    onTap(id) {
      if (id) setRead(true);
      onTap(id);
    },
    onChange: redraw,
  });
  const { gone, sell, undo } = useUndo(flock, !!placing);
  const { doTrick } = useDeeds(flock);
  useLoop({ game, canvas, particles, pointer, sheet: paused ? "pause" : null, frozen: false, speed: 1, selected, placing, moving, trying, onEvent: hear, onChange: redraw });
  useMusic(YARDS[g.map].time);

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
    onSell: () => selected && sell(selected),
    onUndo: undo,
    onCard: (kind) => kind !== NOT_HERE && canBuy(g, kind) && hold(placing === kind ? null : kind),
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
  return (
    <div className={`game duel ${colourOf(side)}`}>
      <canvas ref={canvas} className={`field${placing ? " carrying" : ""}`} {...onYard} />
      <Flag side={side} />
      <div className="hud">
        <CornChip corn={g.corn} robbed={0} />
        {d.turn > 0 && <Score d={d} now={side} size={28} />}
      </div>
      <div className="hud right">
        <SoundButtons store={store} onStore={onStore} />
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
      {gone && !placing && <UndoButton map={g.map} gone={gone} onUndo={undo} />}
      <aside className={`side${chosen || straw ? " picked" : ""}`}>
        {chosen ? (
          <BirdPanel
            g={g}
            t={chosen}
            onClose={letBe}
            onPick={setSelected}
            onTry={setTrying}
            onChange={redraw}
            onSell={sell}
            onMove={pickUp}
            onTrick={doTrick}
          />
        ) : straw ? (
          <ScarecrowPanel g={g} him={straw} onClose={letBe} onMove={() => hold(STRAWMAN)} />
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
