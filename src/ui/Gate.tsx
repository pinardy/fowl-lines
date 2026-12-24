import type { Game } from "../game/types";
import { SHORT } from "../game/fork";
import { whyNotSwing } from "../game/gate";
import { YARDS } from "../game/yards";
import { SIGN_UP } from "../render/gate";

const WAYS = ["the short way", "the long way"];
const SHUT = { stuck: "Stuck fast.", worn: "Worn out, and resting." };

/** The button over the sign by the gate. There is nothing to see of it: the sign is in the yard (render/gate.ts), and this is what is tapped. */
export function GateButton({ g, onSwing }: { g: Game; onSwing(): void }) {
  const at = YARDS[g.map].gate;
  if (!g.gate || !at) return null;
  const { way } = g.gate;
  const why = whyNotSwing(g.gate);
  return (
    <button
      className="gate"
      style={{ left: at.x, top: at.y - SIGN_UP }}
      onClick={onSwing}
      aria-disabled={!!why}
      aria-label={`Gate: raiders go ${WAYS[way]}. ${why ? SHUT[why] : `Send them ${WAYS[way === SHORT ? 1 : 0]}`}`}
      title="G  Swing the gate"
    />
  );
}
