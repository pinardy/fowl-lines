import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { Bird, FlockId, Game } from "../game/types";
import { heldBack } from "../game/abilities";
import { swing } from "../game/gate";
import { pullOff } from "../game/disguise";
import { birdOf, withRiders } from "../game/state";
import { useAbility, useKind } from "../game/tricks";
import { hasWicket, swingWicket } from "../game/wicket";
import { unlockAudio } from "../audio/sounds";
import { CREAM } from "../palette";
import { Particles } from "../render/particles";
import { HIM } from "../render/scarecrow";
import { sound } from "./noises";
import { tapped } from "./Pair";

// What goes for any flock on the screen, whichever way it is being played: a yard, a puzzle, or one of two players' own.

export type Flock = ReturnType<typeof useFlock>;

/** The game, what it is drawn with, and who in it is picked. The game is kept in a ref and moved on every frame; React only draws what is round it. */
export function useFlock(first: Game) {
  const game = useRef(first);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef(new Particles());
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [selected, setSelected] = useState(0);
  /** Which path of the picked bird is being thought about, if either. */
  const [trying, setTrying] = useState<number | null>(null);
  // Nobody is picked any more once they are gone.
  useEffect(() => {
    const g = game.current;
    if (selected && selected !== HIM && ![...withRiders(g.towers), ...g.braziers, ...g.raiders].some((b) => b.id === selected)) setSelected(0);
  });
  const onTap = (id: number) => {
    // The first tap on somebody dressed as a hen only undresses him.
    if (pullOff(game.current, id)) return redraw();
    const who = tapped(game.current, id, selected);
    if (who && who !== selected) sound("tap");
    setSelected(who);
  };
  const letBe = useCallback(() => setSelected(0), []);
  return { game, canvas, particles, redraw, selected, setSelected, letBe, trying, setTrying, onTap };
}

/** What a flock can be told to do. `onTrick` is for when one has been done. */
export function useDeeds({ game, particles, redraw }: Flock, onTrick?: () => void) {
  // Whether it was done or not, there is something to say: if she was ready, that there was nobody in reach.
  const tried = (done: boolean, bird: Bird | undefined) => {
    if (done) onTrick?.();
    else {
      sound("tick");
      if (bird && !heldBack(game.current, bird)) particles.current.word(bird.x, bird.y - 62, "Nobody in reach", CREAM, 17);
    }
    redraw();
  };
  return {
    doKind(kind: FlockId) {
      const g = game.current;
      tried(
        useKind(g, kind),
        withRiders(g.towers).find((b) => b.kind === kind && !heldBack(g, b)),
      );
    },
    doTrick: (id: number) => tried(useAbility(game.current, id), birdOf(game.current, id)),
    // While the yard is stopped the gate goes over at once, and nobody goes by it until time moves.
    swingGate() {
      const g = game.current;
      unlockAudio();
      if ((g.gate && !swing(g)) || (hasWicket(g) && !swingWicket(g))) sound("tick");
      redraw();
    },
  };
}
