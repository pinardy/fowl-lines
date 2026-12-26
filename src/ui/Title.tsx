import type { Game } from "../game/types";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ROUNDS, YARDS } from "../game/yards";
import { HowTo } from "./HowTo";
import { SoundButtons, SureButton } from "./Bits";
import { useInstallPrompt } from "./install";
import { Handicaps, Medal, Pinned } from "./Medals";
import { BirdPicture, YardPicture } from "./Pictures";
import type { Change, Store } from "./store";
import { CodeSheet, SendSheet, type Swapping } from "./Swap";
import { Shelf, TrophyButton } from "./Trophies";
import { WAYS, goingOn, type WayDef } from "./ways";

interface Props {
  store: Store;
  onPlay(map: number): void;
  onCarryOn(): void;
  /** Plays something that is not a yard. If there is one to go on with it is that one, unless it is to be a new one. */
  onWay(way: WayDef, again: boolean): void;
  onStore: Change;
  /** Plays a friend's field. What the page was opened with, if that was one, is `sent`, until it has been seen to. */
  onVisit(g: Game): void;
  sent: string;
  onSeen(): void;
}

/** How far a yard has been held. */
const bestOf = ({ won, best }: Store, map: number): string =>
  best[map] > ROUNDS ? `Held all ${ROUNDS} rounds, and on to ${best[map]}` : won[map] ? `Held all ${ROUNDS} rounds` : best[map] ? `Best: round ${best[map]} of ${ROUNDS}` : `${ROUNDS} rounds to hold`;

/** What was picked last, to come back to after a game: the yard, the other thing to play, and which of the two halves was up. */
let lately: number | undefined;
let lastWay: WayDef | undefined;
let half: "yards" | "ways" | undefined;

