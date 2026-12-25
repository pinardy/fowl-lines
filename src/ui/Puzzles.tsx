import type { Store } from "./store";
import type { WayProps } from "./ways";

/** For its card on the title. */
export const PuzzlePicture = () => <div className="way-picture" aria-hidden="true" />;

export const puzzleLine = (_: Store): string => "";

export function PuzzleScreen({ onQuit }: WayProps) {
  return <button onClick={onQuit}>Back</button>;
}
