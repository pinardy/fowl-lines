import { YardPicture } from "./Pictures";
import type { Store } from "./store";
import type { WayProps } from "./ways";

// Two players and one phone: one sets out the flock, the other is the fox, and then they swap.

export const DuelPicture = () => <YardPicture map={1} w={280} />;

export const duelLine = (_: Store): string => "One guards. One is the fox. Then swap.";

export function DuelScreen({ onQuit }: WayProps) {
  return <button onClick={onQuit}>Back</button>;
}
