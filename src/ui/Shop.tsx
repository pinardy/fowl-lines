import { memo, type PointerEvent } from "react";
import type { FlockId, Game } from "../game/types";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { PAIR, isFull } from "../game/honours";
import { birdCost } from "../game/market";
import { cornFor } from "../game/purse";
import { Corn } from "./Icons";
import { BirdPicture } from "./Pictures";
import { CARD_KEYS } from "./Tricks";

/** Which birds there is corn for, one bit each: a number, so that the shop is only drawn again when that changes. */
export const affordable = (g: Game): number => FLOCK_ORDER.reduce((bits, kind, i) => (cornFor(g, kind) >= birdCost(g, kind) ? bits | (1 << i) : bits), 0);

/** Which birds there are as many of as the handicaps allow, in the same way. */
export const crowded = (g: Game): number => FLOCK_ORDER.reduce((bits, kind, i) => (isFull(g, kind) ? bits | (1 << i) : bits), 0);

interface Props {
  /** What each of them costs now (see `pricesIn`). */
  prices: string;
  afford: number;
  full: number;
  placing: FlockId | null;
  onPress(kind: FlockId, e: PointerEvent): void;
  onHover(kind: FlockId | null): void;
  /** Somebody who is not for sale here. */
  without?: FlockId;
  /** The only ones who are, if that is not everybody. */
  only?: readonly FlockId[];
}

/** The cards down the right-hand side. */
export const Shop = memo(function Shop({ prices, afford, full, placing, onPress, onHover, without, only }: Props) {
  const costs = prices.split(",");
  return (
    <div className="shop">
      {FLOCK_ORDER.map((kind, i) => {
        if (kind === without || (only && !only.includes(kind))) return null;
        const def = FLOCK[kind];
        const most = !!(full & (1 << i));
        const free = !most && costs[i] === "0";
        const poor = most || !(afford & (1 << i));
        return (
          <button
            key={kind}
            className={`card${poor ? " poor" : ""}${placing === kind ? " held" : free ? " gift" : ""}`}
            onPointerDown={(e) => onPress(kind, e)}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover(kind)}
            onPointerLeave={() => onHover(null)}
            aria-label={`${def.name}, ${def.role}, ${free ? "free" : `${costs[i]} corn`}. ${def.tip}`}
            aria-pressed={placing === kind}
            title={`${CARD_KEYS[i].toUpperCase()}  ${def.tip}`}
          >
            <BirdPicture kind={kind} w={66} h={46} />
            <span className="card-name">{placing === kind ? "Cancel" : def.name}</span>
            <span className={`card-cost${+costs[i] < def.cost ? " cheap" : ""}`}>
              {most ? (
                `${PAIR} of ${PAIR}`
              ) : free ? (
                <span className="free">Free</span>
              ) : (
                <>
                  <Corn size={15} />
                  {costs[i]}
                </>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
});
