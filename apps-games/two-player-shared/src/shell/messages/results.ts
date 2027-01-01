import { messages } from "../../i18n";

export const resultsText = messages("shell/messages/results", {
  count: { one: "{count} game", other: "{count} games" },
  none: "No games match “{query}”",
  clear: "Clear search text",
  remove: "Remove {game}",
  recent: "Recent games",
  clearAll: "Clear all",
  suggested: "Suggested games",
});
