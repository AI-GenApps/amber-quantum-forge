/**
 * The four web portals Glimmerhorn is packaged for: where each one's SDK script lives and the upload
 * limits each one documents (see `.agents/games/crowd-cannon/release-portals.md` for the sources).
 */
export type PortalId = "playgama" | "crazygames" | "itch" | "youtube";

const KIB = 1024;
const MIB = 1024 * KIB;

export interface PortalSpec {
  readonly id: PortalId;
  readonly name: string;
  /** The SDK script the portal needs in `<head>`, ahead of the game's own code. Null: no SDK. */
  readonly sdkUrl: string | null;
  /** A file the portal wants next to `index.html`. */
  readonly extraFile: string | null;
  readonly limits: {
    readonly maxFiles: number | null;
    readonly maxTotalBytes: number;
    readonly maxFileBytes: number | null;
    /** Longer than this is a warning, not an error (YouTube: files "should" be under 512 KiB). */
    readonly warnFileBytes: number | null;
    readonly maxPathChars: number | null;
    /** File and folder names may only use letters, digits, `_`, `-` and `.`. */
    readonly plainNames: boolean;
  };
}

export const PORTALS: Readonly<Record<PortalId, PortalSpec>> = {
  playgama: {
    id: "playgama",
    name: "Playgama",
    sdkUrl: "https://bridge.playgama.com/v2/stable/playgama-bridge.js",
    extraFile: "playgama-bridge-config.json",
    limits: {
      maxFiles: null,
      maxTotalBytes: 300 * MIB,
      maxFileBytes: null,
      warnFileBytes: null,
      maxPathChars: null,
      plainNames: true,
    },
  },
  crazygames: {
    id: "crazygames",
    name: "CrazyGames",
    sdkUrl: "https://sdk.crazygames.com/crazygames-sdk-v3.js",
    extraFile: null,
    limits: {
      maxFiles: 1500,
      maxTotalBytes: 250 * MIB,
      maxFileBytes: null,
      warnFileBytes: null,
      maxPathChars: null,
      plainNames: false,
    },
  },
  itch: {
    id: "itch",
    name: "itch.io",
    sdkUrl: null,
    extraFile: null,
    limits: {
      maxFiles: 1000,
      maxTotalBytes: 500 * MIB,
      maxFileBytes: 200 * MIB,
      warnFileBytes: null,
      maxPathChars: 240,
      plainNames: false,
    },
  },
  youtube: {
    id: "youtube",
    name: "YouTube Playables",
    sdkUrl: "https://www.youtube.com/game_api/v1",
    extraFile: null,
    limits: {
      maxFiles: 8000,
      maxTotalBytes: 250 * MIB - 1,
      maxFileBytes: 30 * MIB - 1,
      warnFileBytes: 512 * KIB,
      maxPathChars: null,
      plainNames: true,
    },
  },
};

export const PORTAL_IDS = Object.keys(PORTALS) as readonly PortalId[];

export const isPortalId = (value: string | undefined): value is PortalId =>
  value !== undefined && Object.hasOwn(PORTALS, value);

/**
 * The portal a Vite mode names. `portal-<id>` is the Glimmerhorn convention; the bare ids are the
 * modes the shared Playgama and YouTube packagers use (`playgama`, `youtube`), so those tools can drive
 * this build once they cover Glimmerhorn.
 */
export const portalFromMode = (mode: string): PortalId | null => {
  const id = mode.startsWith("portal-") ? mode.slice("portal-".length) : mode;
  return isPortalId(id) ? id : null;
};

/** Hosts a portal build must never reach for or contain: analytics, our backend and Firebase. */
export const FORBIDDEN_HOSTS: readonly string[] = [
  "googletagmanager.com",
  "google-analytics.com",
  "firebaseio.com",
  "firebaseapp.com",
  "identitytoolkit.googleapis.com",
  "securetoken.googleapis.com",
];
