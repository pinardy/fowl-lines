import type { PointerEvent, ReactNode } from "react";
import type { Game } from "../game/types";
import { isTrying } from "../game/dared";
import { isWinter } from "../game/frost";
import { goldIs } from "../game/golden";
import { lastRound } from "../game/legs";
import { isOn } from "../game/overlap";
import { rainsIn } from "../game/river";
import { boutNow, calledOut, isRush, isShowGround } from "../game/rush";
import { SET_PIECES, setPieceOf } from "../game/setpieces";
import { YARDS } from "../game/yards";
import type { Alarm } from "./alarm";
import { BrazierButton, type Held } from "./Brazier";
import { CornChip } from "./CornChip";
import { DareMark } from "./Dare";
import { Edges, Eggs } from "./Eggs";
import { Rest } from "./Freeze";
import { Icon } from "./Icons";
import { MarketCorner } from "./Market";
import { roundName } from "./Sheets";
import type { Change, Store } from "./store";

interface Props {
  g: Game;
  store: Store;
  onStore: Change;
  /** An egg has just gone. */
  alarm: Alarm | null;
  /** Not 0 when a rook has just been at the corn. */
  robbed: number;
  /** The brazier is in hand. */
  lit: boolean;
  onPress(kind: Held, e: PointerEvent): void;
  /** The yard is stopped. */
  frozen: boolean;
  onMarket(): void;
  onFreeze(): void;
  onMenu(): void;
  /** Whatever else goes beside the counters. */
  children?: ReactNode;
}

/** Along the top of the yard: the counters, whatever is special about just now, and the buttons for the music, the sound and a rest. */
export function TopBar({ g, store, onStore, alarm, robbed, lit, onPress, frozen, onMarket, onFreeze, onMenu, children }: Props) {
  const winter = isWinter(g.map);
  // The mark for it says as much.
  const murk = isTrying(g, "murk");
  const music = store.music && !store.muted;
  return (
    <>
      <Edges alarm={alarm} />
      <div className={`hud${((winter && !isRush(g)) || g.way === "field") && (g.offer.length || g.perks.length) ? " tight" : ""}`}>
        <Eggs eggs={g.eggs} gold={goldIs(g)} alarm={alarm} />
        <CornChip corn={g.corn} robbed={robbed} />
        <div className="chip round" title={YARDS[g.map].name}>
          {isRush(g) ? "Boss " : "Round "}
          <b>{isRush(g) ? boutNow(g) : roundName(g)}</b>
          {g.dare && g.phase === "wave" ? (
            <DareMark g={g} />
          ) : !g.onward && (
            <span>
              {" / "}
              {lastRound(g)}
            </span>
          )}
        </div>
        <MarketCorner g={g} onOpen={onMarket} onShow={onMenu} />
        {winter && !isRush(g) && <BrazierButton corn={g.corn} out={g.braziers.length} held={lit} onPress={onPress} />}
        {children}
        {isOn(g, "fog") && !murk && <div className="chip piece fog">{SET_PIECES.fog.name}</div>}
        {isOn(g, "moon") && <div className="chip piece moon">{SET_PIECES.moon.name}</div>}
        {isOn(g, "lamps") && !murk && <div className="chip piece lamps">{SET_PIECES.lamps.name}</div>}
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
        <Rest busy={g.phase === "wave" && !g.rules.includes("nostop")} frozen={frozen} onFreeze={onFreeze} onMenu={onMenu} />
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

/** `own` is which of the yard's own rounds it is. */
export function Banner({ map, own, n, boss, early }: Calling & { map: number; own: number }) {
  const piece = setPieceOf(map, own);
  return (
    <div className={`banner${boss ? " boss" : ""}`}>
      {isShowGround(map) ? calledOut(own) : `Round ${n}`}
      {early !== undefined && <small className="early">{`Sent early: +${early} corn`}</small>}
      {rainsIn(map, own) && !boss && <small>Rain: the river is up</small>}
      {boss && !isShowGround(map) && <small>Something big is coming</small>}
      {piece && <small>{SET_PIECES[piece].text}</small>}
    </div>
  );
}
