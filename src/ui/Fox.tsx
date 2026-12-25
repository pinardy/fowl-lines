import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RAIDS, starsFor } from "../game/fox";
import { YARDS } from "../game/yards";
import { startMusic } from "../audio/music";
import { unlockAudio } from "../audio/sounds";
import { paintFoxCard } from "../render/fox";
import { Stars } from "./FoxBits";
import { FoxNight } from "./FoxNight";
import { Icon } from "./Icons";
import { sound } from "./noises";
import { YardPicture } from "./Pictures";
import type { Store } from "./store";
import type { WayProps } from "./ways";

// "Be the fox": its card on the title, and the page a yard is picked on. The night itself is in FoxNight.tsx.

/** The card is tall and narrow, so the picture is drawn smaller to get all of it in. */
const CARD = { w: 270, h: 460, sharp: 1.5 };

/** For its card on the title. */
export function FoxPicture() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(CARD.sharp, 0, 0, CARD.sharp, 0, 0);
    paintFoxCard(ctx, CARD.w, CARD.h);
  }, []);
  return <canvas ref={ref} className="way-picture" width={CARD.w * CARD.sharp} height={CARD.h * CARD.sharp} aria-hidden="true" />;
}

const starsIn = ({ stolen }: Store): number => stolen.reduce((sum, eggs, map) => sum + (YARDS[map] ? starsFor(map, eggs) : 0), 0);

export function foxLine(store: Store): string {
  const stars = starsIn(store);
  return stars ? `${stars} of ${YARDS.length * 3} stars` : "You send the raiders. Get the eggs out.";
}

/** The yard played last, to come back to. */
let lately = 0;

export function FoxScreen({ store, onStore, onQuit }: WayProps) {
  const [night, setNight] = useState<{ map: number; n: number } | null>(null);
  const play = (map: number) => {
    lately = map;
    unlockAudio();
    sound("pick");
    setNight((old) => ({ map, n: (old?.n ?? 0) + 1 }));
  };
  // Pushed along as far as the yard that was played last.
  const strip = useRef<HTMLDivElement>(null);
  const picking = !night;
  useEffect(() => {
    if (!picking) return;
    startMusic("menu");
    const on = strip.current?.children[lately] as HTMLElement | undefined;
    if (on) strip.current!.scrollLeft = on.offsetLeft - (strip.current!.clientWidth - on.offsetWidth) / 2;
  }, [picking]);
  if (night) return <FoxNight key={night.n} map={night.map} store={store} onStore={onStore} onAgain={() => play(night.map)} onQuit={() => setNight(null)} />;
  return (
    <div className="title fox-yards">
      <header>
        <button className="round-btn fox-back" onClick={onQuit} aria-label="Back">
          <Icon name="undo" size={30} />
        </button>
        <h2>Raid which yard?</h2>
      </header>
      <div ref={strip} className="yard-list" role="group" aria-label="Yards" style={{ "--across": Math.ceil(YARDS.length / 2) } as CSSProperties}>
        {YARDS.map(({ name, grade }, map) => (
          <button key={name} onClick={() => play(map)} aria-label={`${name}, ${grade}. Best: ${store.stolen[map]} eggs, ${starsFor(map, store.stolen[map])} of 3 stars. ${RAIDS} raids.`}>
            <YardPicture map={map} w={280} first={map === lately} />
            <Stars lit={starsFor(map, store.stolen[map])} size={34} />
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
