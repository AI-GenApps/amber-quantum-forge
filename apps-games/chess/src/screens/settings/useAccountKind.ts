import { useEffect } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import type { AccountKind } from "../../online/wire";

/** The stored account kind. Hydrating reads local storage only; no request is made. */
export const useAccountKind = (): AccountKind | null => {
  const { online } = useApp();
  useEffect(() => {
    void online.account.hydrate();
  }, [online]);
  return useSignalValue(online.account.state).kind;
};
