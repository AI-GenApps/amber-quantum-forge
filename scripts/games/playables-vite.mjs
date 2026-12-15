export const YOUTUBE_SDK_URL = "https://www.youtube.com/game_api/v1";

export function playablesViteConfig(mode) {
  const youtube = mode === "youtube";
  return {
    base: youtube ? "./" : "/",
    ...(youtube ? { envPrefix: "YOUTUBE_UNUSED_" } : {}),
    plugins: youtube
      ? [
          {
            name: "youtube-playables-sdk",
            transformIndexHtml(html) {
              return html.replace(
                "<head>",
                `<head>\n    <script src="${YOUTUBE_SDK_URL}"></script>`,
              );
            },
          },
        ]
      : [],
  };
}
