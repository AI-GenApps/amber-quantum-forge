import type { Plugin } from "vite";

export declare const YOUTUBE_SDK_URL: string;

export declare function playablesViteConfig(mode: string): {
  readonly base: string;
  readonly envPrefix?: string;
  readonly plugins: Plugin[];
};
