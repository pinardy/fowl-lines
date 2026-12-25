import { useEffect, useState } from "react";
import { duelYards, other, type Side } from "../game/duel";
import { YARDS } from "../game/yards";
import { startMusic } from "../audio/music";
import { unlockAudio } from "../audio/sounds";
import { DuelGame } from "./DuelGame";
import { Icon } from "./Icons";
import { sound } from "./noises";
import { YardPicture } from "./Pictures";
import type { Store } from "./store";
import type { WayProps } from "./ways";

// Two players and one phone: the page a yard is picked on. Whose turn is what is in game/duel.ts, and what there is to
// see of it in DuelGame.tsx.

export { DuelPicture } from "./DuelBits";

export const duelLine = (_: Store): string => "One phone. Raid each other's yard.";

export function DuelScreen({ store, onStore, onQuit }: WayProps) {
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
