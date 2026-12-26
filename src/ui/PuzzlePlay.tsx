import { useRef, useState } from "react";
import type { Game, GameEvent } from "../game/types";
import { tricksIn } from "../game/abilities";
import { canLight } from "../game/braziers";
import { sendRound } from "../game/engine";
import { FLOCK } from "../game/flock";
import { birdCost, canBuy } from "../game/market";
import { toGo } from "../game/mischief";
import { headsLeft } from "../game/overlap";
import { isBookOpen, type Puzzle } from "../game/puzzles";
import { newPuzzle, pickUp } from "../game/puzzling";
import { rainsIn } from "../game/river";
import type { Heads } from "../game/rounds";
import { birdOf, raiderOf } from "../game/state";
import { YARDS } from "../game/yards";
import { unlockAudio } from "../audio/sounds";
import { Particles } from "../render/particles";
import { HIM } from "../render/scarecrow";
import { useAlarm } from "./alarm";
import { PuzzleBird, TakeBack } from "./BirdPanel";
import { CloseButton, PanelHead, Sheet, SoundButtons } from "./Bits";
import { BrazierButton, FIRE } from "./Brazier";
import { Edges } from "./Eggs";
import { GateButton } from "./Gate";
import { Corn, Icon } from "./Icons";
import { Medal } from "./Medals";
import { hear, sound } from "./noises";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { RaiderPanel } from "./RaiderPanel";
import { STRAWMAN, ScarecrowPanel } from "./Scarecrow";
import { copyGame, type Change, type Store } from "./store";
import { Tricks } from "./Tricks";
import { useDeeds, useFlock } from "./useFlock";
import { useHand } from "./useHand";
import { useKeys } from "./useKeys";
import { useLoop } from "./useLoop";
import { useMusic, useSpeed } from "./usePace";

// A puzzle being played. It is a good deal less than a yard: what there is to put down, who is coming, and a button to try
// again. The game is moved on and drawn by the same loop as any other.

/** How many tries go wrong before there is a hint to be had. */
const TRIES = 3;
/** How often each has gone wrong since the page was opened, so that it still counts after a look at another one. */
const wrong = new Map<string, number>();

/** Everybody who is coming, one kind at a time, in the order they do. */
function headsOf(p: Puzzle): Heads[] {
  const all = new Map<Heads[0], number>();
  for (const [kind, n] of p.wave) all.set(kind, (all.get(kind) ?? 0) + n);
  return [...all];
}

interface Props {
  p: Puzzle;
  store: Store;
  onStore: Change;
  /** Back to the page of puzzles. */
  onBack(): void;
  /** On to another, if there is one that has not been done. */
  onNext?(): void;
}

