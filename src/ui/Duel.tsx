import { useEffect, useState } from "react";
import type { Game } from "../game/types";
import { duelYards, other, type Side } from "../game/duel";
import { YARDS } from "../game/yards";
import { startMusic } from "../audio/music";
import { unlockAudio } from "../audio/sounds";
import { DuelGame } from "./DuelGame";
import { GameScreen } from "./GameScreen";
import { Icon } from "./Icons";
import { sound } from "./noises";
import { YardPicture } from "./Pictures";
import { PLAYS, carryOn, freshSeed, type Store } from "./store";
import { PickSides, TeamYards } from "./TeamYards";
import type { WayProps } from "./ways";

// Two players and one phone: whether they are on the same side or not, and the page a yard is picked on. For two who are
// against each other, whose turn is what is in game/duel.ts, and what there is to see of it in DuelGame.tsx. For two on the
// same side, it is a yard like any other (game/team.ts and Team.tsx).

export { DuelPicture } from "./DuelBits";

export const duelLine = (_: Store): string => "One phone. Same side, or against.";

export function DuelScreen(props: WayProps) {
  const [sides, setSides] = useState<"same" | "against" | null>(null);
  const back = () => setSides(null);
  const pick = (to: "same" | "against") => {
    unlockAudio();
    sound("tap");
    setSides(to);
  };
  if (sides === "same") return <SameSide {...props} onQuit={back} />;
  if (sides === "against") return <Against {...props} onQuit={back} />;
  return <PickSides store={props.store} onSame={() => pick("same")} onAgainst={() => pick("against")} onBack={props.onQuit} />;
}

function SameSide({ store, onStore, onQuit }: WayProps) {
  const [playing, setPlaying] = useState<Game | null>(null);
  useEffect(() => {
    if (!playing) startMusic("menu");
  }, [playing]);
  const start = (g: Game) => {
    unlockAudio();
    sound("pick");
    setPlaying(g);
  };
  if (playing) return <GameScreen first={playing} store={store} onStore={onStore} onQuit={() => setPlaying(null)} />;
  const kept = store.pair;
  return <TeamYards kept={kept} onPlay={(map) => start(PLAYS.team.begin([], freshSeed(), map))} onCarryOn={() => kept && start(carryOn(kept))} onBack={onQuit} />;
}

function Against({ store, onStore, onQuit }: WayProps) {
  const [game, setGame] = useState<{ map: number; first: Side; n: number } | null>(null);
  /** The games each of them has won since they sat down. */
  const [wins, setWins] = useState<readonly [number, number]>([0, 0]);
  const picking = !game;
  useEffect(() => {
    if (picking) startMusic("menu");
  }, [picking]);
  // Whoever went first the last time goes second.
  const [first, setFirst] = useState<Side>(0);
  const play = (map: number) => {
    unlockAudio();
    sound("pick");
    setGame((old) => ({ map, first, n: (old?.n ?? 0) + 1 }));
    setFirst(other(first));
  };
  if (game)
    return (
      <DuelGame
        key={game.n}
        map={game.map}
        first={game.first}
        wins={wins}
        store={store}
        onStore={onStore}
        onWon={(side) => setWins(([red, blue]) => (side ? [red, blue + 1] : [red + 1, blue]))}
        onAgain={() => play(game.map)}
        onQuit={() => setGame(null)}
      />
    );
  return (
    <div className="title fox-yards duel-yards">
      <header>
        <button className="round-btn fox-back" onClick={onQuit} aria-label="Back">
          <Icon name="undo" size={30} />
        </button>
        <h2>Pick a yard</h2>
      </header>
      <div className="yard-list" role="group" aria-label="Yards">
        {duelYards().map((map) => (
          <button key={map} onClick={() => play(map)}>
            <YardPicture map={map} w={400} />
            <span>{YARDS[map].name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
