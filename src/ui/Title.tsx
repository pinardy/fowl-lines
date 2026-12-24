import { useState } from "react";
import type { RuleId } from "../game/types";
import { ROUNDS, YARDS } from "../game/yards";
import { HowTo } from "./HowTo";
import { Icon } from "./Icons";
import { useInstallPrompt } from "./install";
import { Handicaps, Medal, Pinned } from "./Medals";
import { BirdPicture, YardPicture } from "./Pictures";
import type { Store } from "./store";

interface Props {
  store: Store;
  onPlay(map: number): void;
  onCarryOn(): void;
  onRules(rules: RuleId[]): void;
  onMute(): void;
  onMusic(): void;
}

/** How far a yard has been held. */
const bestOf = ({ won, best }: Store, map: number): string =>
  best[map] > ROUNDS ? `Held all ${ROUNDS} rounds, and on to ${best[map]}` : won[map] ? `Held all ${ROUNDS} rounds` : best[map] ? `Best: round ${best[map]} of ${ROUNDS}` : `${ROUNDS} rounds to hold`;

/** The yard that was picked last, to come back to after a game. */
let lately: number | undefined;

export function Title({ store, onPlay, onCarryOn, onRules, onMute, onMusic }: Props) {
  const [how, setHow] = useState(false);
  const [picking, setPicking] = useState(false);
  const install = useInstallPrompt();
  const game = store.game;
  // To begin with: the yard that was being played, or else the first one not held yet.
  const [picked, setPicked] = useState(() => lately ?? game?.map ?? Math.max(0, store.won.indexOf(false)));
  const pick = (map: number) => setPicked((lately = map));
  const yard = YARDS[picked];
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
        <div className="title-buttons">
          <button
            className={`round-btn${store.music && !store.muted ? "" : " off"}`}
            onClick={onMusic}
            aria-label={store.music && !store.muted ? "Music off" : "Music on"}
          >
            <Icon name="music" />
          </button>
          <button className="round-btn" onClick={onMute} aria-label={store.muted ? "Sound on" : "Sound off"}>
            <Icon name={store.muted ? "mute" : "sound"} />
          </button>
        </div>
      </header>
      <div className="yards">
        <div className="yard-list" role="group" aria-label="Yards">
          {YARDS.map(({ name, grade }, i) => (
            <button key={name} className={i === picked ? "on" : ""} onClick={() => pick(i)} aria-pressed={i === picked} aria-label={`${name}, ${grade}. ${bestOf(store, i)}.`}>
              <YardPicture map={i} w={240} />
              {store.won[i] ? <Medal id="held" size={34} /> : store.best[i] > 0 && <em>{store.best[i]}</em>}
              <span>{name}</span>
            </button>
          ))}
        </div>
        <div className="yard-card" aria-live="polite">
          <div className="yard-view">
            <YardPicture map={picked} w={460} first />
            {store.medals[picked].length > 0 && <Pinned medals={store.medals[picked]} ruled={store.ruled[picked]} />}
          </div>
          <h2>
            {yard.name}
            <em className={`grade ${yard.grade.toLowerCase()}`}>{yard.grade}</em>
          </h2>
          <p>{bestOf(store, picked)}</p>
          <p className="yard-blurb">{yard.blurb}</p>
          <button className="big" onClick={() => onPlay(picked)} aria-label={`Play ${yard.name}`}>
            Play
          </button>
        </div>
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
        {install && (
          <button className="big plain" onClick={install}>
            Install
          </button>
        )}
      </footer>
      {picking && <Handicaps rules={store.rules} onRules={onRules} onClose={() => setPicking(false)} />}
      {how && <HowTo onClose={() => setHow(false)} />}
    </div>
  );
}
