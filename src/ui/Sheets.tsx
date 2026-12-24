import type { Game } from "../game/types";
import { ROUNDS, YARDS } from "../game/yards";
import { BirdPicture, RaiderPicture } from "./Pictures";

export function PauseSheet({ g, onResume, onRestart, onHow, onQuit }: { g: Game; onResume(): void; onRestart(): void; onHow(): void; onQuit(): void }) {
  return (
    <div className="sheet-back">
      <div className="sheet" role="dialog" aria-label="Paused">
        <h2>Paused</h2>
        <p>
          {YARDS[g.map].name}
          {", round "}
          {Math.max(1, g.phase === "wave" ? g.round + 1 : g.round)}
          {". "}
          {g.eggs}
          {" eggs left."}
        </p>
        <button className="big" onClick={onResume}>
          Carry on
        </button>
        <button className="big plain" onClick={onHow}>
          How to play
        </button>
        <button className="big plain" onClick={onRestart}>
          Start this yard again
        </button>
        <button className="big plain" onClick={onQuit}>
          Save and leave
        </button>
      </div>
    </div>
  );
}

/** How it ended, one way or the other. */
export function EndSheet({ g, won, onAgain, onQuit, onOnward }: { g: Game; won: boolean; onAgain(): void; onQuit(): void; onOnward(): void }) {
  return (
    <div className="sheet-back">
      <div className="sheet" role="dialog" aria-label={won ? "You held the yard" : "The henhouse is empty"}>
        <div className="end-bird">{won ? <BirdPicture kind="rusty" w={110} h={110} /> : <RaiderPicture kind="fox" w={130} h={90} />}</div>
        <h2>{won ? "The yard is held" : "The henhouse is empty"}</h2>
        <p>
          {won
            ? `All ${ROUNDS} rounds of ${YARDS[g.map].name}, with ${g.eggs} ${g.eggs === 1 ? "egg" : "eggs"} to spare and ${g.seenOff} raiders seen off.`
            : `${YARDS[g.map].name} fell in round ${g.round + 1}. ${g.seenOff} raiders were seen off first.`}
        </p>
        {won && (
          <button className="big" onClick={onOnward}>
            Keep going
          </button>
        )}
        <button className={`big${won ? " plain" : ""}`} onClick={onAgain}>
          {won ? "Play it again" : "Try again"}
        </button>
        <button className="big plain" onClick={onQuit}>
          Back to the yards
        </button>
      </div>
    </div>
  );
}
