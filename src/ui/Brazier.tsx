import type { PointerEvent } from "react";
import type { FlockId } from "../game/types";
import { EMBERS } from "../game/braziers";
import { BRAZIER } from "../game/frost";
import { Corn, Icon } from "./Icons";
import type { STRAWMAN } from "./Scarecrow";

// The brazier, for a winter yard: the button it is taken from, and what is shown when one is tapped.

/** What a brazier goes by where a bird would go by her name. */
export const FIRE = "brazier";
/** Whatever is in hand, about to be put down. */
export type Held = FlockId | typeof FIRE | typeof STRAWMAN;

/** Coals in an iron basket. */
function Coals({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-12 -13 24 24" aria-hidden="true">
      <path d="M-7 0 C-9 -5 -4 -7 -4.5 -11 C-1 -9 0 -7 1 -12.5 C5 -9 4 -7 6 -8 C6 -5 9 -4 7 0 Z" fill="#f08a35" />
      <path d="M-3.6 0 C-4.6 -3 -1 -4 -0.6 -7.4 C2.4 -5 4.6 -3 3.4 0 Z" fill="#ffe08a" />
      <path d="M-9 -1 H9 L6 6 H-6 Z" fill="#4b3f41" />
      <path d="M-4.4 1.2 L-3.8 4 M0 1.2 V4 M4.4 1.2 L3.8 4" stroke="#ff9a3c" strokeWidth="2" strokeLinecap="round" />
      <path d="M-5 6 L-7.4 10.4 M5 6 L7.4 10.4 M0 6 V10.4" stroke="#4b3f41" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Beside the counters. Tapped or dragged, just like a card in the shop. */
export function BrazierButton({ corn, out, held, onPress }: { corn: number; out: number; held: boolean; onPress(kind: Held, e: PointerEvent): void }) {
  const all = out >= BRAZIER.most;
  return (
    <button
      className={`brazier-btn${all || corn < BRAZIER.cost ? " poor" : ""}${held ? " held" : ""}`}
      onPointerDown={(e) => onPress(FIRE, e)}
      aria-label={`Brazier, ${BRAZIER.cost} corn. Melts ice and snow. ${out} of ${BRAZIER.most} out.`}
      aria-pressed={held}
      title="B  Melts ice and snow near it."
    >
      <Coals size={30} />
      {held ? "Cancel" : "Brazier"}
      {all ? (
        <b>{`${out} of ${BRAZIER.most}`}</b>
      ) : (
        <b>
          <Corn size={18} />
          {BRAZIER.cost}
        </b>
      )}
    </button>
  );
}

/** What takes the shop's place while a brazier is picked. */
export function BrazierPanel({ keeps, onClose, onTake }: { keeps: boolean; onClose(): void; onTake(): void }) {
  return (
    <div className="panel brazier">
      <div className="panel-head">
        <Coals size={64} />
        <div>
          <b>Brazier</b>
        </div>
        <button className="round-btn small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      <p className="blurb">Melts the ice and snow on the path near it.</p>
      {keeps ? (
        <p className="not-sold">For keeps: no selling.</p>
      ) : (
        <button className="sell" onClick={onTake}>
          {"Take up for "}
          <Corn size={16} />
          {EMBERS}
        </button>
      )}
    </div>
  );
}
