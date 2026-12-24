import { memo } from "react";
import type { Phase } from "../game/types";
import { kindsIn, roundPay } from "../game/rounds";
import { Corn, Icon } from "./Icons";
import { RaiderPicture } from "./Pictures";

interface Props {
  round: number;
  phase: Phase;
  /** Raiders still to be seen off. */
  left: number;
  speed: number;
  auto: boolean;
  onSend(): void;
  onSpeed(): void;
  onAuto(): void;
}

/** The bottom of the side panel: who is next, the button that sends them, and how fast it all goes. */
export const Send = memo(function Send({ round, phase, left, speed, auto, onSend, onSpeed, onAuto }: Props) {
  const busy = phase === "wave";
  const kinds = kindsIn(round + 1);
  return (
    <div className="send">
      <div className="next">
        <span>{busy ? "Now" : "Next"}</span>
        {kinds.slice(0, 5).map((kind) => (
          <RaiderPicture key={kind} kind={kind} w={34} h={30} />
        ))}
      </div>
      <div className="send-row">
        <button className="go" onClick={onSend} disabled={phase !== "build"}>
          {busy ? (
            <>
              <b>{left}</b>
              {" to go"}
            </>
          ) : (
            <>
              <b>Send them</b>
              <small>
                <Corn size={14} />+{roundPay(round + 1)}
              </small>
            </>
          )}
        </button>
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
