import type { Store } from "./store";
import type { WayProps } from "./ways";

/** For its card on the title. */
export const FoxPicture = () => <div className="way-picture" aria-hidden="true" />;

export const foxLine = (_: Store): string => "";

export function FoxScreen({ onQuit }: WayProps) {
  return <button onClick={onQuit}>Back</button>;
}
