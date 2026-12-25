import type { CSSProperties } from "react";
import type { RaiderId } from "../game/types";
import { MOST, RESTS, bunchOf, canAdd, costNow, nameOf, packOf, raidOf, type Night, type Trick } from "../game/fox";
import { HZ } from "../game/rounds";
import { BooPicture, HowlPicture, SAYS, Shiny, WaitPicture } from "./FoxBits";
import { Icon } from "./Icons";
import { RaiderPicture } from "./Pictures";

// The side panel while the player is the fox, and the line along the bottom of the yard. Before a raid the panel is a shop
// for raiders, and during one it is two big buttons.

/** Whoever can be sent, how many of them come at a tap, and what they cost. */
export function PackShop({ n, onAdd, onGo }: { n: Night; onAdd(kind: RaiderId): void; onGo(): void }) {
  const raid = raidOf(n);
  return (
    <aside className="side fox-side">
      <div className="fox-purse" role="status" aria-label={`${n.purse} to spend`}>
        <Shiny size={40} />
        <b>{n.purse}</b>
      </div>
      <div className={`fox-pack${packOf(n, raid).length > 8 ? " many" : ""}`} role="group" aria-label="Who to send">
        {packOf(n, raid).map(({ kind, many }) => {
          const cost = costNow(n, kind);
          const fresh = raid > 1 && !packOf(n, raid - 1).some((p) => p.kind === kind);
          return (
            <button
              key={kind}
              className={`${canAdd(n, kind) ? "" : "poor"}${fresh ? " fresh" : ""}`}
              onClick={() => onAdd(kind)}
              aria-disabled={!canAdd(n, kind)}
              aria-label={`${nameOf(kind)}, ${many} for ${cost}. ${SAYS[kind] ?? ""}`}
              title={`${nameOf(kind)}. ${SAYS[kind] ?? ""}`}
            >
              <RaiderPicture kind={kind} w={84} h={50} />
              <span>
                {many > 1 && <i>{`×${many}`}</i>}
                <u>
                  <Shiny size={22} />
                  {cost}
                </u>
              </span>
            </button>
          );
        })}
      </div>
      <button className="go fox-go" onClick={onGo} disabled={!n.line.some((lot) => lot.kind)}>
        <b>{raid === n.terms.raids ? "Last raid!" : "Go!"}</b>
      </button>
    </aside>
  );
}

const TRICKS: readonly { id: Trick; name: string; says: string; Picture: typeof HowlPicture }[] = [
  { id: "howl", name: "Howl", says: "Everybody runs", Picture: HowlPicture },
  { id: "boo", name: "Boo!", says: "Or tap a bird", Picture: BooPicture },
];

/** What a fox can do from the hedge while the rest of them run, and how fast it all goes. */
export function FoxTricks({ n, speed, onTrick, onSpeed }: { n: Night; speed: number; onTrick(id: Trick): void; onSpeed(): void }) {
  return (
    <aside className="side fox-side">
      <div className="fox-tricks" role="group" aria-label="Tricks">
        {TRICKS.map(({ id, name, says, Picture }) => {
          const wait = Math.ceil(n.rest[id] / HZ);
          return (
            <button
              key={id}
              className={wait ? "" : "ready"}
              style={{ "--rest": `${Math.round((n.rest[id] / RESTS[id]) * 100)}%` } as CSSProperties}
              onClick={() => onTrick(id)}
              aria-disabled={wait > 0}
              aria-label={`${name} ${says}. ${wait ? `Ready in ${wait} seconds` : "Ready"}`}
            >
              <Picture />
              <b>{name}</b>
              <span>{says}</span>
              {wait > 0 && <em>{wait}</em>}
            </button>
          );
        })}
      </div>
      <button className="speed fox-speed" onClick={onSpeed} aria-label={`Speed ${speed} times`}>
        <Icon name={speed > 1 ? "fast" : "play"} size={28} />
        <b>{speed}×</b>
      </button>
    </aside>
  );
}

/** Who is to go, the first of them on the left. A tap takes one back out. */
export function FoxLine({ n, onDrop, onWait }: { n: Night; onDrop(at: number): void; onWait(): void }) {
  if (!n.line.length) return raidOf(n) === 1 ? <div className="fox-line empty">Tap raiders to line them up</div> : null;
  return (
    <div className="fox-line" role="group" aria-label="The line">
      {n.line.map(({ kind, n: many }, i) => (
        <button key={i} className={kind ? "" : "gap"} onClick={() => onDrop(i)} aria-label={`Take out one ${nameOf(kind)}`}>
          {kind ? <RaiderPicture kind={kind} w={76} h={48} /> : <WaitPicture size={44} />}
          {(many > 1 || !!kind) && <b>{`×${many * (kind ? bunchOf(kind).many : 1)}`}</b>}
        </button>
      ))}
      {n.line.length < MOST && canAdd(n, null) && (
        <button className="more" onClick={onWait} aria-label="Leave a gap">
          <WaitPicture size={40} />
          <b>+</b>
        </button>
      )}
    </div>
  );
}
