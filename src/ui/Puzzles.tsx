import { useState } from "react";
import { PUZZLES, isOpen, solvedOf, yardOf } from "../game/puzzles";
import { Medal } from "./Medals";
import { BirdPicture, RaiderPicture, YardPicture } from "./Pictures";
import { Icon } from "./Icons";
import { sound } from "./noises";
import { PuzzlePlay } from "./PuzzlePlay";
import type { Store } from "./store";
import type { WayProps } from "./ways";

// The puzzles: their card on the title, and the page they are all on. Playing one is in PuzzlePlay.tsx.

/** For its card on the title. */
export const PuzzlePicture = () => (
  <div className="way-picture puzzle-picture" aria-hidden="true">
    <YardPicture map={yardOf(PUZZLES[0])} w={280} />
    <BirdPicture kind="pip" w={120} h={120} />
    <b>?</b>
    <RaiderPicture kind="fox" w={120} h={84} />
  </div>
);

export const puzzleLine = ({ solved }: Store): string => `${solvedOf(solved)} of ${PUZZLES.length} solved`;

/** For the corner of its card: how many, until it is all of them. */
export const puzzleMark = ({ solved }: Store): boolean | number => solvedOf(solved) === PUZZLES.length || solvedOf(solved);

/** Something over a puzzle that cannot be played yet. */
const Lock = () => (
  <svg className="lock" width={44} height={44} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7.5 11 V7.5 a4.5 4.5 0 0 1 9 0 V11" fill="none" stroke="#fff6e3" strokeWidth="2.6" />
    <rect x="5" y="10.5" width="14" height="10.5" rx="2.6" fill="#fff6e3" />
    <circle cx="12" cy="15.6" r="1.9" fill="#3f2316" />
  </svg>
);

/** The page of puzzles, and the one being played. */
export function PuzzleScreen({ store, onStore, onQuit }: WayProps) {
  const [playing, setPlaying] = useState<number | null>(null);
  const { solved } = store;
  if (playing !== null) {
    // The one after it, or if there is none the first one still to be done.
    const left = PUZZLES.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== playing && !solved.includes(p.id) && isOpen(i, solved));
    const next = left.find(({ i }) => i > playing) ?? left[0];
    return <PuzzlePlay key={PUZZLES[playing].id} p={PUZZLES[playing]} store={store} onStore={onStore} onBack={() => setPlaying(null)} onNext={next && (() => setPlaying(next.i))} />;
  }
  return (
    <div className="title puzzles">
      <header>
        <h2>Puzzles</h2>
        <span>{puzzleLine(store)}</span>
        <button className="round-btn" onClick={onQuit} aria-label="Back to the title">
          <Icon name="close" size={26} />
        </button>
      </header>
      <div className="puzzle-list" role="group" aria-label="Puzzles">
        {PUZZLES.map((p, i) => {
          const done = solved.includes(p.id);
          const open = isOpen(i, solved);
          return (
            <button
              key={p.id}
              className={done ? "done" : open ? "" : "shut"}
              disabled={!open}
              onClick={() => {
                sound("pick");
                setPlaying(i);
              }}
              aria-label={`${i + 1}. ${p.name}, ${p.yard}. ${done ? "Solved" : open ? "Not solved yet" : "Not open yet"}.`}
            >
              <div aria-hidden="true">
                <YardPicture map={yardOf(p)} w={240} />
                <BirdPicture kind={p.face[0]} w={76} h={76} />
                <RaiderPicture kind={p.face[1]} w={84} h={62} />
                {!open && <Lock />}
              </div>
              {done && <Medal id="held" size={36} />}
              <span>{p.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
