export const PLAYGAMA_BRIDGE_URL = "https://bridge.playgama.com/v2/stable/playgama-bridge.js";
export const PLAYGAMA_CONFIG_FILE = "playgama-bridge-config.json";

export function playgamaViteConfig(mode, config = {}) {
  const playgama = mode === "playgama";
  const serializedConfig = `${JSON.stringify(config, null, 2)}\n`;
  return {
    base: playgama ? "./" : "/",
    ...(playgama ? { envPrefix: "PLAYGAMA_UNUSED_" } : {}),
    plugins: playgama
      ? [
          {
            name: "playgama-bridge",
            transformIndexHtml(html) {
              return html.replace(
                "<head>",
                `<head>\n    <script src="${PLAYGAMA_BRIDGE_URL}"></script>`,
              );
            },
            generateBundle() {
              this.emitFile({
                type: "asset",
                fileName: PLAYGAMA_CONFIG_FILE,
                source: serializedConfig,
              });
            },
          },
        ]
      : [],
  };
}
