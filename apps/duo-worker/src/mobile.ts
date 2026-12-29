import { appId, legacy, production } from "../../../apps-games/two-player-mobile/release.json";

export const applePath = "/.well-known/apple-app-site-association";
export const androidPath = "/.well-known/assetlinks.json";

export function associations(team?: string | null, fingerprint?: string | null) {
  return {
    [applePath]:
      team && /^[A-Z0-9]{10}$/.test(team)
        ? {
            applinks: { apps: [], details: [{ appID: team + "." + appId, paths: ["/join"] }] },
          }
        : null,
    [androidPath]:
      fingerprint && /^(?:[\da-f]{2}:){31}[\da-f]{2}$/i.test(fingerprint)
        ? [
            {
              relation: ["delegate_permission/common.handle_all_urls"],
              target: {
                namespace: "android_app",
                package_name: appId,
                sha256_cert_fingerprints: [fingerprint],
              },
            },
          ]
        : null,
  };
}

export function association(url: URL, team?: string, fingerprint?: string) {
  if (url.origin !== production && url.origin !== legacy)
    return new Response(null, { status: 404 });
  if (url.pathname !== applePath && url.pathname !== androidPath)
    return new Response(null, { status: 404 });
  const data = associations(team, fingerprint)[url.pathname];
  return data ? Response.json(data) : new Response(null, { status: 404 });
}
