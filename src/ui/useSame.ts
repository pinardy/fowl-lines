import { useRef } from "react";

/** The last thing it was given that said the same as this does, so that what is memoised can tell that nothing has changed. */
export function useSame<T>(value: T): T {
  const ref = useRef(value);
  if (JSON.stringify(ref.current) !== JSON.stringify(value)) ref.current = value;
  return ref.current;
}
