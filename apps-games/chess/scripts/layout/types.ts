/** The few Playwright calls the layout audit uses, typed locally so no dependency is needed. */
export interface Locator {
  first(): Locator;
  click(): Promise<void>;
  count(): Promise<number>;
}

export interface Page {
  goto(url: string): Promise<unknown>;
  getByRole(role: "button", options: { name: string; exact?: boolean }): Locator;
  getByText(text: string, options?: { exact?: boolean }): Locator;
  locator(selector: string): Locator;
  waitForTimeout(ms: number): Promise<void>;
  evaluate<T, A>(fn: (arg: A) => T, arg: A): Promise<T>;
  screenshot(options: { path: string }): Promise<unknown>;
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  close(): Promise<void>;
}

export interface Browser {
  newPage(options: {
    viewport: { width: number; height: number };
    deviceScaleFactor?: number;
  }): Promise<Page>;
  close(): Promise<void>;
}

export interface Playwright {
  chromium: { launch(options?: { executablePath?: string }): Promise<Browser> };
}

export interface Viewport {
  readonly width: number;
  readonly height: number;
}

export interface Finding {
  readonly viewport: string;
  readonly screen: string;
  readonly rule: string;
  readonly detail: string;
}
