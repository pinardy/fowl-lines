import { useEffect, useRef, type MouseEvent, type MutableRefObject } from "react";
import type { Game, Raider, RaiderId } from "../game/types";
import { placeIn } from "../game/scarecrow";
import { unlockAudio } from "../audio/sounds";
import { raised } from "../render/barn";
import { hopOf } from "../render/boats";
import { drawHenPicture } from "../render/disguise";
import { Drawing } from "./Pictures";
import { toStage, useFit } from "./stage";
import { birdAt } from "./useHand";
import { useLatest } from "./useLatest";

/** Who is dressed as a hen, for the loop to know when that changes. */
export const costumeKey = (g: Game): string => g.raiders.filter((r) => r.hen).map((r) => r.id).join();

/** How high up the middle of him is. */
const MIDDLE = 27;
const upOf = (g: Game, r: Raider): number => r.y - raised(g, r) - hopOf(g, r) - MIDDLE;
/** The ticks between a finger making for him and coming down, at the ordinary speed, and how near his middle always means him, whoever is behind. */
const LATE = 5;
const HIS = 24;

interface Props {
  game: MutableRefObject<Game>;
  /** How fast it is all going, which is 0 while the yard is stopped. */
  speed: number;
  /** Somebody has been tapped: him, or a bird he is only in front of. */
  onTap(id: number): void;
}

/** A button over everybody who is dressed as a hen, which goes along with him. There is nothing to see of it: finding him is the game. */
export function Costumes({ game, speed, onTap }: Props) {
  const fit = useFit();
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const now = useLatest({ speed });
  const g = game.current;

  // They are moved straight on the page, or everything round the yard would have to be drawn again with every step he takes.
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const g = game.current;
      for (const r of g.raiders) {
        const button = r.hen && buttons.current.get(r.id);
        if (!button) continue;
        // A little behind him, as a finger is.
        const at = placeIn(g, r, -LATE * now.current.speed);
        button.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(upOf(g, { ...r, ...at }))}px)`;
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [game, now]);

  const tap = (r: Raider, e: MouseEvent) => {
    const g = game.current;
    unlockAudio();
    const at = toStage(fit.current, e.clientX, e.clientY);
    // A key has no place. A finger on a bird he is going by means her, unless it is right on him.
    const bird = e.detail > 0 && Math.hypot(at.x - r.x, at.y - upOf(g, r)) > HIS && birdAt(g, at);
    onTap(bird || r.id);
  };
  return (
    <>
      {g.raiders.map(
        (r) =>
          r.hen && (
            <button
              key={r.id}
              className="costume"
              ref={(el) => void (el ? buttons.current.set(r.id, el) : buttons.current.delete(r.id))}
              onClick={(e) => tap(r, e)}
              // Enter and the space bar send the next round from anywhere else.
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && e.stopPropagation()}
              aria-label="Pull off the costume"
            />
          ),
      )}
    </>
  );
}

/** Him, for a card. */
export const HenPicture = ({ kind, w, h }: { kind: RaiderId; w: number; h: number }) => <Drawing w={w} h={h} of={kind} paint={(ctx) => drawHenPicture(ctx, kind, w, h)} />;
