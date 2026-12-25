import type { PointerEvent } from "react";
import type { Game } from "../game/types";
import { dogOf, isReady } from "../game/dog";

// Bramble the sheepdog, who is tapped where she lies, and then sent to wherever is tapped next.

/** What she goes by, in hand, where a bird would go by her name. */
export const DOG = "bramble";

/** Everything about her that the page has to know of straight away. */
export function dogState(g: Game): string {
  const dog = dogOf(g);
  return dog ? `${dog.doing}${dog.doing === "home" ? `${dog.x},${dog.y}` : ""}${dog.rest > 0}` : "";
}

/** The button over her while she is at home. There is nothing to see of it: she is in the yard (render/herding.ts), and this is what is tapped. */
export function DogButton({ g, held, onPress }: { g: Game; held: boolean; onPress(e: PointerEvent): void }) {
  const dog = dogOf(g);
  if (!dog || dog.doing !== "home") return null;
  const ready = isReady(g);
  return (
    <button
      className="bramble"
      style={{ left: dog.x, top: dog.y - 18 }}
      onPointerDown={onPress}
      aria-pressed={held}
      aria-disabled={!ready}
      aria-label={`Bramble the sheepdog. ${ready ? "Send her to a place on the path" : dog.rest > 0 ? "Out of breath" : "Asleep until the next round"}`}
      title="K  Send Bramble"
    />
  );
}
