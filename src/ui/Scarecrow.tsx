import type { Game, Scarecrow } from "../game/types";
import { isWinter } from "../game/frost";
import { canMoveHim } from "../game/moving";
import { hasMagpie } from "../game/scarecrow";
import { isBrewing } from "../game/storm";
import { isMinded } from "../game/supper";
import { drawStraw } from "../render/scarecrow";
import { CloseButton } from "./Bits";
import { Drawing } from "./Pictures";

// What is shown when the scarecrow is tapped. There is no button for him anywhere else.

/** What he goes by, in hand, where a bird would go by her name. */
export const STRAWMAN = "scarecrow";

const PICTURE = { w: 104, h: 108 };

/** What takes the shop's place while he is picked. */
export function ScarecrowPanel({ g, him, onClose, onMove }: { g: Game; him: Scarecrow; onClose(): void; onMove(): void }) {
  const magpie = hasMagpie(him);
  const winter = isWinter(g.map);
  return (
    <div className="panel scarecrow">
      <div className="mugshot">
        <Drawing
          {...PICTURE}
          loose
          of={`${winter} ${magpie}`}
          paint={(ctx) => {
            ctx.translate(PICTURE.w / 2, PICTURE.h - 5);
            ctx.scale(1.2, 1.2);
            drawStraw(ctx, 0, winter, magpie);
          }}
        />
        <CloseButton onClose={onClose} size={24} />
        <b>Scarecrow</b>
      </div>
      <p className="blurb">{isBrewing(g) ? "Lightning will stun raiders in his ring." : magpie ? "Raiders are used to him here. Time to move him." : g.beds.some((_, i) => isMinded(g, i)) ? "Nobody eats from the bed beside him." : "Raiders on foot stop short here. Flyers go round."}</p>
      {canMoveHim(g) ? (
        <button className="shift" onClick={onMove} aria-label="Move the scarecrow, free">
          Move
        </button>
      ) : (
        <p className="not-sold">Move him after the round.</p>
      )}
    </div>
  );
}
