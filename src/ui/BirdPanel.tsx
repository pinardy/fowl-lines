import type { Aim, Bird, Game } from "../game/types";
import { heldBack } from "../game/abilities";
import { canMove, salePrice, setAim, upgrade } from "../game/birds";
import { FLOCK, STEPS, canUpgrade } from "../game/flock";
import { friendOf } from "../game/friends";
import { isBuried } from "../game/frost";
import { DARK, inDark } from "../game/ground";
import { sit } from "../game/hatch";
import { onHay } from "../game/hay";
import { stepCost } from "../game/market";
import { isOn } from "../game/overlap";
import { hayOf } from "../game/perks";
import { canPickUp } from "../game/puzzling";
import { isUp, onBank } from "../game/river";
import { PanelHead } from "./Bits";
import { EggCorner, Stars } from "./Clutch";
import { Corn } from "./Icons";
import { sound } from "./noises";
import { Portrait } from "./Pair";
import { BirdPicture } from "./Pictures";
import { TrickCard } from "./Tricks";
import { useTry } from "./useTry";

// What takes the shop's place while a bird is picked: who she aims at, her trick, her two rosettes, and selling her. A
// puzzle has less to say about her and less to be done, so it has a panel of its own, made of the same parts.

const AIMS: Record<Aim, string> = { first: "First", last: "Last", strong: "Strong", close: "Close" };

/** Whoever is beside her that she gets on with, and what it does. */
function Friend({ g, t, heart }: { g: Game; t: Bird; heart?: boolean }) {
  const friend = friendOf(g, t);
  if (!friend) return null;
  return (
    <div className="friend" aria-label={`Friends with ${FLOCK[friend.bird.kind].name}: ${friend.says}`}>
      <BirdPicture kind={friend.bird.kind} w={30} h={30} />
      {heart && <i>♥</i>}
      <span>{friend.says}</span>
    </div>
  );
}

function Aims({ g, t, onChange }: { g: Game; t: Bird; onChange(): void }) {
  const def = FLOCK[t.kind];
  if (!def.shot && !def.goes) return null;
  return (
    <div className="aims" role="group" aria-label="Aims at">
      {(Object.keys(AIMS) as Aim[]).map((aim) => (
        <button
          key={aim}
          className={t.aim === aim ? "on" : ""}
          onClick={() => {
            sound("tick");
            setAim(g, t.id, aim);
            onChange();
          }}
          aria-pressed={t.aim === aim}
        >
          {AIMS[aim]}
        </button>
      ))}
    </div>
  );
}

interface Parts {
  g: Game;
  t: Bird;
  /** The step on this path is being thought about, or neither is. It has to stay the same. */
  onTry(path: number | null): void;
  /** Something about her is not what it was. */
  onChange(): void;
}

