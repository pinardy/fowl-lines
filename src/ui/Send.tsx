import { memo } from "react";
import type { Breeze, Phase } from "../game/types";
import { RAIDERS } from "../game/raiders";
import type { Heads } from "../game/rounds";
import { SET_PIECES, type SetPieceId } from "../game/setpieces";
import { Corn, Icon } from "./Icons";
import { PieceMark, fitting } from "./PieceMark";
import { RaiderPicture } from "./Pictures";
import { WindSign } from "./Wind";

interface Props {
  /** What is different about the next round, if anything is. */
  coming: SetPieceId | null;
  /** Which way the wind blows in the round that is shown, if the yard has any. */
  wind: Breeze | null;
  /** The last round sent. */
  last: number;
  /** Who is in the next round, or left of what is out: whichever is to be shown. */
  heads: readonly Heads[];
  phase: Phase;
  /** Raiders still to be seen off. */
  left: number;
  /** Corn for holding the next round. */
  pay: number;
  /** Corn for sending the next round while there are raiders about, and why that cannot be done, if it cannot. */
  early: number;
  whyNot: string;
  /** The early button has been tapped once, and wants a second. */
  armed: boolean;
  speed: number;
  auto: boolean;
  onSend(): void;
  onEarly(): void;
  onSpeed(): void;
  onAuto(): void;
}

/** Where the side panel is narrow, this many kinds can still be made out. Of more than that all but one are shown, and then how many more there are. */
const MOST = 6;

/** The bottom of the side panel: who is next, the button that sends them, and how fast it all goes. */
export const Send = memo(function Send({ coming, wind, last, heads, phase, left, pay, early, whyNot, armed, speed, auto, onSend, onEarly, onSpeed, onAuto }: Props) {
  const busy = phase === "wave";
  const ahead = !busy || armed;
  const piece = ahead ? coming : null;
  const says = `${ahead ? "Next" : "Now"}: ${[...(piece ? [SET_PIECES[piece].name] : []), ...(wind ? [`wind blowing ${wind}`] : []), ...heads.map(([kind, n]) => `${RAIDERS[kind].name} ${n}`)].join(", ")}`;
  const rest = heads.length > MOST ? heads.slice(MOST - 1).reduce((sum, [, n]) => sum + n, 0) : 0;
  // On a small phone the button for sending by itself is beside them, and there is less room still.
  const fit = fitting(heads, (wind ? 1 : 0) + (piece ? 1 : 0));
  const tight = heads.slice(fit).reduce((sum, [, n]) => sum + n, 0);
  return (
    <div className="send">
      <div className={`next${heads.length > 3 ? " many" : ""}${busy && armed ? " armed" : ""}`} role="img" aria-label={says}>
        {wind && <WindSign wind={wind} />}
        {piece ? (
          <em className={`piece ${piece}`}>
            <span className="mark">
              <PieceMark piece={piece} />
            </span>
            {/* In a crowd there is no room for both words of it on a small phone. */}
            {piece === "cart" && heads.length > 4 ? (
              <>
                <span className="long">{SET_PIECES.cart.name}</span>
                <span className="short">
                  <Corn size={30} />
                </span>
              </>
            ) : (
              <span className="name">{SET_PIECES[piece].name}</span>
            )}
          </em>
        ) : (
          !wind && <span>{ahead ? "Next" : "Now"}</span>
        )}
        {heads.map(([kind, n], i) => (
          <div key={kind} className={`${RAIDERS[kind].boss ? "boss" : ""}${rest && i >= MOST - 1 ? " extra" : ""}${i >= fit ? " squeezed" : ""}`} title={RAIDERS[kind].name}>
            <RaiderPicture kind={kind} w={60} h={42} />
            <b>{n}</b>
          </div>
        ))}
        {rest > 0 && <em className="rest">{`+${rest}`}</em>}
        {tight > 0 && <em className="rest tight">{`+${tight}`}</em>}
      </div>
      <div className="send-row">
        {busy ? (
          <button
            className={`go early${armed ? " armed" : ""}`}
            onClick={onEarly}
            disabled={!!whyNot}
            title={whyNot || `Send round ${last + 1} now, on top of this one, for ${early} corn (N)`}
          >
            {whyNot ? (
              <>
                <b>
                  {left}
                  {" left"}
                </b>
                <small>{whyNot}</small>
              </>
            ) : armed ? (
              <>
                <b>Tap again</b>
                <small>
                  {`Round ${last + 1}`}
                  <Corn size={14} />+{early}
                </small>
              </>
            ) : (
              <>
                <b>{`Round ${last + 1} now`}</b>
                <small>
                  <Corn size={14} />+{early}
                  <i>
                    {left}
                    {" left"}
                  </i>
                </small>
              </>
            )}
          </button>
        ) : (
          <button className="go" onClick={onSend} disabled={phase !== "build"}>
            <b>Send them</b>
            <small>
              <Corn size={14} />+{pay}
            </small>
          </button>
        )}
        <button className="speed" onClick={onSpeed} aria-label={`Speed ${speed} times`}>
          <Icon name={speed > 1 ? "fast" : "play"} size={20} />
          <b>{speed}×</b>
        </button>
      </div>
      <button className={`auto${auto ? " on" : ""}`} onClick={onAuto} aria-pressed={auto} aria-label="Send the next round by itself">
        <Icon name="auto" size={15} />
        <span className="word">Auto</span>
        <span className="said">
          <span className="long">Send the next round by itself</span>
          <span className="short">Auto-send</span>
          {": "}
          {auto ? "on" : "off"}
        </span>
      </button>
    </div>
  );
});
