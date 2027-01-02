import { useLayoutEffect, useState } from "preact/hooks";

/**
 * False for a moment after `key` changes, so that the second tap of a double tap does not press
 * the button that took the first one's place.
 */
export function useSettled(key: string) {
  const [settled, settle] = useState("");
  useLayoutEffect(() => {
    settle("");
    const timer = setTimeout(() => settle(key), 700);
    return () => clearTimeout(timer);
  }, [key]);
  return settled === key;
}
