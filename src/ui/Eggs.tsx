import type { Alarm } from "./alarm";
import type { GoldIs } from "../game/golden";
import { Egg } from "./Icons";

/** What to say about the golden one, for whoever cannot see the colour of it. */
const SAYS: Record<GoldIs, string> = { home: ", and the golden one", out: ". The golden one has been taken", gone: "" };

/** The egg counter, with the golden egg on it for as long as there is one, and the red round the edges of the yard when one has been lost. */
export function Eggs({ eggs, gold, alarm }: { eggs: number; gold: GoldIs | null; alarm: Alarm | null }) {
  return (
    <div key={alarm?.n} className={`chip eggs${eggs <= 5 ? " low" : ""}${alarm ? ` ${alarm.what}` : ""}${gold === "out" ? " robbed-gold" : ""}`} title={`Eggs left in the henhouse${gold ? SAYS[gold] : ""}`}>
      <Egg gold={gold === "home" || gold === "out"} /> <b>{eggs}</b>
    </div>
  );
}

export const Edges = ({ alarm }: { alarm: Alarm | null }) => (alarm?.what === "lost" ? <div key={alarm.n} className="edges" /> : null);
