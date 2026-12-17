import type { ConsoleMessage, Page, Request } from "@playwright/test";

export interface ConsoleWatch {
  /** console.error messages and uncaught page errors. */
  readonly errors: readonly string[];
  /** Requests that left the app's own origin: the pack is offline-only, so there must be none. */
  readonly external: readonly string[];
  /** Throws one error that lists everything collected, or returns when the page was clean. */
  assertClean(): void;
  /** Stops listening. */
  stop(): void;
}

export interface ConsoleWatchOptions {
  /** Messages that match any of these are not counted (known third-party noise). */
  ignore?: readonly RegExp[];
}

const LOCAL = /^(about:|data:|blob:)/;

/** Starts collecting console errors, uncaught exceptions and any request to another origin. */
export const watchConsole = (page: Page, options: ConsoleWatchOptions = {}): ConsoleWatch => {
  const errors: string[] = [];
  const external: string[] = [];
  const ignored = (text: string): boolean => (options.ignore ?? []).some((re) => re.test(text));
  const onConsole = (message: ConsoleMessage): void => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (!ignored(text)) errors.push(`console.error: ${text}`);
  };
  const onPageError = (error: Error): void => {
    if (!ignored(error.message)) errors.push(`pageerror: ${error.message}`);
  };
  const onRequest = (request: Request): void => {
    const url = request.url();
    if (LOCAL.test(url)) return;
    const own = new URL(page.url() === "about:blank" ? url : page.url()).origin;
    if (new URL(url).origin !== own) external.push(url);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("request", onRequest);
  return {
    errors,
    external,
    assertClean() {
      if (errors.length === 0 && external.length === 0) return;
      const lines = [...errors, ...external.map((url) => `external request: ${url}`)];
      throw new Error(`the page was not clean (${lines.length}):\n${lines.join("\n")}`);
    },
    stop() {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("request", onRequest);
    },
  };
};
