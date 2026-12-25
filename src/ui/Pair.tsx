import type { Bird, Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { hostOf } from "../game/wren";
import { BirdPicture } from "./Pictures";

/** The other one of a pair: the Wren on this bird's back, or the bird that a Wren is on. */
const otherOf = (g: Game, b: Bird): Bird | undefined => b.rider ?? hostOf(g, b);

/** Whom a tap in the yard picks. Two who are one on top of the other are hard to tell apart with a thumb, so a second tap turns to the other. */
export function tapped(g: Game, id: number, picked: number): number {
  const b = id === picked && g.towers.find((t) => t.id === id || t.rider?.id === id);
  return !b || !b.rider ? id : b.id === id ? b.rider.id : b.id;
}

/** Her picture at the top of her panel. If she is one of a pair the other is in the corner of it, and it is a button that turns to them. */
export function Portrait({ g, t, onPick }: { g: Game; t: Bird; onPick(id: number): void }) {
  const other = otherOf(g, t);
  const picture = <BirdPicture kind={t.kind} w={70} h={64} />;
  if (!other) return picture;
  return (
    <button className="pair" onClick={() => onPick(other.id)} aria-label={`Turn to ${FLOCK[other.kind].name}`}>
      {picture}
      <span>
        <BirdPicture kind={other.kind} w={34} h={31} />
      </span>
    </button>
  );
}
