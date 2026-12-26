import { Fragment, useMemo, useRef, useState } from "react";
import type { Game } from "../game/types";
import { fieldWith } from "../game/openfield";
import { codeOf, fieldFrom, hasBeaten, inFours, isOf, rivalField, toBeat } from "../game/swap";
import { YARDS } from "../game/yards";
import { drawGate } from "../render/kit";
import { CloseButton, Sheet, SureButton } from "./Bits";
import { copyWords, linkTo } from "./links";
import { sound } from "./noises";
import { YardPicture } from "./Pictures";
import { carryOn, freshSeed, type Store } from "./store";
import { useAfter } from "./useAfter";
import { useSeen } from "./useSeen";

// Swapping open fields with a friend: the sheet that a field's code is sent from, and the one that a friend's is put into.
// What is in a code is in game/swap.ts, and what the page's address has to do with it is in links.ts.

export type Swapping = "send" | "code";

/** A flag, for the round to beat. */
export const Flag = ({ size }: { size: number }) => (
  <svg className="flag" width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M-6 10.5 V-10" stroke="#fff6e3" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M-5 -9.5 C0 -12 4 -6.5 9.5 -9 L7 -3.5 L9.5 2 C4 4.5 0 -1 -5 1.5 Z" fill="#b5392c" stroke="#fff6e3" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

/** The field as it lies, with nobody in it. */
function Lie({ fences, kit }: Pick<Game, "fences" | "kit">) {
  const map = fieldWith(fences, kit) ?? fieldWith([])!;
  const gate = useMemo(() => {
    const { wicket } = YARDS[map];
    return wicket && ((ctx: CanvasRenderingContext2D) => drawGate(ctx, wicket, 0));
  }, [map]);
  return <YardPicture map={map} w={420} first over={gate} />;
}

/** Whether there is anything in a field to be sent. */
const isLaid = (g: Game | null): g is Game => !!g && g.fences.length + g.kit.length > 0;

/** For the open field's card on the title. */
export function SwapButtons({ store: { open, visit }, onSwap }: { store: Store; onSwap(to: Swapping): void }) {
  return (
    <>
      {isLaid(open) && (
        <button className="big plain send-field" onClick={() => onSwap("send")} aria-label="Send your field to a friend">
          Send
        </button>
      )}
      <button className="big plain" onClick={() => onSwap("code")}>
        {visit ? "Friend's field" : "Friend's code"}
      </button>
    </>
  );
}

/** The same wherever a field is paused, or over. */
export function SendButton({ g }: { g: Game }) {
  const [up, setUp] = useState(false);
  if (g.way !== "field" || !isLaid(g)) return null;
  return (
    <>
      <button className="big plain" onClick={() => setUp(true)}>
        Send to a friend
      </button>
      {up && <SendSheet g={g} onClose={() => setUp(false)} />}
    </>
  );
}

const SAID_FOR = 2500;

export function SendSheet({ g, onClose }: { g: Game; onClose(): void }) {
  const code = useMemo(() => codeOf(g), [g]);
  const letters = useRef<HTMLParagraphElement>(null);
  const [said, setSaid] = useState("");
  useAfter(said === "Copied" ? said : "", SAID_FOR, () => setSaid(""));
  const fours = inFours(code);
  const link = linkTo(code);
  const round = Math.max(g.round, g.rival?.round ?? 0);
  const dare = round ? `Can you beat round ${round}?` : "Can you hold my field?";
  /** Picks all of the letters out, for whoever has to copy them by hand. */
  const pick = () => letters.current && getSelection()?.selectAllChildren(letters.current);
  const copy = async () => {
    if (await copyWords(link || fours.join(" "))) {
      sound("pick");
      return setSaid("Copied");
    }
    pick();
    sound("tick");
    setSaid("Hold the code to copy it");
  };
  const share = async () => {
    try {
      await navigator.share(link ? { title: "Fowl Lines", text: dare, url: link } : { title: "Fowl Lines", text: `Fowl Lines. ${dare} Code: ${fours.join(" ")}` });
    } catch (e) {
      // Thinking better of it is one thing, and not being allowed to is another.
      if ((e as Error)?.name !== "AbortError") await copy();
    }
  };
  return (
    <Sheet says="Send this field" className="swap">
      <Lie {...g} />
      <div className="swap-side">
        <h2>{code ? dare : "This field has no code"}</h2>
        {code && (
          <p ref={letters} className={`code${fours.length > 8 ? " long" : ""}`} onClick={pick} aria-label={`The code: ${fours.join(" ")}`}>
            {fours.map((four, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                <span>{four}</span>
              </Fragment>
            ))}
          </p>
        )}
        <div className="swap-row" role="status">
          {said && said !== "Copied" && <strong>{said}</strong>}
        </div>
        {code && (
          <div className="swap-row">
            <button className="big" onClick={copy}>
              {said === "Copied" ? said : link ? "Copy link" : "Copy code"}
            </button>
            {typeof navigator.share === "function" && (
              <button className="big plain" onClick={share}>
                Share
              </button>
            )}
          </div>
        )}
      </div>
      <CloseButton onClose={onClose} size={26} />
    </Sheet>
  );
}

/** How long nobody has to type for before they are told that a code is no good. Until then they may only be halfway. */
const HALFWAY = 900;
const EMPTY = { fences: [], kit: [] };
/** Whether there is a mouse. With a finger, the keyboard only comes up when it is asked for. */
const hasMouse = (): boolean => matchMedia("(pointer: fine)").matches;

/** What to show in the box for something typed or pasted in it: that, or out of a whole message with a good code in it, only the code. */
function tidied(text: string): string {
  const { code } = fieldFrom(text);
  return code && /[:#]/.test(text) ? inFours(code).join(" ") : text;
}

/** `sent` is what the page was opened with, if it was. */
export function CodeSheet({ store: { visit, rules }, sent, onPlay, onClose }: { store: Store; sent: string; onPlay(g: Game): void; onClose(): void }) {
  const seen = useSeen();
  const [typed, setTyped] = useState(() => tidied(`#field=${sent}`).replace(/^#field=/, ""));
  const { field, code, why } = useMemo(() => fieldFrom(typed), [typed]);
  const [slow, setSlow] = useState(typed);
  useAfter(typed, HALFWAY, () => setSlow(typed));
  // The one there is to go on with, unless there is another in the box.
  const mine = visit && (!typed || isOf(visit, code)) ? visit : null;
  const shown = mine ?? field;
  const mark = mine?.rival ? mine.rival.round : field?.round;
  const begun = !!mine && mine.round + mine.towers.length + mine.sent > 0;
  const go = () => {
    if (mine) onPlay(carryOn(mine));
    else if (field) onPlay(rivalField(field, rules, freshSeed()));
  };
  return (
    <Sheet says="A friend's field" className={`swap get${seen.cramped ? " cramped" : seen.narrow ? " narrow" : ""}`} behind="swap-back" style={seen.style}>
      <div className={`swap-lie${shown ? "" : " none"}`}>
        <Lie {...(shown ?? EMPTY)} />
        {!!mark && (
          <b className="mark">
            <Flag size={40} />
            {`Beat round ${mark}`}
          </b>
        )}
      </div>
      <div className="swap-side">
        <textarea
          value={typed}
          onChange={(e) => setTyped(tidied(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            if (e.key !== "Enter") return;
            e.preventDefault();
            // With another on the go, there is something to be asked first.
            if (shown && (mine || !visit)) go();
          }}
          rows={2}
          maxLength={4000}
          autoFocus={!sent && hasMouse()}
          placeholder="Friend's code or link"
          aria-label="Friend's code or link"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
        />
        <div className="swap-row">
          <strong role="status">{mine ? begun && `Round ${mine.phase === "won" ? mine.round : mine.round + 1}${hasBeaten(mine) ? ": beaten!" : ""}` : field || slow !== typed ? "" : why}</strong>
          {mine ? (
            <button className="big" onClick={go}>
              {begun ? "Go on" : "Play"}
            </button>
          ) : visit && field ? (
            <SureButton key={code} again="Drop the other?" onSure={go}>
              Play
            </SureButton>
          ) : (
            <button className="big" onClick={go} disabled={!field}>
              Play
            </button>
          )}
        </div>
      </div>
      <CloseButton onClose={onClose} size={26} />
    </Sheet>
  );
}

/** Beside the counter for the rounds, until it has been beaten. */
export const Mark = ({ g }: { g: Game }) => (
  <span className="to-beat" role="img" aria-label={`Beat round ${toBeat(g)}`} title={`Beat round ${toBeat(g)}`}>
    <Flag size={30} />
    {toBeat(g)}
  </span>
);

/** Said once, as it is beaten. */
export const Beaten = ({ round }: { round: number }) => (
  <div className="dare-call beaten" role="status">
    <Flag size={58} />
    <b>{`You beat round ${round}!`}</b>
  </div>
);
