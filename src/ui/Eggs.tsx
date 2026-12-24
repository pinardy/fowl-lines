import type { Alarm } from "./alarm";
import { Egg } from "./Icons";

/** The egg counter, and the red round the edges of the yard when one has been lost. */
export function Eggs({ eggs, alarm }: { eggs: number; alarm: Alarm | null }) {
  return (
    <div key={alarm?.n} className={`chip eggs${eggs <= 5 ? " low" : ""}${alarm ? ` ${alarm.what}` : ""}`} title="Eggs left in the henhouse">
      <Egg /> <b>{eggs}</b>
    </div>
  );
}

export const Edges = ({ alarm }: { alarm: Alarm | null }) => (alarm?.what === "lost" ? <div key={alarm.n} className="edges" /> : null);
