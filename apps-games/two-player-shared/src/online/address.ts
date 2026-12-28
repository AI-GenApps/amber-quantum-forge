import { useLayoutEffect } from "preact/hooks";
import { roomPath } from "../shell/browser";
import { useServices } from "../shell/services";
export function useAddress(active: boolean, slug?: string | null) {
  const s = useServices();
  useLayoutEffect(() => {
    if (!active) return;
    if (slug) s.played?.(slug);
    const path = slug ? "/play/" + slug : "/lobby";
    if (location.pathname !== "/multiplayer/standings" || slug) roomPath(path);
    s.activePath = () => "/multiplayer" + path;
    return () => {
      delete s.activePath;
    };
  }, [active, slug, s]);
}
