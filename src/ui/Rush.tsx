import { BOUTS, boutNow } from "../game/rush";
import { paintRushCard } from "../render/rush";
import { CardPicture } from "./Pictures";
import type { Store } from "./store";

// The boss rush: every last boss, one after another. This is its card on the title. It is played like any yard, and the
// fights are in game/rush.ts.

export const RushPicture = () => <CardPicture paint={paintRushCard} />;

export function rushLine({ rush, parade }: Store): string {
  if (parade) return `Boss ${boutNow(parade)} of ${BOUTS}`;
  return rush.won ? `All ${BOUTS} bosses seen off` : rush.best ? `Best: ${rush.best} of ${BOUTS} bosses` : "Every boss, one after another.";
}
