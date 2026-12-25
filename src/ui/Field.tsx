import type { Store } from "./store";
import type { WayProps } from "./ways";

/** For its card on the title. */
export const FieldPicture = () => <div className="way-picture" aria-hidden="true" />;

export const fieldLine = (_: Store): string => "";

export function FieldScreen({ onQuit }: WayProps) {
  return <button onClick={onQuit}>Back</button>;
}
