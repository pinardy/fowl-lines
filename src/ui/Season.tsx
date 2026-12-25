import { useRef, useState, type PointerEvent } from "react";
import type { Bird, FlockId, Game } from "../game/types";
import { FLOCK } from "../game/flock";
import { goldIs } from "../game/golden";
import { RULES } from "../game/honours";
import { LEG } from "../game/legs";
import { LONG, choices, eggsNext, heldSoFar, isOver, nextYard, routeOf } from "../game/season";
import { YARDS } from "../game/yards";
import { Egg } from "./Icons";
import { Medal, Plate } from "./Medals";
import { SETTLE } from "./Market";
import { BirdPicture, RaiderPicture, YardPicture } from "./Pictures";
import { CRACKED, Dares, HOUSE, Tile } from "./Score";
import type { Store } from "./store";

// The long season: its card on the title, the bird who comes along, the sheet between one yard and the next, and the one at the end.

/** For the card: a slice each of a few of the yards, from the first to the last. */
export function SeasonPicture() {
  const route = routeOf();
  const slices = Math.min(4, route.length);
  return (
    <div className="slices" aria-hidden="true">
      {Array.from({ length: slices }, (_, i) => (
        <div key={i}>
          <YardPicture map={route[Math.round((i * (route.length - 1)) / Math.max(1, slices - 1))]} w={160} />
        </div>
      ))}
    </div>
  );
}

/** How far seasons have got, or how far along the one being played is. */
export function seasonLine({ season, away }: Store): string {
  const all = LONG;
  if (away?.season) return `Yard ${away.season.leg + 1} of ${away.season.route.length}: ${YARDS[away.map].name}`;
  if (season.won) return "Held every yard";
  return season.best ? `Best: yard ${Math.min(all, Math.floor(season.best / LEG) + 1)} of ${all}` : "Nine yards in a row. Your eggs and one bird come along.";
}

/** Where the hint goes, until the bird who came along has been put down. Tapped or dragged, just like a card in the shop. */
export function GuestButton({ kind, high, onPress }: { kind: FlockId; high: boolean; onPress(e: PointerEvent): void }) {
  return (
    <button className={`guest${high ? " high" : ""}`} onPointerDown={onPress} aria-label={`Put ${FLOCK[kind].name} down, free`}>
      <BirdPicture kind={kind} w={64} h={58} />
      {`Put ${FLOCK[kind].name} down`}
    </button>
  );
}

/** The yards of a season in a row: held, here, or still to come. */
function Route({ g }: { g: Game }) {
  const { route, leg } = g.season!;
  const held = leg + (g.phase === "won" ? 1 : 0);
  return (
    <ol className="route" aria-label={`${held} of ${route.length} yards held`}>
      {route.map((map, i) => (
        <li key={map} className={i < held ? "held" : i === held ? "here" : ""} title={YARDS[map].name}>
          <YardPicture map={map} w={120} />
          {i < held && <Medal id="held" size={34} />}
        </li>
      ))}
    </ol>
  );
}

/** Her rosettes, as so many steps of the red and the blue. */
const Steps = ({ up }: { up: Bird["up"] }) => (
  <i className="steps-bought" role="img" aria-label={`${up[0]} red, ${up[1]} blue`}>
    {[0, 1].map((path) => Array.from({ length: up[path] }, (_, i) => <i key={`${path}${i}`} className={path ? "blue" : "red"} />))}
  </i>
);

/** Between one yard and the next: who comes along. */
export function LegSheet({ g, onGo, onQuit }: { g: Game; onGo(id: number): void; onQuit(): void }) {
  const [birds] = useState(() => choices(g));
  const [picked, setPicked] = useState(() => birds.find((b) => b.fits)?.bird.id ?? 0);
  const next = YARDS[nextYard(g)];
  const opened = useRef(performance.now());
  return (
    <div className="sheet-back">
      <div className="sheet leg" role="dialog" aria-label="On to the next yard">
        <h2>
          {`${YARDS[g.map].name} is held`}
          <span aria-label={`${eggsNext(g)} eggs`}>
            <Egg size={40} gold={goldIs(g) === "home"} />
            {g.eggs}
            {eggsNext(g) > g.eggs && <em>{`+${eggsNext(g) - g.eggs}`}</em>}
          </span>
        </h2>
        <Route g={g} />
        {birds.length > 0 && <p>Pick one bird to bring along.</p>}
        <div className="along" role="group" aria-label="Who comes along">
          {birds.map(({ bird, fits }) => (
            <button key={bird.id} className={bird.id === picked ? "on" : ""} disabled={!fits} aria-pressed={bird.id === picked} onClick={() => setPicked(bird.id)}>
              <BirdPicture kind={bird.kind} w={88} h={74} />
              <b>{FLOCK[bird.kind].name}</b>
              {fits ? (
                <span>
                  <Steps up={bird.up} />
                  <u aria-label={`${bird.tally} seen off`}>
                    <RaiderPicture kind="fox" w={32} h={22} />
                    {bird.tally}
                  </u>
                </span>
              ) : (
                <span>{FLOCK[bird.kind].ground === "water" ? "No water" : "No room"}</span>
              )}
            </button>
          ))}
        </div>
        <div className="end-row">
          <button className="big" onClick={() => performance.now() - opened.current >= SETTLE && onGo(picked)}>
            {`On to ${next.name}`}
          </button>
          <button className="big plain" onClick={onQuit}>
            Save and leave
          </button>
        </div>
      </div>
    </div>
  );
}

/** How a season ended. `before` is the furthest any had got until this one. */
export function SeasonSheet({ g, best, before, onAgain, onQuit }: { g: Game; best: number; before: number; onAgain(): void; onQuit(): void }) {
  const won = isOver(g);
  const held = heldSoFar(g);
  return (
    <div className="sheet-back">
      <div className="sheet end season" role="dialog" aria-label={won ? "You held every yard" : "The henhouse is empty"}>
        <h2>{won ? "Every yard is held" : "The henhouse is empty"}</h2>
        <p className="end-yard">
          {won ? "The long season" : `${YARDS[g.map].name}, round ${g.round + 1}`}
          {RULES.filter((r) => g.rules.includes(r.id)).map((r) => (
            <span key={r.id} role="img" aria-label={r.name} title={r.name}>
              <Plate id={r.id} size={32} />
            </span>
          ))}
          <Dares n={g.dares} />
        </p>
        <Route g={g} />
        <ul className="score">
          <Tile picture={HOUSE} n={`${held}/${g.season!.route.length * LEG}`} name="Rounds">
            {held > before ? <em>New best</em> : best > held && <em className="old">{`Best ${best}`}</em>}
          </Tile>
          <Tile picture={<RaiderPicture kind="fox" w={60} h={44} />} n={g.seenOff} name="Seen off" />
          <Tile picture={CRACKED} n={g.eggsLost} name="Eggs lost" />
          {won && goldIs(g) === "home" && <Tile picture={<Egg gold />} n="Kept" name="Golden egg" />}
        </ul>
        <div className="end-row">
          <button className="big" onClick={onAgain}>
            New season
          </button>
          <button className="big plain" onClick={onQuit}>
            Back to the yards
          </button>
        </div>
      </div>
    </div>
  );
}
