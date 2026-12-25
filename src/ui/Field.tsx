import { useState } from "react";
import { newField } from "../game/fencing";
import { FIELD_ROUNDS } from "../game/legs";
import { fenceBetween, fieldWith } from "../game/openfield";
import { revive } from "../game/revive";
import type { FlockId } from "../game/types";
import { drawBirdPicture, drawRaiderPicture } from "../render/pose";
import { GameScreen } from "./GameScreen";
import { YardPicture } from "./Pictures";
import { copyGame, freshSeed, type Store } from "./store";
import type { WayProps } from "./ways";

// The open field: its card on the title, and the screen it is played on, which is a yard's. What is different about it is
// in Fences.tsx.

/** For its card on the title: some fences somebody might have put up, and who might be standing by them. Only the middle of it shows. */
const line = (col: number, top: number) => [0, 1, 2, 3].map((i) => fenceBetween([col, top + i], [col, top + i + 1]));
const SOME = [...line(5, 1), ...line(4, 0), ...line(2, 1)];
const BY_THEM: readonly [FlockId, number, number][] = [
  ["henrietta", 752, 350],
  ["ziggy", 385, 520],
  ["dot", 752, 560],
];
function standBy(ctx: CanvasRenderingContext2D) {
  for (const [kind, x, y] of BY_THEM) {
    ctx.save();
    ctx.translate(x, y);
    drawBirdPicture(ctx, kind, 1.5);
    ctx.restore();
  }
  ctx.translate(640, 400);
  drawRaiderPicture(ctx, "fox", 1.5);
}

export const FieldPicture = () => <YardPicture map={fieldWith(SOME) ?? fieldWith([])!} w={280} over={standBy} />;

/** How far one has been held, or how far along the one that is waiting is. */
export function fieldLine({ field, open }: Store): string {
  if (open) return `Round ${open.phase === "won" ? open.round : open.round + 1}${open.onward ? "" : ` of ${FIELD_ROUNDS}`}`;
  if (field.won) return field.best > FIELD_ROUNDS ? `Held all ${FIELD_ROUNDS} rounds, and on to ${field.best}` : `Held all ${FIELD_ROUNDS} rounds`;
  return field.best ? `Best: round ${field.best} of ${FIELD_ROUNDS}` : "There is no path. Your fences make one.";
}

export function FieldScreen({ store, onStore, onQuit, again }: WayProps) {
  // Read again like one that was written down, so that it is laid out as its fences say.
  const [first] = useState(() => (store.open && !again ? revive(copyGame(store.open)) : newField(store.rules, freshSeed())));
  return <GameScreen first={first} store={store} onStore={onStore} onQuit={onQuit} />;
}
