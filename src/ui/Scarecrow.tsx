import { useEffect, useRef } from "react";
import type { Game, Scarecrow } from "../game/types";
import { isWinter } from "../game/frost";
import { canMoveHim } from "../game/moving";
import { hasMagpie } from "../game/scarecrow";
import { isMinded } from "../game/supper";
import { drawStraw } from "../render/scarecrow";
import { Icon } from "./Icons";

// What is shown when the scarecrow is tapped. There is no button for him anywhere else.

/** What he goes by, in hand, where a bird would go by her name. */
export const STRAWMAN = "scarecrow";

const PICTURE = { w: 104, h: 108, sharp: 3 };

function Picture({ winter, magpie }: { winter: boolean; magpie: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(PICTURE.sharp, 0, 0, PICTURE.sharp, 0, 0);
    ctx.clearRect(0, 0, PICTURE.w, PICTURE.h);
    ctx.translate(PICTURE.w / 2, PICTURE.h - 5);
    ctx.scale(1.2, 1.2);
    drawStraw(ctx, 0, winter, magpie);
  }, [winter, magpie]);
  return <canvas ref={ref} width={PICTURE.w * PICTURE.sharp} height={PICTURE.h * PICTURE.sharp} aria-hidden="true" />;
}

/** What takes the shop's place while he is picked. */
export function ScarecrowPanel({ g, him, onClose, onMove }: { g: Game; him: Scarecrow; onClose(): void; onMove(): void }) {
  const magpie = hasMagpie(him);
  return (
    <div className="panel scarecrow">
      <div className="mugshot">
        <Picture winter={isWinter(g.map)} magpie={magpie} />
        <button className="round-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" size={24} />
        </button>
        <b>Scarecrow</b>
      </div>
      <p className="blurb">{magpie ? "Raiders are used to him here. Time to move him." : g.beds.some((_, i) => isMinded(g, i)) ? "Nobody eats from the bed beside him." : "Raiders on foot stop short here. Flyers go round."}</p>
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
