import { useState } from "react";
import type { RuleId } from "../game/types";
import { ROUNDS, YARDS } from "../game/yards";
import { HowTo } from "./HowTo";
import { Icon } from "./Icons";
import { useInstallPrompt } from "./install";
import { Handicaps, Pinned } from "./Medals";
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

export function Title({ store, onPlay, onCarryOn, onRules, onMute, onMusic }: Props) {
  const [how, setHow] = useState(false);
  const [picking, setPicking] = useState(false);
  const install = useInstallPrompt();
  const game = store.game;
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
      <div className="maps">
        {YARDS.map((yard, i) => (
          <button key={yard.name} className="map" onClick={() => onPlay(i)}>
            <YardPicture map={i} w={352} />
            <Pinned medals={store.medals[i]} ruled={store.ruled[i]} />
            <span className="map-name">
              <b>{yard.name}</b>
              <em className={`grade ${yard.grade.toLowerCase()}`}>{yard.grade}</em>
            </span>
            <span className="map-blurb">{yard.blurb}</span>
            <span className="map-best">
              {store.won[i] ? `Held all ${ROUNDS} rounds` : store.best[i] ? `Best: round ${store.best[i]} of ${ROUNDS}` : `${ROUNDS} rounds`}
              {store.best[i] > ROUNDS ? `, and on to ${store.best[i]}` : ""}
            </span>
          </button>
        ))}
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
