import type { Plugin } from "vite";

export declare function playablesViteConfig(mode: string): {
  readonly base: string;
  readonly envPrefix?: string;
  readonly plugins: Plugin[];
};
