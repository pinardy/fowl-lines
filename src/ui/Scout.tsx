import type { PointerEvent } from "react";
import type { FlockId } from "../game/types";
import { FLOCK, FLOCK_ORDER } from "../game/flock";
import { RAIDERS } from "../game/raiders";
import { calledOut } from "../game/rush";
import { warningKey, type Warning } from "../game/scout";
import { CloseButton } from "./Bits";
import { Corn } from "./Icons";
import { BirdPicture, RaiderPicture } from "./Pictures";
import { HenPicture } from "./Costumes";

interface Props {
  warnings: Warning[];
  /** What a bird costs now. */
  costOf(kind: FlockId): number;
  afford: number;
  /** The rounds are sending themselves, and this one is being held back. */
  holding: boolean;
  /** It is a boss rush, where nobody counts in rounds. */
  rush?: boolean;
  onRead(w: Warning): void;
  onPress(kind: FlockId, e: PointerEvent): void;
}

/** The warnings over the yard about what is coming. */
export function Scout({ warnings, costOf, afford, holding, rush, onRead, onPress }: Props) {
  return (
    <section className="scout" aria-label="What is coming">
      {warnings.map((w) => (
        <article key={warningKey(w)}>
          {w.hen ? <HenPicture kind={w.kind} w={84} h={66} /> : <RaiderPicture kind={w.kind} w={84} h={66} />}
          <div>
            <h3>
              <em className={w.next ? "soon" : ""}>{w.next ? (rush ? "Next" : "Next round") : `Round ${w.round}`}</em>
              {rush && RAIDERS[w.kind].boss ? calledOut(w.round) : `${RAIDERS[w.kind].name}${w.hen ? " in disguise" : ""}`}
            </h3>
            <p>{w.text}</p>
            {w.bring.length > 0 && (
              <div className="bring">
                Bring:
                {w.bring.map(({ kind, have }) =>
                  have ? (
                    <span key={kind} className="have">
                      <BirdPicture kind={kind} w={32} h={34} />
                      {FLOCK[kind].name}
                      {" ✓"}
                    </span>
                  ) : (
                    <button
                      key={kind}
                      className={afford & (1 << FLOCK_ORDER.indexOf(kind)) ? "" : "poor"}
                      onPointerDown={(e) => onPress(kind, e)}
                      aria-label={`${FLOCK[kind].name}, ${costOf(kind) ? `${costOf(kind)} corn` : "free"}`}
                    >
                      <BirdPicture kind={kind} w={32} h={34} />
                      {FLOCK[kind].name}
                      {costOf(kind) > 0 && <Corn size={14} />}
                      {costOf(kind) || "Free"}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>
          <CloseButton onClose={() => onRead(w)} says={`Put away the warning about the ${RAIDERS[w.kind].name}`} />
        </article>
      ))}
      {holding && <p className="hold">{rush ? "They are waiting for you." : "The next round is waiting for you."} Press Send them when you are ready.</p>}
    </section>
  );
}
