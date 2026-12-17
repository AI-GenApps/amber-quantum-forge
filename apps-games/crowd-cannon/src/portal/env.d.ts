/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * Set by the portal builds in `vite.config.ts` (`--mode portal-<name>`): which web portal this build
   * is for. Unset in the default build, which is the Cloudflare site and the native apps.
   */
  readonly PORTAL?: "playgama" | "crazygames" | "itch" | "youtube";
}
