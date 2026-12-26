import { useLayoutEffect, type MutableRefObject } from "react";
import type { Bird, FlockId, Game, Side } from "../game/types";
import { SIDES, other } from "../game/duel";
import { FLOCK } from "../game/flock";
import { lastRound } from "../game/legs";
import { GIFT, cornOf, give, ownerOf, turnTo } from "../game/purse";
import { birdOf, everyBird } from "../game/state";
import { YARDS } from "../game/yards";
import { unlockAudio } from "../audio/sounds";
import { Sheet } from "./Bits";
import { Hen, NAMES, colourOf } from "./DuelBits";
import { Corn } from "./Icons";
import { sound } from "./noises";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { HOUSE, Tile } from "./Score";
import { useBoth } from "./useBoth";
import type { Flock } from "./useFlock";

// Two players on the same side (game/team.ts). It is played on GameScreen.tsx like any yard, and this is what there is on
// it besides: the switch with each one's corn on it, the button that gives some away, and what is said at the end.

interface Hand {
  placing: string | null;
  pointer: MutableRefObject<{ show: boolean }>;
  hold(kind: null): void;
}

/** Whose hand is up, and how that changes: by the switch, or by itself, for whoever a picked bird belongs to. */
export function useTeam({ game, selected, setSelected, redraw }: Flock, { placing, pointer, hold }: Hand) {
  const g = game.current;
  useBoth(!!g.team);
  // Before anything is drawn, so that her panel never comes up in the wrong colour.
  useLayoutEffect(() => {
    const g = game.current;
    if (!g.team) return;
    const kind = birdOf(g, selected)?.kind ?? (placing && placing in FLOCK ? (placing as FlockId) : null);
    if (!kind || ownerOf(g.team, kind) === g.team.hand) return;
    turnTo(g, ownerOf(g.team, kind));
    redraw();
  }, [game, selected, placing, redraw]);
  return {
    /** A tap on the switch. It shuts whatever panel was open. What was only picked from the shop goes back, but not what is over the yard already, on its way to being put down by the other player. */
    turn(side: Side) {
      unlockAudio();
      sound("tap");
      if (placing && !pointer.current.show) hold(null);
      setSelected(0);
      turnTo(game.current, side);
      redraw();
    },
    give() {
      unlockAudio();
      sound(give(game.current) ? "crate" : "tick");
      redraw();
    },
    /** Somebody has hatched, and waits in the shop of whoever is to have them. */
    show(kind: FlockId) {
      const g = game.current;
      if (g.team && !selected && !placing) turnTo(g, ownerOf(g.team, kind));
    },
  };
}

/** The switch: what corn each of them has, and whose birds are in the shop. */
export const Purses = ({ g, robbed, onTurn }: { g: Game; robbed: number; onTurn(side: Side): void }) => (
  <div key={robbed} className={`purses corn${robbed ? " robbed" : ""}`} role="group" aria-label="Whose birds are in the shop">
    {SIDES.map((side) => (
      <button key={side} className={`${colourOf(side)}${g.team!.hand === side ? " on" : ""}`} onClick={() => onTurn(side)} aria-pressed={g.team!.hand === side} aria-label={`${NAMES[side]}: ${cornOf(g, side)} corn`}>
        <Corn />
        <b>{cornOf(g, side)}</b>
      </button>
    ))}
  </div>
);

/** Under the shop: some corn for the other one, who is on it. */
export function GiveButton({ g, onGive }: { g: Game; onGive(): void }) {
  const to = other(g.team!.hand);
  return (
    <button className={`give ${colourOf(to)}${g.corn < GIFT ? " poor" : ""}`} onClick={onGive} aria-disabled={g.corn < GIFT} aria-label={`Give ${NAMES[to]} ${GIFT} corn`}>
      <Corn size={30} />
      <b>{GIFT}</b>
      <svg viewBox="0 0 40 24" aria-hidden="true">
        <path d="M2 12 H34 M25 3 L35 12 L25 21" />
      </svg>
      <Hen side={to} h={58} />
    </button>
  );
}

/** Their bird who has seen the most raiders off, if any has. */
const bestOf = (g: Game, side: Side): Bird | undefined =>
  everyBird(g)
    .filter((b) => b.tally > 0 && ownerOf(g.team!, b.kind) === side)
    .sort((a, b) => b.tally - a.tally || a.id - b.id)[0];

/** How it ended, for both of them. */
export function TeamEnd({ g, won, best, record, onAgain, onQuit, onOnward }: { g: Game; won: boolean; best: number; record: boolean; onAgain(): void; onQuit(): void; onOnward(): void }) {
  const says = won ? "You both held it!" : "They got past you both";
  const house = (
    <Tile key="house" picture={HOUSE} n={g.onward ? g.round : `${g.round}/${lastRound(g)}`} name="Rounds">
      {record ? <em>New best</em> : best > g.round && <em className="old">{`Best ${best}`}</em>}
    </Tile>
  );
  const [red, blue] = SIDES.map((side) => {
    const star = bestOf(g, side);
    return (
      <li key={side} className={`half ${colourOf(side)}`} aria-label={`${NAMES[side]}'s birds saw off ${g.team!.off[side]}`}>
        <span className="who">{star ? <BirdPicture kind={star.kind} w={132} h={116} /> : <Hen side={side} h={116} />}</span>
        <b>
          <RaiderPicture kind="fox" w={58} h={42} />
          {g.team!.off[side]}
        </b>
      </li>
    );
  });
  return (
    <Sheet says={says} className="end team-end">
      <h2>{says}</h2>
      <p className="end-yard">{YARDS[g.map].name}</p>
      <ul className="score">
        {red}
        {house}
        {blue}
      </ul>
      <div className="end-row">
        {won && (
          <button className="big" onClick={onOnward}>
            Keep going
          </button>
        )}
        <button className={`big${won ? " plain" : ""}`} onClick={onAgain}>
          {won ? "Play it again" : "Try again"}
        </button>
        <button className="big plain" onClick={onQuit}>
          Back to the yards
        </button>
      </div>
    </Sheet>
  );
}

