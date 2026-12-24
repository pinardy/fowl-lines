import { useEffect, useRef, useState } from "react";
import { sound } from "./noises";

/** What cannot be taken back wants two taps: how long the first one lasts, and how soon is too soon for the second, in milliseconds. */
export const ARMED = 3000;
export const TOO_SOON = 300;

/** Does something on the second tap. The first only asks, and two in a twitch count as one. `sure` is for when there is nothing to ask about. */
export function useTwice(then: () => void, sure: boolean = false): { armed: boolean; tap(): void } {
  const [armed, setArmed] = useState(false);
  const at = useRef(0);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARMED);
    return () => window.clearTimeout(timer);
  }, [armed]);
  return {
    armed,
    tap() {
      const time = performance.now();
      if (sure) return then();
      if (armed) {
        if (time - at.current >= TOO_SOON) then();
        return;
      }
      sound("tick");
      at.current = time;
      setArmed(true);
    },
  };
}
