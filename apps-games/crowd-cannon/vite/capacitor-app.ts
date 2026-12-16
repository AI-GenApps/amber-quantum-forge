/**
 * Stands in for `@capacitor/app` in portal builds. A portal build never runs inside the native shell, so
 * the kit never calls it, but the real package ships a web plugin chunk that reads `navigator.language`
 * (YouTube Playables refuses locale sniffing). Same two calls the kit's lifecycle makes, doing nothing.
 */
export const App = {
  addListener: async () => ({ remove: async () => undefined }),
  exitApp: async () => undefined,
};
