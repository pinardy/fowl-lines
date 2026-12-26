import { useRef, type ReactNode } from "react";
import { SIDES, hoard, type Duel, type Side } from "../game/duel";
import { drawDisc, drawFox, drawGuard, drawPhone, paintDuelCard } from "../render/duel";
import { PauseMenu, SureButton } from "./Bits";
import { Egg } from "./Icons";
import { CardPicture, Drawing } from "./Pictures";

// The small things two players are made of: who they are, their hen and their fox, and the eggs they have.

/** What they go by, which is also what their colour is called in duel.css. */
export const NAMES: readonly string[] = ["Red", "Blue"];
export const colourOf = (side: Side): string => NAMES[side].toLowerCase();

/** For its card on the title. */
export const DuelPicture = () => <CardPicture sharp={2} paint={paintDuelCard} />;

/** Something so high, half as wide again unless it says so, and drawn round a place in it, so far across and down. */
function Figure({ h, wide = 1.5, side, at: [x, y], tall, paint }: { h: number; wide?: number; side?: Side; at: readonly [number, number]; /** How high it is as it is drawn. */ tall: number; paint(ctx: CanvasRenderingContext2D): void }) {
  return (
    <Drawing
      w={h * wide}
      h={h}
      sharp={2}
      of={side}
      paint={(ctx) => {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.translate(h * x, h * y);
        ctx.scale(h / tall, h / tall);
        paint(ctx);
      }}
    />
  );
}

/** A player's hen, or their fox, so high, with a moon behind if there is room for one. */
export const Hen = ({ side, h, moon }: { side: Side; h: number; moon?: boolean }) => (
  <Figure
    h={h}
    wide={1}
    side={side}
    at={[0.5, 0.9]}
    tall={122}
    paint={(ctx) => {
      if (moon) drawDisc(ctx, 60);
      drawGuard(ctx, side);
    }}
  />
);
export const Raider = ({ side, h, moon }: { side: Side; h: number; moon?: boolean }) => (
  <Figure
    h={h}
    side={side}
    at={[0.77, 0.9]}
    tall={122}
    paint={(ctx) => {
      if (moon) drawDisc(ctx, 60);
      drawFox(ctx, side);
    }}
  />
);
export const Phone = ({ h }: { h: number }) => (
  <Figure
    h={h}
    at={[0.75, 0.5]}
    tall={76}
    paint={(ctx) => {
      ctx.rotate(-0.16);
      drawPhone(ctx);
    }}
  />
);

/** The eggs each of them has got away with. `now` is whose turn it is. */
export function Score({ d, now, size }: { d: Duel; now?: Side; size: number }) {
  return (
    <div className="duel-score" role="status" aria-label={`Eggs stolen. ${SIDES.map((side) => `${NAMES[side]}: ${hoard(d, side)}`).join(", ")}`}>
      {SIDES.map((side) => (
        <span key={side} className={`${colourOf(side)}${side === now ? " now" : ""}`}>
          <Egg size={size} />
          <b>{hoard(d, side)}</b>
        </span>
      ))}
    </div>
  );
}

/** Whose henhouse it is. */
export const Flag = ({ side }: { side: Side }) => (
  <svg className={`duel-flag ${colourOf(side)}`} viewBox="0 0 46 96" role="img" aria-label={`${NAMES[side]}'s yard`}>
    <path d="M3 3 H43 V92 L23 78 L3 92 Z" />
    <ellipse cx="23" cy="42" rx="11" ry="14.5" />
  </svg>
);

/** How long a page that has only just come up lets taps go by, in milliseconds. They were meant for whatever was there before. */
const SETTLING = 600;
export function useSettled(then: () => void): () => void {
  const from = useRef(performance.now());
  return () => {
    if (performance.now() - from.current >= SETTLING) then();
  };
}

export const PauseDuel = ({ onResume, onQuit }: { onResume(): void; onQuit(): void }) => (
  <PauseMenu onResume={onResume}>
    {/* There is no going back to it. */}
    <SureButton again="Tap again to end it" onSure={onQuit}>
      End the game
    </SureButton>
  </PauseMenu>
);

/** Something to look at, and a word or two about it. */
export const Step = ({ picture, children }: { picture: ReactNode; children: ReactNode }) => (
  <li>
    {picture}
    <b>{children}</b>
  </li>
);
