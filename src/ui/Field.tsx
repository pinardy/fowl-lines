import { useState } from "react";
import { newField } from "../game/fencing";
import { FIELD_ROUNDS } from "../game/legs";
import { fenceBetween, fieldWith } from "../game/openfield";
import { revive } from "../game/revive";
import type { FlockId, Laid } from "../game/types";
import { drawGate } from "../render/kit";
import { drawBirdPicture, drawRaiderPicture } from "../render/pose";
import { GameScreen } from "./GameScreen";
import { YardPicture } from "./Pictures";
import { copyGame, freshSeed, type Store } from "./store";
import type { WayProps } from "./ways";

// The open field: its card on the title, and the screen it is played on, which is a yard's. What is different about it is
// in Fences.tsx.

/** For its card on the title: what somebody might have put down, and who might be standing by it. Only the middle of it shows, and not much of that. */
const SOME = [0, 2, 3].map((i) => fenceBetween([4, i], [4, i + 1]));
const MORE: Laid[] = [
  { kind: "gate", x: 575, y: 258 },
  { kind: "mud", x: 560, y: 630 },
  { kind: "hay", x: 430, y: 520 },
];
const BY_THEM: readonly [FlockId, number, number][] = [
  ["henrietta", 430, 500],
];
function standBy(ctx: CanvasRenderingContext2D) {
  drawGate(ctx, { ...MORE[0], flat: false }, 0);
  for (const [kind, x, y] of BY_THEM) {
    ctx.save();
    ctx.translate(x, y);
    drawBirdPicture(ctx, kind, 1.5);
    ctx.restore();
  }
  ctx.translate(640, 268);
  drawRaiderPicture(ctx, "fox", 1.2);
}

export const FieldPicture = () => <YardPicture map={fieldWith(SOME, MORE) ?? fieldWith([])!} w={280} over={standBy} />;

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
