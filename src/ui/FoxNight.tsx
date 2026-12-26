import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { eggsOf, newNight, starsFor, type Night } from "../game/fox";
import { YARDS } from "../game/yards";
import { PauseMenu, Sheet, SureButton } from "./Bits";
import { BooPicture, Haul, HowlPicture, Stars } from "./FoxBits";
import { Egg } from "./Icons";
import { sound } from "./noises";
import { RaiderPicture } from "./Pictures";
import { Raid } from "./Raid";
import type { Change, Store } from "./store";
import { useAfter } from "./useAfter";

// A night as the fox: a raid is lined up, then watched, then the flock mends itself, five times over. The raids themselves
// are in Raid.tsx.

type Sheet = "how" | "pause" | "end" | null;

/** How long the end of the last raid is looked at before the sheet goes up, in milliseconds. */
const SAVOUR = 1300;

/** What it takes to play, for the first time only: three pictures, and as few words. */
const STEPS: [picture: ReactNode, name: string, text: string][] = [
  [<RaiderPicture key="fox" kind="bucket" w={150} h={110} />, "Line them up", "They go in the order you tap."],
  [
    <span key="tricks">
      <HowlPicture />
      <BooPicture />
    </span>,
    "Help them past",
    "Howl, and they run. Tap a bird to scare her.",
  ],
  [<Egg key="egg" size={110} />, "Get the eggs out", "The flock learns, so keep changing."],
];

interface Props {
  map: number;
  store: Store;
  onStore: Change;
  onAgain(): void;
  onQuit(): void;
}

export function FoxNight({ map, store, onStore, onAgain, onQuit }: Props) {
  const night = useRef<Night>(null as unknown as Night);
  night.current ??= newNight(map);
  const n = night.current;
  const [, redraw] = useReducer((k) => k + 1, 0);
  const [sheet, setSheet] = useState<Sheet>(store.foxed ? null : "how");
  // What the best was before tonight.
  const before = useRef(store.stolen[map]);

  // The most eggs ever got out of here. It can be written down at any time, and any number of times.
  const keep = useCallback(() => {
    const eggs = eggsOf(night.current);
    onStore((s) => (eggs > s.stolen[map] ? { stolen: s.stolen.map((old, i) => (i === map ? eggs : old)) } : {}));
  }, [map, onStore]);
  useEffect(() => {
    window.addEventListener("pagehide", keep);
    return () => window.removeEventListener("pagehide", keep);
  }, [keep]);

  useAfter(n.over && sheet !== "end", SAVOUR, () => {
    keep();
    sound(starsFor(map, eggsOf(n)) ? "win" : "lose");
    setSheet("end");
  });

  return (
    <Raid
      n={n}
      store={store}
      onStore={onStore}
      sheet={sheet}
      onMenu={(open) => (sheet === null || sheet === "pause") && setSheet(open ? "pause" : null)}
      onHeld={keep}
      onChange={redraw}
      counter={
        <div className="chip fox-haul" role="status" aria-label={`${eggsOf(n)} of ${YARDS[map].eggs} eggs`}>
          <Haul map={map} eggs={eggsOf(n)} size={28} />
        </div>
      }
    >
      {(thaw) => (
        <>
          {sheet === "how" && (
            <Sheet says="Be the fox" className="fox-how">
              <ol>
                {STEPS.map(([picture, name, text]) => (
                  <li key={name}>
                    {picture}
                    <b>{name}</b>
                    <p>{text}</p>
                  </li>
                ))}
              </ol>
              <button
                className="big"
                onClick={() => {
                  onStore(() => ({ foxed: true }));
                  setSheet(null);
                }}
              >
                Got it
              </button>
            </Sheet>
          )}
          {sheet === "pause" && (
            <PauseMenu
              onResume={() => {
                setSheet(null);
                thaw();
              }}
            >
              <SureButton
                again="Tap again to start over"
                onSure={() => {
                  keep();
                  onAgain();
                }}
              >
                Start again
              </SureButton>
              <button
                className="big plain"
                onClick={() => {
                  keep();
                  onQuit();
                }}
              >
                Leave
              </button>
            </PauseMenu>
          )}
          {sheet === "end" && <End map={map} eggs={eggsOf(n)} before={before.current} onAgain={onAgain} onQuit={onQuit} />}
        </>
      )}
    </Raid>
  );
}

/** How the night went. */
function End({ map, eggs, before, onAgain, onQuit }: { map: number; eggs: number; before: number; onAgain(): void; onQuit(): void }) {
  const all = eggs >= YARDS[map].eggs;
  return (
    <Sheet says={`${eggs} eggs`} className="end fox-end">
      <h2>{all ? "Every last egg!" : eggs ? "Off into the night" : "Not one egg"}</h2>
      <Stars lit={starsFor(map, eggs)} size={110} />
      <p className="fox-total">
        <Egg size={56} />
        <b>{eggs}</b>
        {` of ${YARDS[map].eggs}`}
        {eggs > before ? <em>New best</em> : before > eggs && <em className="old">{`Best ${before}`}</em>}
      </p>
      <div className="end-row">
        <button className="big" onClick={onAgain}>
          Again
        </button>
        <button className="big plain" onClick={onQuit}>
          Another yard
        </button>
      </div>
    </Sheet>
  );
}
