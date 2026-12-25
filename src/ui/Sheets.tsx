import type { Game, MedalId } from "../game/types";
import { latestRound, roundsOut } from "../game/overlap";
import { boutNow, isRush } from "../game/rush";
import { YARDS } from "../game/yards";
import { PerkList } from "./Market";
import { MedalRow, Plates } from "./Medals";
import { Score } from "./Score";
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
          {g.season && `Yard ${g.season.leg + 1} of ${g.season.route.length}: `}
          {YARDS[g.map].name}
          {isRush(g) ? ", boss " : latestRound(g) > g.round + 1 ? ", rounds " : ", round "}
          {isRush(g) ? boutNow(g) : roundName(g, " to ")}
          {". "}
          {g.eggs}
          {g.eggs === 1 ? " egg left." : " eggs left."}
          {g.rules.length > 0 && <Plates rules={g.rules} says="Playing with" />}
        </p>
        {g.perks.length > 0 && <PerkList perks={g.perks} />}
        <button className="big" onClick={onResume}>
          Carry on
        </button>
        <button className="big plain" onClick={onHow}>
          How to play
        </button>
        {/* Not in a season, or a yard that was going badly would only be a practice. */}
        {!g.season && (
          <button className={`big ${again.armed ? "lit" : "plain"}`} onClick={again.tap}>
            {again.armed ? "Tap again to start over" : g.way === "yard" ? "Start this yard again" : "Start again"}
          </button>
        )}
        <button className="big plain" onClick={onQuit}>
          Save and leave
        </button>
      </div>
    </div>
  );
}

/** How it ended, one way or the other. */
export function EndSheet({ g, won, best, record, medals, fresh, onAgain, onQuit, onOnward }: {
  g: Game;
  won: boolean;
  /** The furthest this yard has ever been held, this game and all, and whether this is the game that did it. */
  best: number;
  record: boolean;
  /** The medals this yard has ever been won with, and those that are new. */
  medals: readonly MedalId[];
  fresh: readonly MedalId[];
  onAgain(): void;
  onQuit(): void;
  onOnward(): void;
}) {
  return (
    <div className="sheet-back">
      <div className="sheet end" role="dialog" aria-label={won ? isRush(g) ? "Every boss is seen off" : "You held the yard" : "The henhouse is empty"}>
        <h2>{won ? g.way === "field" ? "The field is held" : isRush(g) ? "Every boss is seen off" : "The yard is held" : "The henhouse is empty"}</h2>
        <Score g={g} best={best} record={record} />
        {won && g.way === "yard" && <MedalRow medals={medals} fresh={fresh} />}
        <div className="end-row">
          {won && !isRush(g) && (
            <button className="big" onClick={onOnward}>
              Keep going
            </button>
          )}
          <button className={`big${won && !isRush(g) ? " plain" : ""}`} onClick={onAgain}>
            {won ? "Play it again" : "Try again"}
          </button>
          <button className="big plain" onClick={onQuit}>
            Back to the yards
          </button>
        </div>
      </div>
    </div>
  );
}
