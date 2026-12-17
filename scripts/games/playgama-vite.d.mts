import type { Plugin } from "vite";

export declare const PLAYGAMA_BRIDGE_URL: string;
export declare const PLAYGAMA_CONFIG_FILE: string;

export declare function playgamaViteConfig(
  mode: string,
  config?: Readonly<Record<string, unknown>>,
): {
  readonly base: string;
  readonly envPrefix?: string;
  readonly plugins: Plugin[];
};
