import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { DUEL_RAIDS, canGoBack, goBack, goOn, holderOf, hoard, newDuel, other, partsOf, theirsOf, winnerOf, SIDES, type Duel, type Side } from "../game/duel";
import { raidOf } from "../game/fox";
import { startMusic } from "../audio/music";
import { unlockAudio } from "../audio/sounds";
import { Flag, Hen, MenuButton, NAMES, PauseDuel, Phone, Raider, Score, Step, colourOf, useSettled } from "./DuelBits";
import { DuelGuard } from "./DuelGuard";
import { Egg, Icon } from "./Icons";
import { Medal } from "./Medals";
import { sound } from "./noises";
import { BRISK, Raid, useTimer } from "./Raid";
import type { Change, Store } from "./store";

// A game between two players, one page after another: pass the phone, raid theirs, see to your own, and round again. Whoever
// has the phone is the colour of whatever is on it.

/** How long the end of a raid is looked at before anything is said about it, in milliseconds. */
const SAVOUR = 1200;

interface Props {
  map: number;
  first: Side;
  wins: readonly [number, number];
  store: Store;
  onStore: Change;
  onWon(side: Side): void;
  onAgain(): void;
  onQuit(): void;
}

export function DuelGame({ map, first, wins, store, onStore, onWon, onAgain, onQuit }: Props) {
  const [d] = useState(() => newDuel(map, first));
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [paused, setPaused] = useState(false);
  /** The raid that has just been watched is over. */
  const [raided, setRaided] = useState(false);
  const [told, setTold] = useState(false);
  const pace = useRef(BRISK);
  const side = holderOf(d);

  const next = () => {
    unlockAudio();
    goOn(d);
    setRaided(false);
    setTold(false);
    setPaused(false);
    if (d.part === "end") {
      const won = winnerOf(d);
      sound(won === null ? "bell" : "win");
      if (won !== null) onWon(won);
    } else sound("pick");
    redraw();
  };
  useTimer(raided && !told, SAVOUR, () => {
    // Nobody has anything to do after the last of them, so the end is all there is to say.
    if (d.turn === DUEL_RAIDS * 2) return next();
    sound(theirsOf(d).news?.eggs ? "bell3" : "down");
    setTold(true);
  });
  const passing = d.part === "pass" || d.part === "end";
  useEffect(() => {
    if (passing) startMusic("menu");
  }, [passing]);

  const pause = paused && <PauseDuel onResume={() => setPaused(false)} onQuit={onQuit} />;
  if (d.part === "end") return <End d={d} wins={wins} onAgain={onAgain} onQuit={onQuit} />;
  if (d.part === "pass")
    return (
      <Pass
        key={d.turn}
        d={d}
        side={side}
        onReady={next}
        onMenu={() => setPaused(true)}
        onBack={() => {
          if (!goBack(d)) return;
          sound("tap");
          redraw();
        }}
      >
        {pause}
      </Pass>
    );
  if (d.part === "guard") return <DuelGuard key={`${d.turn}g`} d={d} store={store} onStore={onStore} paused={paused} onMenu={setPaused} onDone={next} sheet={pause} />;
  const n = theirsOf(d);
  return (
    <Raid
      key={`${d.turn}r`}
      n={n}
      store={store}
      onStore={onStore}
      sheet={paused ? "pause" : told ? "told" : null}
      onMenu={(open) => !told && setPaused(open)}
      onHeld={() => setRaided(true)}
      onChange={() => (n.over ? setRaided(true) : redraw())}
      done={raided}
      pace={pace}
      className={`duel ${colourOf(side)}`}
      counter={<Score d={d} now={side} size={28} />}
    >
      {(thaw) => (
        <>
          <Flag side={other(side)} />
          {paused && (
            <PauseDuel
              onResume={() => {
                setPaused(false);
                thaw();
              }}
              onQuit={onQuit}
            />
          )}
          {told && <Told side={side} eggs={n.news?.eggs ?? 0} guards={partsOf(d).includes("guard")} onNext={next} />}
        </>
      )}
    </Raid>
  );
}

