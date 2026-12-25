import { YardPicture } from "./Pictures";
import type { Store } from "./store";
import type { WayProps } from "./ways";

// The boss rush: every last boss there is, one after another.

export const RushPicture = () => <YardPicture map={0} w={280} />;

export const rushLine = ({ rush }: Store): string => (rush.best ? `Best: ${rush.best} bosses` : "Every boss, one after another.");

export function RushScreen({ onQuit }: WayProps) {
  return <button onClick={onQuit}>Back</button>;
}
