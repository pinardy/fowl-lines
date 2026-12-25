import { useEffect, useReducer, useRef, useState } from "react";
import type { Aim, Bird, FlockId, Game, GameEvent } from "../game/types";
import { heldBack, tricksIn } from "../game/abilities";
import { setAim, upgrade } from "../game/birds";
import { canLight } from "../game/braziers";
import { sendRound } from "../game/engine";
import { FLOCK, STEPS, canUpgrade } from "../game/flock";
import { friendOf } from "../game/friends";
import { isBuried } from "../game/frost";
import { swing } from "../game/gate";
import { inDark, onBale } from "../game/ground";
import { birdCost, canBuy, stepCost } from "../game/market";
import { toGo } from "../game/mischief";
import { headsLeft } from "../game/overlap";
import { isBookOpen, type Puzzle } from "../game/puzzles";
import { canPickUp, newPuzzle, pickUp } from "../game/puzzling";
import { rainsIn } from "../game/river";
import type { Heads } from "../game/rounds";
import { birdOf, raiderOf, withRiders } from "../game/state";
import { useAbility, useKind } from "../game/tricks";
import { YARDS } from "../game/yards";
import { holdMusic, setEnergy, startMusic } from "../audio/music";
import { setMuted, unlockAudio } from "../audio/sounds";
import { CREAM } from "../palette";
import { Particles } from "../render/particles";
import { HIM } from "../render/scarecrow";
import { useAlarm } from "./alarm";
import { BrazierButton, FIRE } from "./Brazier";
import { Edges } from "./Eggs";
import { GateButton } from "./Gate";
import { Corn, Icon } from "./Icons";
import { Medal } from "./Medals";
import { hear, sound } from "./noises";
import { tapped } from "./Pair";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { RaiderPanel } from "./RaiderPanel";
import { STRAWMAN, ScarecrowPanel } from "./Scarecrow";
import { copyGame, type Change, type Store } from "./store";
import { TrickCard, Tricks } from "./Tricks";
import { useHand } from "./useHand";
import { useKeys } from "./useKeys";
import { TOP_SPEED, useLoop } from "./useLoop";
import { useTry } from "./useTry";

// A puzzle being played. It is a good deal less than a yard: what there is to put down, who is coming, and a button to try
// again. The game is moved on and drawn by the same loop as any other.

/** How many tries go wrong before there is a hint to be had. */
const TRIES = 3;
/** How often each has gone wrong since the page was opened, so that it still counts after a look at another one. */
const wrong = new Map<string, number>();

const AIMS: readonly [Aim, string][] = [
  ["first", "First"],
  ["last", "Last"],
  ["strong", "Strong"],
  ["close", "Close"],
];

/** Everybody who is coming, one kind at a time, in the order they do. */
function headsOf(p: Puzzle): Heads[] {
  const all = new Map<Heads[0], number>();
  for (const [kind, n] of p.wave) all.set(kind, (all.get(kind) ?? 0) + n);
  return [...all];
}

