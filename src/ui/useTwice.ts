import { useCallback, useRef, useState } from "react";
import { sound } from "./noises";
import { useAfter } from "./useAfter";
import { useLatest } from "./useLatest";

/** What cannot be taken back wants two taps: how long the first one lasts, and how soon is too soon for the second, in milliseconds. */
const ARMED = 3000;
const TOO_SOON = 300;

/** Does something on the second tap. The first only asks, and two in a twitch count as one. `sure` is for when there is nothing to ask about. `tap` and `disarm` stay the same. */
export function useTwice(then: () => void, sure: boolean = false): { armed: boolean; tap(): void; disarm(): void } {
  const [armed, setArmed] = useState(false);
  const at = useRef(0);
  const now = useLatest({ then, sure, armed });
  const disarm = useCallback(() => setArmed(false), []);
  useAfter(armed, ARMED, disarm);
  const tap = useCallback(() => {
    const { then, sure, armed } = now.current;
    const time = performance.now();
    if (sure) return then();
    if (armed) {
      if (time - at.current >= TOO_SOON) then();
      return;
    }
    sound("tick");
    at.current = time;
    setArmed(true);
  }, [now]);
  return { armed, tap, disarm };
}
