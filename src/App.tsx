import { useCallback, useEffect, useState } from "react";
import type { Game } from "./game/types";
import { newGame } from "./game/fresh";
import { newSeason } from "./game/season";
import { setMusicOn, startMusic } from "./audio/music";
import { play, setMuted, unlockAudio } from "./audio/sounds";
import { GameScreen } from "./ui/GameScreen";
import { Stage } from "./ui/stage";
import { copyGame, freshSeed, writeStore, type Change, type Store } from "./ui/store";
import { Title } from "./ui/Title";
import type { WayDef } from "./ui/ways";

export function App({ first }: { first: Store }) {
  const [store, setStore] = useState(first);
  const [playing, setPlaying] = useState<{ game: Game; n: number } | null>(null);
  /** The other thing being played, if it has a screen of its own. */
  const [away, setAway] = useState<{ way: WayDef; again: boolean } | null>(null);
  const change = useCallback<Change>((make) => {
    setStore((old) => {
      const next = { ...old, ...make(old) };
      writeStore(next);
      return next;
    });
  }, []);
  useEffect(() => setMuted(store.muted), [store.muted]);
  useEffect(() => setMusicOn(store.music && !store.muted), [store.music, store.muted]);
  const atTitle = !playing && !away;
  useEffect(() => {
    if (atTitle) startMusic("menu");
  }, [atTitle]);
  useEffect(() => {
    // Browsers only let sound start from a tap or a key.
    const wakers = ["pointerup", "keydown"] as const;
    for (const w of wakers) window.addEventListener(w, unlockAudio);
    return () => wakers.forEach((w) => window.removeEventListener(w, unlockAudio));
  }, []);
  const start = (game: Game) => {
    unlockAudio();
    play("pick");
    setPlaying((old) => ({ game, n: (old?.n ?? 0) + 1 }));
  };
  const Screen = away?.way.Screen;
  return (
    <Stage>
      {Screen ? (
        <Screen store={store} onStore={change} onQuit={() => setAway(null)} again={away!.again} />
      ) : playing ? (
        <GameScreen key={playing.n} first={playing.game} store={store} onStore={change} onQuit={() => setPlaying(null)} />
      ) : (
        <Title
          store={store}
          onPlay={(map) => start(newGame(map, store.rules, freshSeed()))}
          onCarryOn={() => store.game && start(copyGame(store.game))}
          onWay={(way, again) => {
            if (!way.Screen) return start(store.away && !again ? copyGame(store.away) : newSeason(store.rules, freshSeed()));
            unlockAudio();
            play("pick");
            setAway({ way, again });
          }}
          onRules={(rules) => change(() => ({ rules }))}
          onMute={() => {
            unlockAudio();
            change((s) => ({ muted: !s.muted }));
          }}
          onMusic={() => {
            unlockAudio();
            change((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }));
          }}
        />
      )}
    </Stage>
  );
}
