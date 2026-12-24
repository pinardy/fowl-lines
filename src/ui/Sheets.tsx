import type { Game, MedalId } from "../game/types";
import { latestRound, roundsOut } from "../game/overlap";
import { ROUNDS, YARDS } from "../game/yards";
import { PerkList } from "./Market";
import { MedalRow, ruleNames } from "./Medals";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { useTwice } from "./useTwice";

/** The round being played, or the first and last of them if some were sent early. */
export function roundName(g: Game, between: string = "–"): string {
  const [first, last] = roundsOut(g);
  return first === last ? `${last}` : `${first}${between}${last}`;
}

/** Whether there is nothing in a yard yet that anybody would miss. */
const untouched = (g: Game): boolean => !g.round && !g.sent && !g.towers.length && !g.braziers.length;

export function PauseSheet({ g, onResume, onRestart, onHow, onQuit }: { g: Game; onResume(): void; onRestart(): void; onHow(): void; onQuit(): void }) {
  const again = useTwice(onRestart, untouched(g));
  return (
    <div className="sheet-back">
      <div className={`sheet${g.perks.length ? " with-perks" : ""}`} role="dialog" aria-label="Paused">
        <h2>Paused</h2>
        <p>
          {YARDS[g.map].name}
          {latestRound(g) > g.round + 1 ? ", rounds " : ", round "}
          {roundName(g, " to ")}
          {". "}
          {g.eggs}
          {" eggs left."}
          {g.rules.length > 0 && ` Playing with ${ruleNames(g.rules)}.`}
        </p>
        {g.perks.length > 0 && <PerkList perks={g.perks} />}
        <button className="big" onClick={onResume}>
          Carry on
        </button>
        <button className="big plain" onClick={onHow}>
          How to play
        </button>
        <button className={`big ${again.armed ? "lit" : "plain"}`} onClick={again.tap}>
          {again.armed ? "Tap again to start over" : "Start this yard again"}
        </button>
        <button className="big plain" onClick={onQuit}>
          Save and leave
        </button>
      </div>
    </div>
  );
}

/** How it ended, one way or the other. */
export function EndSheet({ g, won, medals, fresh, onAgain, onQuit, onOnward }: {
  g: Game;
  won: boolean;
  /** The medals this yard has ever been won with, and those that are new. */
  medals: readonly MedalId[];
  fresh: readonly MedalId[];
  onAgain(): void;
  onQuit(): void;
  onOnward(): void;
}) {
  return (
    <div className="sheet-back">
      <div className="sheet" role="dialog" aria-label={won ? "You held the yard" : "The henhouse is empty"}>
        <div className="end-bird">{won ? <BirdPicture kind="rusty" w={90} h={90} /> : <RaiderPicture kind="fox" w={130} h={90} />}</div>
        <h2>{won ? "The yard is held" : "The henhouse is empty"}</h2>
        <p>
          {won
            ? `All ${ROUNDS} rounds of ${YARDS[g.map].name}, with ${g.eggs} ${g.eggs === 1 ? "egg" : "eggs"} to spare and ${g.seenOff} raiders seen off.`
            : `${YARDS[g.map].name} fell in round ${g.round + 1}. ${g.seenOff} raiders were seen off first.`}
          {won && g.rules.length > 0 && ` Won with ${ruleNames(g.rules)}.`}
        </p>
        {won && <MedalRow medals={medals} fresh={fresh} />}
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