/** A bird's panel: what can be done with her here, and no more. */
function Panel({ g, b, steps, onClose, onChange, onTry, onTake, onTrick }: { g: Game; b: Bird; steps: boolean; onClose(): void; onChange(): void; onTry(path: number | null): void; onTake(): void; onTrick(id: number): void }) {
  const def = FLOCK[b.kind];
  const thinkOf = useTry(g, b, onTry);
  const friend = friendOf(g, b);
  const says = [onBale(g.map, b) && "On hay: long reach", inDark(g, b) && "In the dark: short reach", isBuried(g, b) && "Stuck under the snow"].filter(Boolean);
  return (
    <div className="panel">
      <div className="panel-head">
        <BirdPicture kind={b.kind} w={70} h={64} />
        <div>
          <b>{def.name}</b>
          <span>{def.role}</span>
        </div>
        <button className="round-btn small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      {says.map((it) => (
        <div key={`${it}`} className="footing">
          {it}
        </div>
      ))}
      {friend && (
        <div className="friend" aria-label={`Friends with ${FLOCK[friend.bird.kind].name}: ${friend.says}`}>
          <BirdPicture kind={friend.bird.kind} w={30} h={30} />
          <span>{friend.says}</span>
        </div>
      )}
      {(def.shot || def.goes) && (
        <div className="aims" role="group" aria-label="Aims at">
          {AIMS.map(([aim, name]) => (
            <button
              key={aim}
              className={b.aim === aim ? "on" : ""}
              onClick={() => {
                sound("tick");
                setAim(g, b.id, aim);
                onChange();
              }}
              aria-pressed={b.aim === aim}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {(steps || heldBack(g, b) !== "unearned") && <TrickCard g={g} t={b} onUse={onTrick} />}
      {steps && def.paths ? (
        [0, 1].map((path) => {
          const bought = b.up[path];
          const next = def.paths![path][bought];
          const it = next ?? def.paths![path][STEPS - 1];
          const open = canUpgrade(b.up, path);
          const cost = next ? stepCost(g, b.kind, path, bought) : 0;
          const poor = g.corn < cost;
          return (
            <div key={path} className={`path p${path}${next && !open ? " shut" : ""}`} {...thinkOf(path)}>
              <div className="pips" aria-label={`${path ? "Blue" : "Red"} rosette, ${bought} of ${STEPS}`}>
                {Array.from({ length: STEPS }, (_, i) => (
                  <i key={i} className={bought > i ? "on" : ""} />
                ))}
              </div>
              <b>{it.name}</b>
              <p>{it.blurb}</p>
              {next && open && g.phase === "build" && (
                <button
                  className={`buy${poor ? " poor" : ""}`}
                  onClick={() => {
                    if (!upgrade(g, b.id, path)) sound("tick");
                    onChange();
                  }}
                  aria-disabled={poor}
                  aria-label={`${next.name}, ${cost} corn`}
                >
                  <Corn size={16} />
                  {cost}
                </button>
              )}
            </div>
          );
        })
      ) : (
        <p className="blurb">{def.tip}</p>
      )}
      {canPickUp(g, b.id) && (
        <button className="big take" onClick={onTake}>
          Take back
        </button>
      )}
    </div>
  );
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
  const game = useRef(first);
  /** How it stood when they were sent, for another try. */
  const sent = useRef<Game | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [selected, setSelected] = useState(0);
  const [trying, setTrying] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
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
    onHold: () => setSelected(0),
    onTap(id) {
      const who = tapped(game.current, id, selected);
      if (who && who !== selected) sound("tap");
      setSelected(who);
    },
    onChange: redraw,
  });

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

  useEffect(() => {
    if (selected && selected !== HIM && ![...withRiders(g.towers), ...g.braziers, ...g.raiders].some((b) => b.id === selected)) setSelected(0);
  });
  useEffect(() => setMuted(store.muted), [store.muted]);
  useEffect(() => startMusic(YARDS[g.map].time), [g.map]);
  useEffect(() => setEnergy(busy ? 1 : 0), [busy]);
  useEffect(() => {
    holdMusic(sheet !== null);
    return () => holdMusic(false);
  }, [sheet]);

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
  const trickDone = (done: boolean, bird: Bird | undefined) => {
    if (!done) {
      sound("tick");
      if (bird && !heldBack(g, bird)) particles.current.word(bird.x, bird.y - 62, "Nobody in reach", CREAM, 17);
    }
    redraw();
  };
  const doKind = (kind: FlockId) =>
    trickDone(
      useKind(g, kind),
      withRiders(g.towers).find((b) => b.kind === kind && !heldBack(g, b)),
    );
  const swingGate = () => {
    unlockAudio();
    if (g.gate && !swing(g)) sound("tick");
    redraw();
  };
  const takeBack = (id: number) => {
    if (!pickUp(g, id)) return;
    sound("crate");
    setSelected(0);
    redraw();
  };
  const faster = () => {
    sound("tick");
    setSpeed((s) => (s >= TOP_SPEED ? 1 : s + 1));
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
    onUndo() {},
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
        <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
          <Icon name={store.muted ? "mute" : "sound"} />
        </button>
        <button className="round-btn" onClick={onBack} aria-label="Back to the puzzles">
          <Icon name="close" />
        </button>
      </div>
      {line && !sheet && <div className={`hint${tricks.length ? " beside" : ""}`}>{line}</div>}
      {tricks.length > 0 && <Tricks tricks={tricks} onUse={doKind} />}
      {!placing && <GateButton g={g} onSwing={swingGate} />}
      <aside className={`side${chosen || fire || quarry || straw ? " picked" : ""}`}>
        {chosen ? (
          <Panel g={g} b={chosen} steps={!!p.steps} onClose={() => setSelected(0)} onChange={redraw} onTry={setTrying} onTake={() => takeBack(chosen.id)} onTrick={(id) => trickDone(useAbility(g, id), birdOf(g, id))} />
        ) : fire ? (
          <div className="panel brazier">
            <div className="panel-head">
              <div>
                <b>Brazier</b>
              </div>
              <button className="round-btn small" onClick={() => setSelected(0)} aria-label="Close">
                <Icon name="close" size={18} />
              </button>
            </div>
            <p className="blurb">Melts the ice and snow near it.</p>
            {canPickUp(g, fire.id) && (
              <button className="big take" onClick={() => takeBack(fire.id)}>
                Take back
              </button>
            )}
          </div>
        ) : quarry ? (
          <RaiderPanel g={g} r={quarry} onClose={() => setSelected(0)} />
        ) : straw ? (
          <ScarecrowPanel g={g} him={straw} onClose={() => setSelected(0)} onMove={() => hold(STRAWMAN)} />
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
        <div className="sheet-back">
          <div className={`sheet puzzle-end ${sheet}`} role="dialog" aria-label={sheet === "won" ? "Solved" : "Not this time"}>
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
          </div>
        </div>
      )}
    </div>
  );
}
