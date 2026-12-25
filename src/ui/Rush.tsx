import { useEffect, useRef, useState } from "react";
import { BOUTS, boutNow } from "../game/rush";
import { newRush } from "../game/showground";
import { paintRushCard } from "../render/rush";
import { GameScreen } from "./GameScreen";
import { copyGame, freshSeed, type Store } from "./store";
import type { WayProps } from "./ways";

// The boss rush: every last boss, one after another. Its card on the title, and the game. The fights are in game/rush.ts.

const CARD = { w: 270, h: 460, sharp: 1.5 };

/** For its card on the title. */
export function RushPicture() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(CARD.sharp, 0, 0, CARD.sharp, 0, 0);
    paintRushCard(ctx, CARD.w, CARD.h);
  }, []);
  return <canvas ref={ref} className="way-picture" width={CARD.w * CARD.sharp} height={CARD.h * CARD.sharp} aria-hidden="true" />;
}

export function rushLine({ rush, parade }: Store): string {
  if (parade) return `Boss ${boutNow(parade)} of ${BOUTS}`;
  return rush.won ? `All ${BOUTS} bosses seen off` : rush.best ? `Best: ${rush.best} of ${BOUTS} bosses` : "Every boss, one after another.";
}

export function RushScreen({ store, onStore, onQuit, again }: WayProps) {
  const [first] = useState(() => (store.parade && !again ? copyGame(store.parade) : newRush(store.rules, freshSeed())));
  return <GameScreen first={first} store={store} onStore={onStore} onQuit={onQuit} />;
}