export function PuzzlePlay({ p, store, onStore, onBack, onNext }: Props) {
  const [first] = useState(() => newPuzzle(p));
  const flock = useFlock(first);
  const { game, canvas, particles, redraw, selected, setSelected, letBe, trying, setTrying, onTap } = flock;
  /** How it stood when they were sent, for another try. */
  const sent = useRef<Game | null>(null);
  const [speed, faster] = useSpeed();
  const [sheet, setSheet] = useState<"won" | "lost" | null>(null);
  const [told, setTold] = useState(false);
  /** Whether the second book was still shut, in case this is what opens it. */
  const [shut] = useState(() => !isBookOpen(1, store.solved));
  const g = game.current;
  const busy = g.phase !== "build";

  const { placing, moving, pointer, hold, pressCard, onYard } = useHand({
    game,
    particles,
    speed,
    onHold: letBe,
    onTap,
    onChange: redraw,
  });

  const { doKind, doTrick, swingGate } = useDeeds(flock);

  const [alarm, raise] = useAlarm();
  const onEvent = (e: GameEvent) => {
    hear(e);
    raise(e);
    if (e.t === "won") {
      onStore((s) => (s.solved.includes(p.id) ? {} : { solved: [...s.solved, p.id] }));
      setSheet("won");
    } else if (e.t === "lost") {
      wrong.set(p.id, (wrong.get(p.id) ?? 0) + 1);
      setSheet("lost");
    }
  };
  useLoop({ game, canvas, particles, pointer, sheet, frozen: false, speed, selected, placing, moving, trying, onEvent, onChange: redraw });

  useMusic(YARDS[g.map].time, busy, sheet !== null);

  const send = () => {
    unlockAudio();
    if (g.phase !== "build") return;
    sent.current = copyGame(g);
    if (sendRound(g)) redraw();
  };
  /** During a round, or after it, back to how it was as they were sent. Before that, back to nothing. */
  const again = () => {
    unlockAudio();
    sound("pick");
    if (g.phase === "wave") wrong.set(p.id, (wrong.get(p.id) ?? 0) + 1);
    game.current = busy && sent.current ? copyGame(sent.current) : newPuzzle(p);
    particles.current = new Particles();
    hold(null);
    setSelected(0);
    setSheet(null);
    redraw();
  };
  const takeBack = (id: number) => {
    if (!pickUp(g, id)) return;
    sound("crate");
    setSelected(0);
    redraw();
  };
  // What there is to put down: those handed over that are still in hand, and those that can be bought.
  const cards = [...new Set([...g.puzzle!.hand, ...(p.shop ?? [])])];
  useKeys({
    sheet: sheet !== null,
    onEscape() {
      if (sheet) onBack();
      else if (placing) hold(null);
      else if (selected) setSelected(0);
      else onBack();
    },
    onGo: send,
    onNext: send,
    onFaster: faster,
    onSell: () => selected && takeBack(selected),
    onBrazier: () => p.fires && canLight(g) && hold(placing === FIRE ? null : FIRE),
    onGate: swingGate,
    onCard: (kind) => cards.includes(kind) && canBuy(g, kind) && hold(placing === kind ? null : kind),
    onTrick: (kind) => g.phase === "wave" && doKind(kind),
  });

  const chosen = birdOf(g, selected);
  const fire = g.braziers.find((z) => z.id === selected);
  const quarry = raiderOf(g, selected);
  const straw = selected === HIM && g.scarecrow;
  const tricks = g.phase === "wave" && !placing ? tricksIn(g) : [];
  const helped = (wrong.get(p.id) ?? 0) >= TRIES && !sheet;
  const line = told && helped ? p.hint : placing === STRAWMAN || placing === FIRE ? "" : placing ? FLOCK[placing].tip : busy ? "" : p.want;
  const heads = busy ? headsLeft(g) : headsOf(p);
  return (
    <div className="game puzzle">
      <canvas ref={canvas} className={`field${placing ? " carrying" : ""}`} {...onYard} />
      <Edges alarm={alarm} />
      <div className="hud">
        {p.corn && (
          <div className="chip corn" title="Corn to spend">
            <Corn /> <b>{g.corn}</b>
          </div>
        )}
        {p.fires && <BrazierButton corn={g.corn} out={g.braziers.length} held={placing === FIRE} onPress={pressCard} />}
        {rainsIn(g.map, p.weather ?? 1) && <div className="chip piece rain">Rain</div>}
        {helped && (
          <button className={`hint-btn${told ? " on" : ""}`} onClick={() => setTold(!told)} aria-pressed={told}>
            Hint
          </button>
        )}
      </div>
      <div className="hud right">
        <SoundButtons store={store} onStore={onStore} plain />
        <CloseButton onClose={onBack} size={22} says="Back to the puzzles" />
      </div>
      {line && !sheet && <div className={`hint${tricks.length ? " beside" : ""}`}>{line}</div>}
      {tricks.length > 0 && <Tricks map={g.map} tricks={tricks} onUse={doKind} />}
      {!placing && <GateButton g={g} onSwing={swingGate} />}
      <aside className={`side${chosen || fire || quarry || straw ? " picked" : ""}`}>
        {chosen ? (
          <PuzzleBird g={g} t={chosen} steps={!!p.steps} onClose={letBe} onChange={redraw} onTry={setTrying} onTake={takeBack} onTrick={doTrick} />
        ) : fire ? (
          <div className="panel brazier">
            <PanelHead name="Brazier" onClose={letBe} />
            <p className="blurb">Melts the ice and snow near it.</p>
            <TakeBack g={g} id={fire.id} onTake={takeBack} />
          </div>
        ) : quarry ? (
          <RaiderPanel g={g} r={quarry} onClose={letBe} />
        ) : straw ? (
          <ScarecrowPanel g={g} him={straw} onClose={letBe} onMove={() => hold(STRAWMAN)} />
        ) : (
          <>
            <h2 className="puzzle-name">{p.name}</h2>
            <div className={`puzzle-cards${cards.length > 4 ? " many" : ""}`}>
              {cards.map((kind) => {
                const free = g.puzzle!.hand.filter((k) => k === kind).length;
                const cost = birdCost(g, kind);
                return (
                  <button
                    key={kind}
                    className={`card${canBuy(g, kind) ? "" : " poor"}${placing === kind ? " held" : ""}`}
                    onPointerDown={(e) => pressCard(kind, e)}
                    aria-label={`${FLOCK[kind].name}, ${free ? `${free} to put down` : `${cost} corn`}. ${FLOCK[kind].tip}`}
                    aria-pressed={placing === kind}
                  >
                    <BirdPicture kind={kind} w={104} h={84} />
                    <span className="card-name">{placing === kind ? "Cancel" : FLOCK[kind].name}</span>
                    {free > 1 && <em>{`×${free}`}</em>}
                    {!free && (
                      <span className="card-cost">
                        <Corn size={18} />
                        {cost}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="puzzle-send">
          <div className="comers" role="img" aria-label={`${busy ? "Now" : "Coming"}: ${heads.map(([kind, n]) => `${n} ${kind}`).join(", ")}`}>
            {heads.map(([kind, n]) => (
              <div key={kind}>
                <RaiderPicture kind={kind} w={84} h={56} />
                <b>{n}</b>
              </div>
            ))}
          </div>
          <div className="send-row">
            <button className="go" onClick={send} disabled={busy}>
              <b>{busy ? `${toGo(g)} left` : "Send them"}</b>
            </button>
            <button className="speed" onClick={faster} aria-label={`Speed ${speed} times`}>
              <Icon name={speed > 1 ? "fast" : "play"} size={20} />
              <b>{speed}×</b>
            </button>
          </div>
          <button className="big plain retry" onClick={again}>
            <Icon name="undo" size={24} />
            {busy ? "Try again" : "Start over"}
          </button>
        </div>
      </aside>
      {sheet && (
        <Sheet says={sheet === "won" ? "Solved" : "Not this time"} className={`puzzle-end ${sheet}`}>
          {sheet === "won" ? <Medal id="held" size={84} /> : <RaiderPicture kind={p.face[1]} w={150} h={104} />}
          <h2>{sheet === "won" ? "Solved!" : "Whoops!"}</h2>
          {sheet === "won" && shut && isBookOpen(1, store.solved) && <p>Book 2 is open.</p>}
          {sheet === "lost" && (
            <button className="big" onClick={again} autoFocus>
              Try again
            </button>
          )}
          {sheet === "won" && onNext && (
            <button className="big" onClick={onNext} autoFocus>
              Next puzzle
            </button>
          )}
          <button className="big plain" onClick={onBack}>
            All puzzles
          </button>
        </Sheet>
      )}
    </div>
  );
}
