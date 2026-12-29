import { useLayoutEffect, useState } from "preact/hooks";
export function useWaiting(id?: string) {
  const [offer, set] = useState(false);
  useLayoutEffect(() => {
    set(false);
    if (!id) return;
    const timer = setTimeout(() => set(true), 30000);
    return () => clearTimeout(timer);
  }, [id]);
  return { offer: !!id && offer, dismiss: () => set(false) };
}
