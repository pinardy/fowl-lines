import type { Aim, Bird } from "../game/types";
import { sellPrice } from "../game/engine";
import { FLOCK, canUpgrade } from "../game/flock";
import { Corn, Icon } from "./Icons";
import { BirdPicture } from "./Pictures";

const AIMS: readonly Aim[] = ["first", "last", "strong", "close"];
const AIM_NAMES: Record<Aim, string> = { first: "First", last: "Last", strong: "Strong", close: "Close" };

interface Props {
  t: Bird;
  corn: number;
  /** Nobody is to be sold: one of the handicaps. */
  keeps: boolean;
  onClose(): void;
  onUpgrade(id: number, path: number): void;
  onAim(id: number, aim: Aim): void;
  onSell(id: number): void;
}

/** What takes the shop's place while a bird is picked: who she aims at, her two rosettes, and selling her. */
export function BirdPanel({ t, corn, keeps, onClose, onUpgrade, onAim, onSell }: Props) {
  const def = FLOCK[t.kind];
  const price = sellPrice(t);
  return (
    <div className="panel">
      <div className="panel-head">
        <BirdPicture kind={t.kind} w={70} h={64} />
        <div>
          <b>{def.name}</b>
          <span>{def.role}</span>
          {t.tally > 0 && (
            <span>
              {t.tally}
              {" seen off"}
            </span>
          )}
        </div>
        <button className="round-btn small" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} />
        </button>
      </div>
      {def.shot && (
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
      {def.paths ? (
        [0, 1].map((path) => {
          const bought = t.up[path];
          const next = def.paths![path][bought];
          const open = canUpgrade(t.up, path);
          const poor = !!next && corn < next.cost;
          return (
            <div key={path} className={`path p${path}${open ? "" : " shut"}`}>
              <div className="pips" aria-label={`${bought} of 2 bought`}>
                <i className={bought > 0 ? "on" : ""} />
                <i className={bought > 1 ? "on" : ""} />
                <em>{path === 0 ? "Red rosette" : "Blue rosette"}</em>
              </div>
              {next ? (
                <>
                  <b>{next.name}</b>
                  <p>{open ? next.blurb : "The other rosette is pinned on. A bird wears only one."}</p>
                  {open && (
                    <button className={`buy${poor ? " poor" : ""}`} onClick={() => onUpgrade(t.id, path)} disabled={poor}>
                      <Corn size={16} />
                      {next.cost}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <b>{def.paths![path][1].name}</b>
                  <p>Both steps bought.</p>
                </>
              )}
            </div>
          );
        })
      ) : (
        <p className="blurb">{def.blurb}</p>
      )}
      {!def.once && keeps && <p className="not-sold">For keeps: no selling.</p>}
      {!def.once && !keeps && (
        <button className="sell" onClick={() => onSell(t.id)}>
          {"Sell for "}
          <Corn size={16} />
          {price}
        </button>
      )}
    </div>
  );
}
