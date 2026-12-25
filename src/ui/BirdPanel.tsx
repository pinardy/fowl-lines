import type { Aim, Bird, Game } from "../game/types";
import { salePrice } from "../game/birds";
import { FLOCK, STEPS, canUpgrade } from "../game/flock";
import { friendOf } from "../game/friends";
import { isBuried } from "../game/frost";
import { DARK } from "../game/ground";
import { stepCost } from "../game/market";
import { isOn } from "../game/overlap";
import { hayOf } from "../game/perks";
import { isUp } from "../game/river";
import { EggCorner, Stars } from "./Clutch";
import { Corn, Icon } from "./Icons";
import { BirdPicture } from "./Pictures";
import { Portrait } from "./Pair";
import { TrickCard } from "./Tricks";
import { useTry } from "./useTry";

const AIMS: readonly Aim[] = ["first", "last", "strong", "close"];
const AIM_NAMES: Record<Aim, string> = { first: "First", last: "Last", strong: "Strong", close: "Close" };

interface Props {
  g: Game;
  t: Bird;
  /** Out of the light in a night yard, and up on a bale. */
  dark: boolean;
  hay: boolean;
  corn: number;
  /** Nobody is to be sold: one of the handicaps. */
  keeps: boolean;
  onClose(): void;
  /** Turns to the other one of a pair. */
  onPick(id: number): void;
  onUpgrade(id: number, path: number): void;
  /** The step on this path is being thought about, or neither is. It has to stay the same. */
  onTry(path: number | null): void;
  onAim(id: number, aim: Aim): void;
  onSell(id: number): void;
  /** She is on the part of the river's bank that floods, and what moves her off it, if she can be moved now. */
  bank: boolean;
  onMove?(id: number): void;
  onTrick(id: number): void;
  /** Puts an egg under her. */
  onSit(id: number): void;
}

/** What takes the shop's place while a bird is picked: who she aims at, her trick, her two rosettes, and selling her. */
export function BirdPanel({ g, t, dark, hay, corn, keeps, bank, onMove, onClose, onPick, onUpgrade, onTry, onAim, onSell, onTrick, onSit }: Props) {
  const thinkOf = useTry(g, t, onTry);
  const def = FLOCK[t.kind];
  const price = salePrice(g, t);
  const share = Math.round(((hay ? 1 + hayOf(g) : 1) * (dark ? 1 - DARK : 1) - 1) * 100);
  const friend = friendOf(g, t);
  // Whoever is up on a back keeps her feet dry.
  const floods = bank && def.ground !== "back";
  const footed = t.s.range > 0 && (dark || hay);
  return (
    <div className="panel">
      <div className="panel-head">
        <Portrait g={g} t={t} onPick={onPick} />
        <div>
          <b>{def.name}</b>
          <span>{def.role}</span>
          {t.tally > 0 && (
            <span>
              {t.tally}
              {" seen off"}
              <Stars n={t.s.stars} />
            </span>
          )}
        </div>
        <button className="round-btn small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      {(footed || friend) && (
        <div className={`terms${footed && friend ? " both" : ""}`}>
          {footed && (
            <div className={`footing${dark ? " dark" : ""}`}>
              <span>{dark ? `${hay ? "On hay, in" : "In"} the ${isOn(g, "fog") ? "fog" : "dark"}` : "On hay"}</span>
              <b>{`${share > 0 ? "+" : "−"}${Math.abs(share)}% range`}</b>
            </div>
          )}
          {friend && (
            <div className="friend" aria-label={`Friends with ${FLOCK[friend.bird.kind].name}: ${friend.says}`}>
              <BirdPicture kind={friend.bird.kind} w={30} h={30} />
              <i>♥</i>
              <span>{friend.says}</span>
            </div>
          )}
        </div>
      )}
      {floods && (
        <div className="bank">
          {isUp(g) ? "Soaked: very slow" : "This bank floods"}
          {onMove && (
            <button onClick={() => onMove(t.id)} aria-label={`Move ${def.name} to a dry spot, free`}>
              Move
            </button>
          )}
        </div>
      )}
      {isBuried(g, t) && (
        <div className="footing dark">
          Under snow
          <b>Won't go off</b>
        </div>
      )}
      {(def.shot || def.goes) && (
        <div className="aims" role="group" aria-label="Aims at">
          {AIMS.map((aim) => (
            <button key={aim} className={t.aim === aim ? "on" : ""} onClick={() => onAim(t.id, aim)} aria-pressed={t.aim === aim}>
              {AIM_NAMES[aim]}
            </button>
          ))}
        </div>
      )}
      {t.s.hp > 0 && (
        <div className="health" aria-label={`${Math.max(0, Math.ceil(t.hp))} of ${Math.round(t.s.hp)} left`}>
          <i style={{ width: `${Math.max(0, Math.min(100, (t.hp / t.s.hp) * 100))}%` }} />
          <span>
            {Math.max(0, Math.ceil(t.hp))}
            {" / "}
            {Math.round(t.s.hp)}
          </span>
        </div>
      )}
      <TrickCard g={g} t={t} onUse={onTrick} />
      {def.paths ? (
        [0, 1].map((path) => {
          const bought = t.up[path];
          const next = def.paths![path][bought];
          const open = canUpgrade(t.up, path);
          const cost = next ? stepCost(g, t.kind, path, bought) : 0;
          const cheap = !!next && cost < next.cost;
          const poor = !!next && corn < cost;
          return (
            <div key={path} className={`path p${path}${open ? "" : " shut"}`} {...thinkOf(path)}>
              <div className="pips" aria-label={`${bought} of ${STEPS} bought`}>
                {Array.from({ length: STEPS }, (_, i) => (
                  <i key={i} className={bought > i ? "on" : ""} />
                ))}
                <em>{path === 0 ? "Red rosette" : "Blue rosette"}</em>
              </div>
              {next ? (
                <>
                  <b>{next.name}</b>
                  <p>{open ? next.blurb : "One rosette to a bird."}</p>
                  {open && (
                    <button className={`buy${poor ? " poor" : ""}${cheap ? " cheap" : ""}`} onClick={() => onUpgrade(t.id, path)} aria-disabled={poor}>
                      <Corn size={16} />
                      {cost}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <b>{def.paths![path][STEPS - 1].name}</b>
                  <p>{def.paths![path][STEPS - 1].blurb}</p>
                </>
              )}
            </div>
          );
        })
      ) : (
        <p className="blurb">{def.blurb}</p>
      )}
      {onMove && !floods && (
        <button className="shift" onClick={() => onMove(t.id)} aria-label={`Move ${def.name}, free`}>
          Move
        </button>
      )}
      <div className="parting">
        <EggCorner g={g} t={t} onSit={onSit} />
        {!def.once && keeps && <p className="not-sold">For keeps: no selling.</p>}
        {!def.once && !keeps && (
          <button className="sell" onClick={() => onSell(t.id)}>
            {"Sell for "}
            <Corn size={16} />
            {price}
          </button>
        )}
      </div>
    </div>
  );
}