export function Title({ store, onPlay, onCarryOn, onWay, onStore, onVisit, sent, onSeen }: Props) {
  const [how, setHow] = useState(false);
  const [picking, setPicking] = useState(false);
  const [swapping, setSwapping] = useState<Swapping | null>(null);
  const [shelf, setShelf] = useState(false);
  const install = useInstallPrompt();
  const game = store.game;
  // To begin with: the yard that was being played, or else the first one not held yet.
  const [picked, setPicked] = useState(() => lately ?? game?.map ?? Math.max(0, store.won.indexOf(false)));
  const pick = (map: number) => setPicked((lately = map));
  const [way, setWay] = useState(() => lastWay ?? WAYS.find((w) => goingOn(w, store) ?? (w.id === "field" && store.visit)) ?? WAYS[0]);
  const [yards, setYards] = useState(() => (half ? half === "yards" : !!game || !(goingOn(way, store) ?? store.visit)));
  const turn = (to: boolean) => {
    half = to ? "yards" : "ways";
    setYards(to);
  };
  const yard = YARDS[picked];
  const going = goingOn(way, store);
  // There are more yards than there is room for, so the strip begins where the picked one can be seen.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = strip.current?.querySelector<HTMLElement>(".on");
    if (on) strip.current!.scrollLeft = on.offsetLeft - (strip.current!.clientWidth - on.offsetWidth) / 2;
  }, [yards]);
  // One that was only half showing slides into view when it is picked.
  const show = (at: HTMLElement) => {
    const box = strip.current!;
    const edge = 90;
    const by = Math.min(0, at.offsetLeft - box.scrollLeft - edge) || Math.max(0, at.offsetLeft + at.offsetWidth - box.scrollLeft - box.clientWidth + edge);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (by) box.scrollBy({ left: by, behavior: still ? "auto" : "smooth" });
  };
  return (
    <div className="title">
      <header>
        <div className="mascot">
          <BirdPicture kind="henrietta" w={104} h={104} />
        </div>
        <div>
          <h1>Fowl Lines</h1>
          <p>The raiders have a path to the henhouse. Line it with chickens.</p>
        </div>
        <div className="halves" role="group" aria-label="What to play">
          <button className={yards ? "on" : ""} onClick={() => turn(true)} aria-pressed={yards}>
            Yards
          </button>
          <button className={yards ? "" : "on"} onClick={() => turn(false)} aria-pressed={!yards}>
            More to play
          </button>
        </div>
        <div className="title-buttons">
          <SoundButtons store={store} onStore={onStore} />
        </div>
      </header>
      {yards ? (
        <div ref={strip} className="yard-list" role="group" aria-label="Yards" style={{ "--across": Math.ceil(YARDS.length / 2) } as CSSProperties}>
          {YARDS.map(({ name, grade }, i) => (
            <button key={name} className={i === picked ? "on" : ""} onClick={(e) => {
                pick(i);
                show(e.currentTarget);
              }}
              aria-pressed={i === picked} aria-label={`${name}, ${grade}. ${bestOf(store, i)}.`}>
              <YardPicture map={i} w={280} first={i === picked} />
              {store.won[i] ? <Medal id="held" size={34} /> : store.best[i] > 0 && <em>{store.best[i]}</em>}
              <span>{name}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="way-list" role="group" aria-label="More to play">
          {WAYS.map((w) => {
            const mark = w.mark(store);
            return (
              <button key={w.id} className={w === way ? "on" : ""} onClick={() => setWay((lastWay = w))} aria-pressed={w === way} aria-label={`${w.name}. ${w.line(store)}`}>
                <w.Picture />
                {mark === true ? <Medal id="held" size={34} /> : mark !== false && mark > 0 && <em>{mark}</em>}
                <span>{w.name}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="yard-card" aria-live="polite">
        {yards ? (
          <>
            <div>
              <h2>
                {yard.name}
                <em className={`grade ${yard.grade.toLowerCase()}`}>{yard.grade}</em>
              </h2>
              <p>{bestOf(store, picked)}</p>
            </div>
            <p className="yard-blurb">{yard.blurb}</p>
            {store.medals[picked].length > 0 && <Pinned medals={store.medals[picked]} ruled={store.ruled[picked]} />}
            <button className="big" onClick={() => onPlay(picked)} aria-label={`Play ${yard.name}`}>
              Play
            </button>
          </>
        ) : (
          <>
            <div>
              <h2>{way.name}</h2>
              <p>{way.line(store)}</p>
            </div>
            {way.extra?.(store, setSwapping)}
            {going && (
              <SureButton key={way.id} again="Tap again" onSure={() => onWay(way, true)}>
                Start again
              </SureButton>
            )}
            <button className="big" onClick={() => onWay(way, false)} aria-label={`${going ? "Go on with" : "Play"}: ${way.name}`}>
              {going ? "Go on" : "Play"}
            </button>
          </>
        )}
      </div>
      <footer>
        {game && (
          <button className="big" onClick={onCarryOn}>
            {"Carry on: "}
            {YARDS[game.map].name}
            {", round "}
            {game.phase === "won" ? game.round : game.round + 1}
          </button>
        )}
        <button className="big plain" onClick={() => setHow(true)}>
          How to play
        </button>
        <button className={`big plain${store.rules.length ? " lit" : ""}`} onClick={() => setPicking(true)}>
          {store.rules.length ? `Handicaps: ${store.rules.length} on` : "Handicaps"}
        </button>
        <TrophyButton store={store} onOpen={() => setShelf(true)} />
        {install && (
          <button className="big plain" onClick={install}>
            Install
          </button>
        )}
      </footer>
      {picking && <Handicaps rules={store.rules} onRules={(rules) => onStore(() => ({ rules }))} onClose={() => setPicking(false)} />}
      {swapping === "send" && store.open && <SendSheet g={store.open} onClose={() => setSwapping(null)} />}
      {(swapping === "code" || sent) && (
        <CodeSheet
          key={sent}
          store={store}
          sent={sent}
          onPlay={(g) => {
            // That is where it is to be found again.
            lastWay = WAYS.find((w) => w.id === "field");
            half = "ways";
            onVisit(g);
          }}
          onClose={() => {
            setSwapping(null);
            onSeen();
          }}
        />
      )}
      {shelf && <Shelf store={store} onBring={(trophy) => onStore(() => ({ trophy }))} onClose={() => setShelf(false)} />}
      {how && <HowTo onClose={() => setHow(false)} />}
    </div>
  );
}