/** Her two rosettes, and the next step of each. In a puzzle nobody is bought anything once they have been sent, and there are fewer words. */
function Rosettes({ g, t, onTry, onChange }: Parts) {
  const thinkOf = useTry(g, t, onTry);
  const { paths } = FLOCK[t.kind];
  return [0, 1].map((path) => {
    const bought = t.up[path];
    const next = paths![path][bought];
    const { name, blurb } = next ?? paths![path][STEPS - 1];
    const open = canUpgrade(t.up, path);
    const cost = next ? stepCost(g, t.kind, path, bought) : 0;
    const poor = g.corn < cost;
    const colour = path ? "Blue rosette" : "Red rosette";
    return (
      <div key={path} className={`path p${path}${open || (g.puzzle && !next) ? "" : " shut"}`} {...thinkOf(path)}>
        <div className="pips" aria-label={`${colour}, ${bought} of ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <i key={i} className={bought > i ? "on" : ""} />
          ))}
          {!g.puzzle && <em>{colour}</em>}
        </div>
        <b>{name}</b>
        <p>{open || !next || g.puzzle ? blurb : "One rosette to a bird."}</p>
        {next && open && (!g.puzzle || g.phase === "build") && (
          <button
            className={`buy${poor ? " poor" : ""}${cost < next.cost ? " cheap" : ""}`}
            onClick={() => {
              if (!upgrade(g, t.id, path)) sound("tick");
              onChange();
            }}
            aria-disabled={poor}
            aria-label={`${name}, ${cost} corn`}
          >
            <Corn size={16} />
            {cost}
          </button>
        )}
      </div>
    );
  });
}

interface Props extends Parts {
  onClose(): void;
  /** Turns to the other one of a pair. */
  onPick(id: number): void;
  onSell(id: number): void;
  /** Takes her in hand, to be put down somewhere else. */
  onMove(id: number): void;
  onTrick(id: number): void;
}

export function BirdPanel({ g, t, onMove, onClose, onPick, onTry, onChange, onSell, onTrick }: Props) {
  const def = FLOCK[t.kind];
  const dark = inDark(g, t);
  const hay = onHay(g, t);
  const share = Math.round(((hay ? 1 + hayOf(g) : 1) * (dark ? 1 - DARK : 1) - 1) * 100);
  const friend = friendOf(g, t);
  // Whoever is up on a back keeps her feet dry.
  const floods = onBank(g.map, t) && def.ground !== "back";
  const footed = t.s.range > 0 && (dark || hay);
  const moves = canMove(g, t);
  return (
    <div className="panel">
      <PanelHead picture={<Portrait g={g} t={t} onPick={onPick} />} name={def.name} onClose={onClose}>
        <span>{def.role}</span>
        {t.tally > 0 && (
          <span>
            {t.tally}
            {" seen off"}
            <Stars n={t.s.stars} />
          </span>
        )}
      </PanelHead>
      {(footed || friend) && (
        <div className={`terms${footed && friend ? " both" : ""}`}>
          {footed && (
            <div className={`footing${dark ? " dark" : ""}`}>
              <span>{dark ? `${hay ? "On hay, in" : "In"} the ${isOn(g, "fog") ? "fog" : "dark"}` : "On hay"}</span>
              <b>{`${share > 0 ? "+" : "−"}${Math.abs(share)}% range`}</b>
            </div>
          )}
          <Friend g={g} t={t} heart />
        </div>
      )}
      {floods && (
        <div className="bank">
          {isUp(g) ? "Soaked: very slow" : "This bank floods"}
          {moves && (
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
      <Aims g={g} t={t} onChange={onChange} />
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
      {def.paths ? <Rosettes g={g} t={t} onTry={onTry} onChange={onChange} /> : <p className="blurb">{def.blurb}</p>}
      {moves && !floods && (
        <button className="shift" onClick={() => onMove(t.id)} aria-label={`Move ${def.name}, free`}>
          Move
        </button>
      )}
      <div className="parting">
        <EggCorner g={g} t={t} onSit={(id) => sit(g, id) && onChange()} />
        {!def.once && g.rules.includes("keeps") && <p className="not-sold">For keeps: no selling.</p>}
        {!def.once && !g.rules.includes("keeps") && (
          <button className="sell" onClick={() => onSell(t.id)}>
            {"Sell for "}
            <Corn size={16} />
            {salePrice(g, t)}
          </button>
        )}
      </div>
    </div>
  );
}

/** Takes back what was put down, in a puzzle, if it is not one of those who were there already. */
export const TakeBack = ({ g, id, onTake }: { g: Game; id: number; onTake(id: number): void }) =>
  canPickUp(g, id) && (
    <button className="big take" onClick={() => onTake(id)}>
      Take back
    </button>
  );

/** Her panel in a puzzle: what can be done with her there, and no more. `steps` is whether rosettes can be bought. */
export function PuzzleBird({ g, t, steps, onTry, onChange, onClose, onTake, onTrick }: Parts & { steps: boolean; onClose(): void; onTake(id: number): void; onTrick(id: number): void }) {
  const def = FLOCK[t.kind];
  const says = [onHay(g, t) && "On hay: long reach", inDark(g, t) && "In the dark: short reach", isBuried(g, t) && "Stuck under the snow"].filter((it) => it !== false);
  return (
    <div className="panel">
      <PanelHead picture={<BirdPicture kind={t.kind} w={70} h={64} />} name={def.name} onClose={onClose}>
        <span>{def.role}</span>
      </PanelHead>
      {says.map((it) => (
        <div key={it} className="footing">
          {it}
        </div>
      ))}
      <Friend g={g} t={t} />
      <Aims g={g} t={t} onChange={onChange} />
      {(steps || heldBack(g, t) !== "unearned") && <TrickCard g={g} t={t} onUse={onTrick} />}
      {steps && def.paths ? <Rosettes g={g} t={t} onTry={onTry} onChange={onChange} /> : <p className="blurb">{def.tip}</p>}
      <TakeBack g={g} id={t.id} onTake={onTake} />
    </div>
  );
}
