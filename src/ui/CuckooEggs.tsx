import type { Game } from "../game/types";
import { isBroody } from "../game/cuckoo";
import { FLOCK } from "../game/flock";
import { liftOf } from "../game/ground";
import { EGG_UP } from "../render/cuckoo";

/** Who has been left with a cuckoo's egg, for the loop to know when that changes. */
export const broodyKey = (g: Game): string => g.towers.filter((b) => isBroody(g, b)).map((b) => b.id).join();

/** A button over every cuckoo's egg there is, to take it off. There is nothing to see of it: the egg and the ring round it are in the yard (render/cuckoo.ts), and this is what is tapped. */
export function CuckooEggs({ g, onTap }: { g: Game; onTap(id: number): void }) {
  return (
    <>
      {g.towers.map(
        (b) =>
          isBroody(g, b) && (
            <button key={b.id} className="cuckoo-egg" style={{ left: b.x, top: b.y - liftOf(g.map, b) - EGG_UP }} onClick={() => onTap(b.id)} aria-label={`Take the cuckoo's egg off ${FLOCK[b.kind].name}`} />
          ),
      )}
    </>
  );
}
