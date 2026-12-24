import { useRef, type MutableRefObject } from "react";

/** Something as it was when the page was last drawn, for listeners and loops that are only set up once. */
export function useLatest<T>(value: T): MutableRefObject<T> {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
