import { memo } from "react";
import type { Phase } from "../game/types";
import { kindsIn } from "../game/rounds";
import { SET_PIECES, setPieceOf } from "../game/setpieces";
import { Corn, Icon } from "./Icons";
import { RaiderPicture } from "./Pictures";

interface Props {
  map: number;
  /** Rounds held, and the last one sent. */
  round: number;
  last: number;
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

/** The bottom of the side panel: who is next, the button that sends them, and how fast it all goes. */
export const Send = memo(function Send({ map, round, last, phase, left, pay, early, whyNot, armed, speed, auto, onSend, onEarly, onSpeed, onAuto }: Props) {
  const busy = phase === "wave";
  // While the player makes up their mind about the next round, that is the one to show.
  const ahead = !busy || armed;
  const kinds = ahead ? kindsIn(map, last + 1) : Array.from({ length: last - round }, (_, i) => kindsIn(map, last - i)).flat();
  const piece = ahead ? setPieceOf(map, last + 1) : null;
  return (
    <div className="send">
      <div className={`next${piece ? " odd" : ""}`}>
        <span>{ahead ? "Next" : "Now"}</span>
        {piece && <em className={`piece ${piece}`}>{SET_PIECES[piece].name}</em>}
        {[...new Set(kinds)].slice(0, piece ? 3 : 5).map((kind) => (
          <RaiderPicture key={kind} kind={kind} w={34} h={30} />
        ))}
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
      <button className={`auto${auto ? " on" : ""}`} onClick={onAuto} aria-pressed={auto}>
        <Icon name="auto" size={15} />
        <span>
          <span className="long">Send the next round by itself</span>
          <span className="short">Auto-send</span>
          {": "}
          {auto ? "on" : "off"}
        </span>
      </button>
    </div>
  );
});
