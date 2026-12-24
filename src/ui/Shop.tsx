import { memo, type PointerEvent } from "react";
import type { FlockId, Game } from "../game/types";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { PAIR, isFull } from "../game/honours";
import { Corn } from "./Icons";
import { BirdPicture } from "./Pictures";

/** Which birds there is corn for, one bit each: a number, so that the shop is only drawn again when that changes. */
export const affordable = (corn: number): number => FLOCK_ORDER.reduce((bits, kind, i) => (corn >= FLOCK[kind].cost ? bits | (1 << i) : bits), 0);

/** Which birds there are as many of as the handicaps allow, in the same way. */
export const crowded = (g: Game): number => FLOCK_ORDER.reduce((bits, kind, i) => (isFull(g, kind) ? bits | (1 << i) : bits), 0);

interface Props {
  afford: number;
  full: number;
  placing: FlockId | null;
  onPress(kind: FlockId, e: PointerEvent): void;
  onHover(kind: FlockId | null): void;
}

/** The cards down the right-hand side. */
export const Shop = memo(function Shop({ afford, full, placing, onPress, onHover }: Props) {
  return (
    <div className="shop">
      {FLOCK_ORDER.map((kind, i) => {
        const def = FLOCK[kind];
        const most = !!(full & (1 << i));
        const poor = most || !(afford & (1 << i));
        return (
          <button
            key={kind}
            className={`card${poor ? " poor" : ""}${placing === kind ? " held" : ""}`}
            onPointerDown={(e) => onPress(kind, e)}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover(kind)}
            onPointerLeave={() => onHover(null)}
            aria-label={`${def.name}, ${def.role}, ${def.cost} corn. ${def.tip}`}
            aria-pressed={placing === kind}
            title={`${"1234567890-="[i]}  ${def.tip}`}
          >
            <BirdPicture kind={kind} w={66} h={46} />
            <span className="card-name">{placing === kind ? "Cancel" : def.name}</span>
            <span className="card-cost">
              {most ? (
                `${PAIR} of ${PAIR}`
              ) : (
                <>
                  <Corn size={15} />
                  {def.cost}
                </>
              )}
            </span>
            <span className="card-role">{def.role}</span>
          </button>
        );
      })}
    </div>
  );
});
