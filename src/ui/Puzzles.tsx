import { useState } from "react";
import { BOOKS, PUZZLES, TURNS_AT, isBookOpen, isOpen, solvedOf, yardOf, type Puzzle } from "../game/puzzles";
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

/** The title counts every puzzle there is, and the page those of one book. */
const ALL = BOOKS.flat();
const countOf = (solved: readonly string[], of: readonly Puzzle[]): string => `${solvedOf(solved, of)} of ${of.length} solved`;
export const puzzleLine = ({ solved }: Store): string => countOf(solved, ALL);

/** For the corner of its card: how many, until it is all of them. */
export const puzzleMark = ({ solved }: Store): boolean | number => solvedOf(solved, ALL) === ALL.length || solvedOf(solved, ALL);

/** The book that was open last, to come back to. After a while away it is the one the last to be solved is in. */
let lately: number | undefined;
const bookLast = (solved: readonly string[]): number => {
  for (let i = solved.length - 1; i >= 0; i--) {
    const n = BOOKS.findIndex((book) => book.some((p) => p.id === solved[i]));
    if (n >= 0) return n;
  }
  return 0;
};

/** Something over a puzzle that cannot be played yet. */
const Lock = () => (
  <svg className="lock" width={44} height={44} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7.5 11 V7.5 a4.5 4.5 0 0 1 9 0 V11" fill="none" stroke="#fff6e3" strokeWidth="2.6" />
    <rect x="5" y="10.5" width="14" height="10.5" rx="2.6" fill="#fff6e3" />
    <circle cx="12" cy="15.6" r="1.9" fill="#3f2316" />
  </svg>
);

/** The page of puzzles, a book at a time, and the one being played. */
export function PuzzleScreen({ store, onStore, onQuit }: WayProps) {
  const { solved } = store;
  const [at, setAt] = useState(() => lately ?? bookLast(solved));
  const [playing, setPlaying] = useState<Puzzle | null>(null);
  const turnTo = (n: number) => setAt((lately = n));
  const book = BOOKS[at];
  const canPlay = (p: Puzzle): boolean => {
    const n = BOOKS.findIndex((all) => all.includes(p));
    return isBookOpen(n, solved) && isOpen(BOOKS[n].indexOf(p), solved, BOOKS[n]);
  };
  if (playing) {
    // The one after it, or if there is none the first one still to be done, in this book if it can be.
    const left = [...book, ...ALL].filter((p) => p !== playing && !solved.includes(p.id) && canPlay(p));
    const next = left.find((p) => book.indexOf(p) > book.indexOf(playing)) ?? left[0];
    const go = (p: Puzzle) => {
      turnTo(BOOKS.findIndex((all) => all.includes(p)));
      setPlaying(p);
    };
    return <PuzzlePlay key={playing.id} p={playing} store={store} onStore={onStore} onBack={() => setPlaying(null)} onNext={next && (() => go(next))} />;
  }
  const more = at > 0 && !isBookOpen(at, solved) ? TURNS_AT - solvedOf(solved, BOOKS[at - 1]) : 0;
  return (
    <div className="title puzzles">
      <header>
        <h2>Puzzles</h2>
        <span>{more ? `Solve ${more} more in Book ${at} to open this` : countOf(solved, book)}</span>
        <div className="halves" role="group" aria-label="Which book">
          {BOOKS.map((_, n) => (
            <button
              key={n}
              className={n === at ? "on" : ""}
              onClick={() => {
                sound("tick");
                turnTo(n);
              }}
              aria-pressed={n === at}
            >
              {`Book ${n + 1}`}
            </button>
          ))}
        </div>
        <button className="round-btn" onClick={onQuit} aria-label="Back to the title">
          <Icon name="close" size={26} />
        </button>
      </header>
      <div className="puzzle-list" role="group" aria-label={`Puzzles, book ${at + 1}`}>
        {book.map((p, i) => {
          const done = solved.includes(p.id);
          const open = canPlay(p);
          return (
            <button
              key={p.id}
              className={done ? "done" : open ? "" : "shut"}
              disabled={!open}
              onClick={() => {
                sound("pick");
                setPlaying(p);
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
