import type { Game, MedalId, TrophyId } from "../game/types";
import { trophiesFrom, trophyIn, trophyOf } from "../game/trophies";
import { YARDS } from "../game/yards";
import { Sheet } from "./Bits";
import type { Store } from "./store";
import { EmptyHook, TrophyPicture } from "./TrophyPictures";

// The trophies: the button for them on the title, the shelf it opens, and the few words there are about them elsewhere.

const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** On the title, once there is one to show: the one that is being brought along. */
export function TrophyButton({ store: { won, trophy }, onOpen }: { store: Store; onOpen(): void }) {
  if (!trophiesFrom(won).length) return null;
  return (
    <button className="big plain trophy-button" onClick={onOpen} aria-label={trophy ? `Trophies. Bringing ${trophyOf(trophy).name}` : "Trophies"}>
      {trophy && <TrophyPicture id={trophy} />}
      <span>Trophies</span>
    </button>
  );
}

/** All of them, in the order of the yards. One that has not been won is a dark shape, and says where it is to be had. */
export function Shelf({ store: { won, trophy }, onBring, onClose }: { store: Store; onBring(id: TrophyId | null): void; onClose(): void }) {
  const mine = trophiesFrom(won);
  return (
    <Sheet says="Trophies" className="shelf">
      <h2>Trophies</h2>
      <ul>
        {YARDS.map(({ name: yard }, map) => {
          const it = trophyIn(map);
          if (!it) return null;
          const { id, name, text } = it;
          const on = id === trophy;
          return (
            <li key={id}>
              {mine.includes(id) ? (
                <button className={on ? "on" : ""} aria-pressed={on} aria-label={`${capital(name)}. ${text}`} title={text} onClick={() => onBring(on ? null : id)}>
                  <TrophyPicture id={id} />
                  <span>{capital(name)}</span>
                </button>
              ) : (
                <div role="img" aria-label={`Hold ${yard} to win this one`}>
                  <TrophyPicture id={id} dark />
                  <span>{yard}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="brought" aria-live="polite">
        {trophy ? <TrophyPicture id={trophy} /> : <EmptyHook />}
        {trophy ? trophyOf(trophy).text : "Pick one to bring to your next game."}
      </p>
      <button className="big" onClick={onClose}>
        Done
      </button>
    </Sheet>
  );
}

/** On the end sheet, the first time a yard is held. */
export function Kept({ g, fresh }: { g: Game; fresh: readonly MedalId[] }) {
  const it = g.way === "yard" && !g.season && fresh.includes("held") ? trophyIn(g.map) : undefined;
  if (!it) return null;
  return (
    <p className="kept">
      <TrophyPicture id={it.id} />
      {`You keep ${it.name}.`}
    </p>
  );
}

/** On the pause sheet: what was brought along to this game. */
export function Brought({ id }: { id: TrophyId | null }) {
  if (!id) return null;
  const { name, text } = trophyOf(id);
  return (
    <span className="brought-here" role="img" aria-label={`Playing with ${name}. ${text}`} title={`${capital(name)}. ${text}`}>
      <TrophyPicture id={id} />
    </span>
  );
}
