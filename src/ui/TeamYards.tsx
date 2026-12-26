import { useEffect, useRef, type CSSProperties } from "react";
import type { Game } from "../game/types";
import { YARDS } from "../game/yards";
import { Icon } from "./Icons";
import { Medal } from "./Medals";
import { Drawing, YardPicture } from "./Pictures";
import type { Store } from "./store";
import { paintAgainst, paintSameSide } from "../render/team";

// Before two players begin: whether they are on the same side, and if they are, which yard it is to be.

const PICTURE = { w: 560, h: 460, sharp: 2, loose: true, className: "way-picture" };

const BackButton = ({ onBack }: { onBack(): void }) => (
  <button className="round-btn fox-back" onClick={onBack} aria-label="Back">
    <Icon name="undo" size={30} />
  </button>
);

export function PickSides({ store, onSame, onAgainst, onBack }: { store: Store; onSame(): void; onAgainst(): void; onBack(): void }) {
  const { best, won } = store.team;
  return (
    <div className="title fox-yards">
      <header>
        <BackButton onBack={onBack} />
        <h2>Two players</h2>
      </header>
      <div className="way-list pick-sides" role="group" aria-label="Two players">
        <button onClick={onSame} aria-label={`Same side.${won ? " Held to the end." : best ? ` Best: round ${best}.` : ""}`}>
          <Drawing {...PICTURE} paint={(ctx) => paintSameSide(ctx, PICTURE.w, PICTURE.h)} />
          {won ? <Medal id="held" size={52} /> : best > 0 && <em>{best}</em>}
          <span>Same side</span>
        </button>
        <button onClick={onAgainst}>
          <Drawing {...PICTURE} paint={(ctx) => paintAgainst(ctx, PICTURE.w, PICTURE.h)} />
          <span>Against each other</span>
        </button>
      </div>
    </div>
  );
}

/** The yard played last, to come back to. */
let lately = 0;

/** Any of the yards, or the game that was going on. */
export function TeamYards({ kept, onPlay, onCarryOn, onBack }: { kept: Game | null; onPlay(map: number): void; onCarryOn(): void; onBack(): void }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = strip.current?.children[lately] as HTMLElement | undefined;
    if (on) strip.current!.scrollLeft = on.offsetLeft - (strip.current!.clientWidth - on.offsetWidth) / 2;
  }, []);
  return (
    <div className="title fox-yards">
      <header>
        <BackButton onBack={onBack} />
        <h2>Pick a yard</h2>
        {kept && (
          <button className="big team-on" onClick={onCarryOn}>
            {`Carry on: ${YARDS[kept.map].name}, round ${kept.phase === "won" ? kept.round : kept.round + 1}`}
          </button>
        )}
      </header>
      <div ref={strip} className="yard-list" role="group" aria-label="Yards" style={{ "--across": Math.ceil(YARDS.length / 2) } as CSSProperties}>
        {YARDS.map(({ name, grade }, map) => (
          <button
            key={name}
            onClick={() => {
              lately = map;
              onPlay(map);
            }}
            aria-label={`${name}, ${grade}`}
          >
            <YardPicture map={map} w={280} first={map === lately} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