/** Between one player and the other. It says who is to have the phone, and what for, and nothing can be seen behind it. */
function Pass({ d, side, onReady, onBack, onMenu, children }: { d: Duel; side: Side; onReady(): void; onBack(): void; onMenu(): void; children: ReactNode }) {
  const ready = useSettled(onReady);
  const parts = partsOf(d);
  const start = d.turn === 0;
  const raid = Math.min(DUEL_RAIDS, raidOf(theirsOf(d)));
  return (
    <div className={`duel-page ${colourOf(side)}`}>
      <header>
        {canGoBack(d) && (
          <button className="round-btn" onClick={onBack} aria-label={`Back to ${NAMES[other(side)]}'s flock`}>
            <Icon name="undo" />
          </button>
        )}
        {!start && <Score d={d} size={44} />}
        <MenuButton onMenu={onMenu} />
      </header>
      <div className="duel-who">
        {parts[0] === "raid" ? <Raider side={side} h={300} moon /> : <Hen side={side} h={300} moon />}
        <div>
          <span>{start ? "First up" : "Pass the phone to"}</span>
          <h1>{NAMES[side]}</h1>
        </div>
      </div>
      <ol className="duel-steps">
        {start ? (
          <>
            <Step picture={<Hen side={side} h={92} />}>Set out a flock</Step>
            <Step picture={<Phone h={84} />}>Pass it on</Step>
            <Step picture={<Raider side={side} h={92} />}>Raid theirs</Step>
          </>
        ) : (
          <>
            {parts.includes("raid") && <Step picture={<Raider side={side} h={92} />}>{raid === DUEL_RAIDS ? "Last raid" : `Raid ${raid} of ${DUEL_RAIDS}`}</Step>}
            {parts.includes("guard") && <Step picture={<Hen side={side} h={92} />}>Your flock</Step>}
          </>
        )}
      </ol>
      <button className="big" onClick={ready}>
        {`I'm ${NAMES[side]}`}
      </button>
      {children}
    </div>
  );
}

/** What came of a raid, and what is next. */
function Told({ side, eggs, guards, onNext }: { side: Side; eggs: number; guards: boolean; onNext(): void }) {
  const go = useSettled(onNext);
  return (
    <div className="sheet-back">
      <div className={`sheet duel-told ${colourOf(side)}`} role="dialog" aria-label={`${NAMES[side]} got ${eggs} eggs`}>
        <Raider side={side} h={190} moon />
        <p>
          <Egg size={74} />
          <b>{`+${eggs}`}</b>
        </p>
        <button className="big" onClick={go}>
          {guards ? <Hen side={side} h={64} /> : <Phone h={52} />}
          {guards ? "Now your flock" : "Pass it on"}
        </button>
      </div>
    </div>
  );
}

function End({ d, wins, onAgain, onQuit }: { d: Duel; wins: readonly [number, number]; onAgain(): void; onQuit(): void }) {
  const won = winnerOf(d);
  const again = useSettled(onAgain);
  const quit = useSettled(onQuit);
  const played = wins[0] + wins[1] > 1;
  return (
    <div className="duel-end" role="dialog" aria-label={won === null ? "A draw" : `${NAMES[won]} wins`}>
      <h1>{won === null ? "A draw!" : `${NAMES[won]} wins!`}</h1>
      <div className="duel-halves">
        {SIDES.map((side) => (
          <section key={side} className={`${colourOf(side)}${won === side ? " won" : won === null ? "" : " lost"}`} aria-label={`${NAMES[side]}: ${hoard(d, side)} eggs`}>
            <Raider side={side} h={won === side ? 260 : 200} moon />
            <p>
              <Egg size={won === side ? 84 : 66} />
              <b>{hoard(d, side)}</b>
            </p>
            {won === side && <Medal id={side ? "eggs" : "held"} size={96} />}
            {played && <span className="duel-wins">{`Won ${wins[side]}`}</span>}
          </section>
        ))}
      </div>
      <div className="end-row">
        <button className="big" onClick={again}>
          Again
        </button>
        <button className="big plain" onClick={quit}>
          Another yard
        </button>
      </div>
    </div>
  );
}
