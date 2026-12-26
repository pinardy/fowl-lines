import type { ReactNode } from "react";
import type { Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { RULES, bestBird } from "../game/honours";
import { lastRound } from "../game/legs";
import { LINE_UP, boutNow, isRush } from "../game/rush";
import { nameOf } from "../game/swap";
import { Corn } from "./Icons";
import { Plate } from "./Medals";
import { BirdPicture, RaiderPicture } from "./Pictures";

// How a game went, for the sheet at the end of it: a picture and a number for everything there is to say.

/** A henhouse, for the rounds it was held. */
export const HOUSE = (
  <svg viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M-8.5 9.5 V-1 L0 -9.5 L8.5 -1 V9.5 Z" fill="#b5392c" stroke="#fff6e3" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M-3 9 V2.5 H3 V9 Z" fill="#fff6e3" />
  </svg>
);
/** An egg nobody will be hatching. */
export const CRACKED = (
  <svg viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M0 -10 C5.5 -10 8.5 -2 8.5 2.6 C8.5 7.4 4.8 10 0 10 C-4.8 10 -8.5 7.4 -8.5 2.6 C-8.5 -2 -5.5 -10 0 -10 Z" fill="#fff6e3" />
    <path d="M-8 -0.6 L-4.2 2.4 L-1.2 -1.8 L1.8 2.6 L4.8 -1.4 L8 1.2" fill="none" stroke="#5a3421" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
);

export function Tile({ picture, n, name, children }: { picture: ReactNode; n: ReactNode; name: string; children?: ReactNode }) {
  return (
    <li>
      {picture}
      <b>{n}</b>
      <span>{name}</span>
      {children}
    </li>
  );
}

/** One quiet number, if there is one. */
export const Dares = ({ n }: { n: number }) =>
  n > 0 && (
    <span className="dares">
      <Corn size={22} />
      {n === 1 ? "1 dare" : `${n} dares`}
    </span>
  );

/** `best` is the furthest the yard has ever been held, and `record` whether this game is the one that did it. */
export function Score({ g, best, record }: { g: Game; best: number; record: boolean }) {
  const star = bestBird(g);
  return (
    <>
      <p className="end-yard">
        {nameOf(g)}
        {RULES.filter((r) => g.rules.includes(r.id)).map((r) => (
          <span key={r.id} role="img" aria-label={r.name} title={r.name}>
            <Plate id={r.id} size={32} />
          </span>
        ))}
        <Dares n={g.dares} />
      </p>
      <ul className="score">
        {star && (
          <li className="star">
            <BirdPicture kind={star.kind} w={118} h={112} />
            <div>
              <span>Best bird</span>
              <strong>{FLOCK[star.kind].name}</strong>
              <b aria-label={`${star.tally} seen off`}>
                <RaiderPicture kind="fox" w={44} h={32} />
                {star.tally}
              </b>
            </div>
          </li>
        )}
        <Tile picture={isRush(g) ? <RaiderPicture kind={LINE_UP[boutNow(g) - 1]} w={64} h={52} /> : HOUSE} n={g.onward ? g.round : `${g.round}/${lastRound(g)}`} name={isRush(g) ? "Bosses" : "Rounds"}>
          {g.rival?.round ? <em className={record ? "" : "old"}>{`${record ? "Beat" : "To beat:"} ${best}`}</em> : g.rival ? null : record ? <em>New best</em> : best > g.round && <em className="old">{`Best ${best}`}</em>}
        </Tile>
        <Tile picture={<RaiderPicture kind="fox" w={60} h={44} />} n={g.seenOff} name="Seen off" />
        {/* Nobody was counting them in a game from before there were medals. */}
        {g.watched && <Tile picture={CRACKED} n={g.eggsLost} name="Eggs lost" />}
      </ul>
    </>
  );
}
