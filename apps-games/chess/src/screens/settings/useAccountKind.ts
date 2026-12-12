import { useEffect } from "preact/hooks";
import { useApp } from "../../app/AppContext";
import { useSignalValue } from "../../app/hooks";
import type { SocialProvider } from "../../online/account";
import type { AccountKind } from "../../online/wire";

/** The stored account kind, logins and username. Hydrating reads local storage only; no request is made. */
export const useAccountKind = (): {
  kind: AccountKind | null;
  username: string | null;
  providers: readonly SocialProvider[];
} => {
  const { online } = useApp();
  useEffect(() => {
    void online.account.hydrate();
  }, [online]);
  const { kind, username, providers } = useSignalValue(online.account.state);
  return { kind, username, providers };
};
