import { useCallback, useEffect, useState } from "react";
import type { Game } from "./game/types";
import { bring } from "./game/trophies";
import { setMusicOn, startMusic } from "./audio/music";
import { play, setMuted, unlockAudio } from "./audio/sounds";
import { GameScreen } from "./ui/GameScreen";
import { forgetSent, sentHere } from "./ui/links";
import { Stage } from "./ui/stage";
import { PLAYS, carryOn, freshSeed, writeStore, type Change, type Store } from "./ui/store";
import { Title } from "./ui/Title";
import { goingOn, type WayDef } from "./ui/ways";

export function App({ first }: { first: Store }) {
  const [store, setStore] = useState(first);
  const [playing, setPlaying] = useState<{ game: Game; n: number } | null>(null);
  /** The other thing being played, if it has a screen of its own. */
  const [away, setAway] = useState<WayDef | null>(null);
  const change = useCallback<Change>((make) => {
    setStore((old) => {
      const next = { ...old, ...make(old) };
      writeStore(next);
      return next;
    });
  }, []);
  useEffect(() => setMuted(store.muted), [store.muted]);
  useEffect(() => setMusicOn(store.music && !store.muted), [store.music, store.muted]);
  /** What a friend's link has brought. It stays in the address until it has been seen to, and is never acted on by itself. */
  const [sent, setSent] = useState(() => sentHere());
  useEffect(() => {
    // Another can be opened in the page that is up already. It waits for whatever is being played.
    const onHash = () => sentHere() && setSent(sentHere());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const seen = () => {
    forgetSent();
    setSent("");
  };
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
  const start = (game: Game) => setPlaying((old) => ({ game, n: (old?.n ?? 0) + 1 }));
  /** For what the title starts, whichever it is. */
  const picked = () => {
    unlockAudio();
    play("pick");
  };
  return (
    <Stage>
      {away?.Screen ? (
        <away.Screen store={store} onStore={change} onQuit={() => setAway(null)} />
      ) : playing ? (
        <GameScreen key={playing.n} first={playing.game} store={store} onStore={change} onQuit={() => setPlaying(null)} />
      ) : (
        <Title
          store={store}
          onStore={change}
          sent={sent}
          onSeen={seen}
          onVisit={(g) => {
            picked();
            seen();
            start(g);
          }}
          onPlay={(map) => {
            picked();
            start(bring(PLAYS.yard.begin(store.rules, freshSeed(), map), store.trophy));
          }}
          onCarryOn={() => {
            picked();
            if (store.game) start(carryOn(store.game));
          }}
          onWay={(way, again) => {
            picked();
            const kept = goingOn(way, store);
            if (!way.play) setAway(way);
            else start(kept && !again ? carryOn(kept) : bring(way.play.begin(store.rules, freshSeed(), 0), store.trophy));
          }}
        />
      )}
    </Stage>
  );
}
