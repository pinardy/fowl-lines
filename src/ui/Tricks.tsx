import type { CSSProperties } from "react";
import type { Bird, FlockId, Game } from "../game/types";
import { ABILITIES, heldBack, restLeft, trickName, type TrickState } from "../game/abilities";
import { FLOCK_ORDER, himOrHer } from "../game/flock";
import { HZ } from "../game/rounds";
import { BirdPicture } from "./Pictures";
import { seatOf } from "./seats";

/** The key for each card, and the one below it for that kind's trick. Two of them have none, so their two keys do nothing. */
export const CARD_KEYS = "1234567890-=asdhj";
export const TRICK_KEYS = "qwertyuiop[]zxcvm";
const keyOf = (kind: FlockId): string => TRICK_KEYS[FLOCK_ORDER.indexOf(kind)]?.toUpperCase() ?? "";

const sweep = (share: number) => ({ "--rest": `${Math.round(share * 100)}%` }) as CSSProperties;

/** The buttons beside the yard during a round: one for each kind of bird with a trick to do, always in the same place. `spared` is while there is a dare on not to use them. */
export function Tricks({ map, tricks, spared, onUse }: { map: number; tricks: TrickState[]; spared?: boolean; onUse(kind: FlockId): void }) {
  return (
    <div className={`tricks${spared ? " dared" : ""}`} role="group" aria-label="Tricks">
      {tricks.map(({ kind, ready, on, wait, share }) => (
        <button
          key={kind}
          className={`${ready ? "ready" : ""}${on ? " on" : ""}`}
          style={{ ...seatOf(kind, map), ...sweep(share) }}
          onClick={() => onUse(kind)}
          aria-disabled={!ready}
          aria-label={`${trickName(kind)}. ${ready ? (ready > 1 ? `${ready} ready` : "Ready") : `Ready in ${wait} seconds`}`}
          title={`${keyOf(kind)}  ${ABILITIES[kind]!.name}. ${ABILITIES[kind]!.blurb}`}
        >
          <BirdPicture kind={kind} w={56} h={50} />
          {ready ? "" : <b>{wait}</b>}
          {ready > 1 && <em>{ready}</em>}
          <kbd>{keyOf(kind)}</kbd>
        </button>
      ))}
    </div>
  );
}

/** One bird's trick, in her panel: what it is, and the button for it once she has earned it. */
export function TrickCard({ g, t, onUse }: { g: Game; t: Bird; onUse(id: number): void }) {
  const trick = ABILITIES[t.kind];
  if (!trick || g.rules.includes("notricks")) return null;
  const held = heldBack(g, t);
  if (held === "unearned")
    return (
      <p className="trick-to-come">
        {`Two steps of a rosette earn ${himOrHer(t.kind)} a trick: `}
        <b>{trick.name}</b>
      </p>
    );
  const wait = Math.ceil(restLeft(g, t) / HZ);
  return (
    <button
      className={`trick${held ? "" : " ready"}`}
      style={sweep(Math.min(1, wait / trick.rest))}
      onClick={() => onUse(t.id)}
      aria-disabled={!!held}
      aria-label={`${trick.name}. ${trick.blurb} ${wait ? `Ready in ${wait} seconds` : held ? "For use during a round" : "Ready"}`}
      title={trick.blurb}
    >
      <b>{trick.name}</b>
      <em>{wait ? `${wait}s` : held === "asleep" ? "Asleep" : held ? "In a round" : "Use"}</em>
      <span>{trick.blurb}</span>
    </button>
  );
}
