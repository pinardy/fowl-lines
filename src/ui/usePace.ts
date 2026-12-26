import { useCallback, useEffect, useState } from "react";
import { holdMusic, setEnergy, startMusic } from "../audio/music";
import type { TuneName } from "../audio/tunes";
import { sound } from "./noises";
import { TOP_SPEED } from "./useLoop";

/** The music for a yard: its tune, with the whole band while there is a round out, and none of it while it is stopped. */
export function useMusic(tune: TuneName, busy: boolean = false, hushed: boolean = false) {
  useEffect(() => startMusic(tune), [tune]);
  useEffect(() => setEnergy(busy ? 1 : 0), [busy]);
  useEffect(() => {
    holdMusic(hushed);
    return () => holdMusic(false);
  }, [hushed]);
}

/** How many times faster than usual it goes, and what the button for that does, which stays the same. */
export function useSpeed(from: number = 1): [speed: number, faster: () => void] {
  const [speed, setSpeed] = useState(from);
  const faster = useCallback(() => {
    sound("tick");
    setSpeed((s) => (s >= TOP_SPEED ? 1 : s + 1));
  }, []);
  return [speed, faster];
}
