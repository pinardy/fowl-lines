import { useEffect, useRef, type ReactNode } from "react";
import { SIDES, hoard, type Duel, type Side } from "../game/duel";
import { drawDisc, drawFox, drawGuard, drawPhone, paintDuelCard } from "../render/duel";
import { Egg, Icon } from "./Icons";
import { useTwice } from "./useTwice";

// The small things two players are made of: who they are, their hen and their fox, and the eggs they have.

/** What they go by, which is also what their colour is called in duel.css. */
export const NAMES: readonly string[] = ["Red", "Blue"];
export const colourOf = (side: Side): string => NAMES[side].toLowerCase();

const SHARP = 2;

/** A canvas painted once, or again for the other side. */
function Drawing({ w, h, side, className, paint }: { w: number; h: number; side?: Side; className?: string; paint(ctx: CanvasRenderingContext2D): void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(SHARP, 0, 0, SHARP, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    paint(ctx);
  }, [w, h, side]);
  return <canvas ref={ref} className={className} width={w * SHARP} height={h * SHARP} style={className ? undefined : { width: w, height: h }} aria-hidden="true" />;
}

const CARD = { w: 270, h: 460 };
/** For its card on the title. */
export const DuelPicture = () => <Drawing {...CARD} className="way-picture" paint={(ctx) => paintDuelCard(ctx, CARD.w, CARD.h)} />;

/** A player's hen, or their fox, so high, with a moon behind if there is room for one. */
export const Hen = ({ side, h, moon }: { side: Side; h: number; moon?: boolean }) => (
  <Drawing
    w={h}
    h={h}
    side={side}
    paint={(ctx) => {
      ctx.translate(h * 0.5, h * 0.9);
      ctx.scale(h / 122, h / 122);
      if (moon) drawDisc(ctx, 60);
      drawGuard(ctx, side);
    }}
  />
);
export const Raider = ({ side, h, moon }: { side: Side; h: number; moon?: boolean }) => (
  <Drawing
    w={h * 1.5}
    h={h}
    side={side}
    paint={(ctx) => {
      ctx.translate(h * 0.77, h * 0.9);
      ctx.scale(h / 122, h / 122);
      if (moon) drawDisc(ctx, 60);
      drawFox(ctx, side);
    }}
  />
);
export const Phone = ({ h }: { h: number }) => (
  <Drawing
    w={h * 1.5}
    h={h}
    paint={(ctx) => {
      ctx.translate(h * 0.75, h * 0.5);
      ctx.scale(h / 76, h / 76);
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

export function PauseDuel({ onResume, onQuit }: { onResume(): void; onQuit(): void }) {
  // There is no going back to it.
  const leave = useTwice(onQuit);
  return (
    <div className="sheet-back">
      <div className="sheet" role="dialog" aria-label="Paused">
        <h2>Paused</h2>
        <button className="big" onClick={onResume}>
          Carry on
        </button>
        <button className={`big ${leave.armed ? "lit" : "plain"}`} onClick={leave.tap}>
          {leave.armed ? "Tap again to end it" : "End the game"}
        </button>
      </div>
    </div>
  );
}

export const MenuButton = ({ onMenu }: { onMenu(): void }) => (
  <button className="round-btn" onClick={onMenu} aria-label="Menu">
    <Icon name="menu" />
  </button>
);

/** Something to look at, and a word or two about it. */
export const Step = ({ picture, children }: { picture: ReactNode; children: ReactNode }) => (
  <li>
    {picture}
    <b>{children}</b>
  </li>
);
