import { useEffect, type CSSProperties } from "react";
import type { Bird, FlockId, Game, Point } from "../game/types";
import { FLOCK, himOrHer } from "../game/flock";
import { SIT_FOR, canSit } from "../game/hatch";
import { BirdPicture } from "./Pictures";

// What there is to see of an egg being hatched, but for the nest in the yard: the button in a hen's panel, how far she has
// got with it, and whoever comes out. And the stars of a bird who has seen a good many raiders off (see game/hands.ts).

const EGG = "M0 -15 C8 -15 12.5 -4 12.5 3 C12.5 10 7 14 0 14 C-7 14 -12.5 10 -12.5 3 C-12.5 -4 -8 -15 0 -15 Z";

/** An egg in a nest. */
const Nest = ({ crack }: { crack?: boolean }) => (
  <svg viewBox="-26 -18 52 40" aria-hidden="true">
    <ellipse cy="11" rx="22" ry="7" fill="#8a6424" />
    <path d={EGG} fill="#fff6e3" stroke="#8a6424" strokeWidth="1.6" />
    <path d="M7 4 Q6 11 -2 12 Q8 13 9.5 5 Z" fill="#e9d9b8" />
    {crack && <path d="M-11 -2 L-6 2 L-2 -3 L3 2 L7 -2 L11 1" fill="none" stroke="#6b4a34" strokeWidth="2" strokeLinejoin="round" />}
    <path d="M-23 8 Q0 21 23 8 Q21 21 0 21 Q-21 21 -23 8 Z" fill="#c99a2a" />
    <path d="M-20 12 Q0 22 20 12 M-23 8 L-26 5 M23 8 L26 4 M-9 17 L-13 21 M10 17 L15 20" fill="none" stroke="#f0c24f" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/** In the panel of a hen who could sit: the egg to put under her, or how many rounds she has done of it. */
export function EggCorner({ g, t, onSit }: { g: Game; t: Bird; onSit(id: number): void }) {
  if (t.sits > 0)
    return (
      <div className="egg-corner" role="img" aria-label={`Sitting on an egg. ${t.sits === 1 ? "1 round" : `${t.sits} rounds`} to go.`}>
        <Nest crack={t.sits === 1} />
        <span>
          {Array.from({ length: SIT_FOR }, (_, i) => (
            <i key={i} className={i < SIT_FOR - t.sits ? "on" : ""} />
          ))}
        </span>
      </div>
    );
  if (!canSit(g, t)) return null;
  const says = `Put one of your eggs under ${himOrHer(t.kind)}. In ${SIT_FOR} rounds a free bird hatches`;
  return (
    <button className="egg-corner" onClick={() => onSit(t.id)} aria-label={says} title={says}>
      <Nest />
    </button>
  );
}

export function Stars({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="stars" role="img" aria-label={n === 1 ? "1 star" : `${n} stars`}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} viewBox="-12 -12 24 24" aria-hidden="true">
          <path d="M0 -11 L3.4 -3.6 L11.4 -2.7 L5.5 2.7 L7 10.6 L0 6.7 L-7 10.6 L-5.5 2.7 L-11.4 -2.7 L-3.4 -3.6 Z" />
        </svg>
      ))}
    </span>
  );
}

/** Somebody who has just come out of an egg, and where. */
export type Newcomer = Point & { kind: FlockId };

/** How long there is to say hello, in milliseconds. */
const HELLO = 3000;
const between = (v: number, least: number, most: number) => Math.max(least, Math.min(most, v));

/** Over the nest: the newcomer, who pops out of the shell and then goes off to wait in the shop. */
export function Hatched({ who, onDone }: { who: Newcomer; onDone(): void }) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, HELLO);
    return () => window.clearTimeout(timer);
  }, [who, onDone]);
  const x = between(who.x, 170, 820);
  const y = between(who.y, 250, 640);
  return (
    <div className="hatched" role="status" style={{ left: x, top: y, "--hello": `${HELLO}ms`, "--off-x": `${1130 - x}px`, "--off-y": `${300 - y}px` } as CSSProperties}>
      <svg className="rays" viewBox="-50 -50 100 100" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 30})`} d="M-5 -22 L0 -49 L5 -22 Z" />
        ))}
      </svg>
      <BirdPicture kind={who.kind} w={120} h={112} />
      <svg className="shell" viewBox="-50 -20 100 48" aria-hidden="true">
        <path d="M-34 -6 L-24 4 L-13 -8 L-1 4 L11 -8 L23 4 L34 -6 Q36 26 0 26 Q-36 26 -34 -6 Z" fill="#fff6e3" />
        <path d="M-24 14 Q0 27 26 10 Q24 26 0 26 Q-18 26 -24 14 Z" fill="#e9d9b8" />
      </svg>
      <b>{`${FLOCK[who.kind].name} hatched!`}</b>
      <span>Free in the shop</span>
    </div>
  );
}
