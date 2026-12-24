import type { PointerEvent } from "react";
import type { Game } from "../game/types";
import { isWinter } from "../game/frost";
import { isOn } from "../game/overlap";
import { rainsIn } from "../game/river";
import { SET_PIECES, setPieceOf } from "../game/setpieces";
import { ROUNDS, YARDS } from "../game/yards";
import { BrazierButton, type Held } from "./Brazier";
import { Rest } from "./Freeze";
import { Corn, Egg, Icon } from "./Icons";
import { MarketCorner } from "./Market";
import { roundName } from "./Sheets";
import type { Change, Store } from "./store";

interface Props {
  g: Game;
  store: Store;
  onStore: Change;
  /** The brazier is in hand. */
  lit: boolean;
  onPress(kind: Held, e: PointerEvent): void;
  /** The yard is stopped. */
  frozen: boolean;
  onMarket(): void;
  onFreeze(): void;
  onMenu(): void;
}

/** Along the top of the yard: the counters, whatever is special about just now, and the buttons for the music, the sound and a rest. */
export function TopBar({ g, store, onStore, lit, onPress, frozen, onMarket, onFreeze, onMenu }: Props) {
  const winter = isWinter(g.map);
  const music = store.music && !store.muted;
  return (
    <>
      <div className={`hud${winter && (g.offer.length || g.perks.length) ? " tight" : ""}`}>
        <div className={`chip${g.eggs <= 5 ? " low" : ""}`} title="Eggs left in the henhouse">
          <Egg /> <b>{g.eggs}</b>
        </div>
        <div className="chip" title="Corn to spend">
          <Corn /> <b>{g.corn}</b>
        </div>
        <div className="chip round" title={YARDS[g.map].name}>
          {"Round "}
          <b>{roundName(g)}</b>
          {!g.onward && (
            <span>
              {" / "}
              {ROUNDS}
            </span>
          )}
        </div>
        <MarketCorner g={g} onOpen={onMarket} onShow={onMenu} />
        {winter && <BrazierButton corn={g.corn} out={g.braziers.length} held={lit} onPress={onPress} />}
        {isOn(g, "fog") && <div className="chip piece fog">{SET_PIECES.fog.name}</div>}
        {isOn(g, "moon") && <div className="chip piece moon">{SET_PIECES.moon.name}</div>}
        {g.cart && <div className="chip piece cart">{SET_PIECES.cart.name}</div>}
      </div>
      <div className={`hud right${frozen ? " frozen" : ""}`}>
        <button
          className={`round-btn${music ? "" : " off"}`}
          onClick={() => onStore((s) => (s.muted ? { muted: false, music: true } : { music: !s.music }))}
          aria-label={music ? "Music off" : "Music on"}
        >
          <Icon name="music" />
        </button>
        <button className="round-btn" onClick={() => onStore((s) => ({ muted: !s.muted }))} aria-label={store.muted ? "Sound on" : "Sound off"}>
          <Icon name={store.muted ? "mute" : "sound"} />
        </button>
        <Rest busy={g.phase === "wave"} frozen={frozen} onFreeze={onFreeze} onMenu={onMenu} />
      </div>
    </>
  );
}

/** What is said across the yard as a round begins. */
export interface Calling {
  n: number;
  boss: boolean;
  /** The corn for sending it early, if it was. */
  early?: number;
}

export function Banner({ map, n, boss, early }: Calling & { map: number }) {
  const piece = setPieceOf(map, n);
  return (
    <div className={`banner${boss ? " boss" : ""}`}>
      {`Round ${n}`}
      {early !== undefined && <small className="early">{`Sent early: +${early} corn`}</small>}
      {rainsIn(map, n) && !boss && <small>Rain: the river is up</small>}
      {boss && <small>Something big is coming</small>}
      {piece && <small>{SET_PIECES[piece].text}</small>}
    </div>
  );
}
