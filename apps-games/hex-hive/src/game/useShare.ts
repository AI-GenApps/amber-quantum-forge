import { useApp } from "../app/AppContext";
import { useToastApi } from "../components/toast";
import { t } from "../strings";

/** Shares text through the kit (OS sheet, then the clipboard) and says what happened. */
export const useShare = (): ((text: string) => Promise<void>) => {
  const { share, announcer } = useApp();
  const toast = useToastApi();
  return async (text) => {
    const result = await share({ title: "Hex Hive", text });
    if (result.cancelled) return;
    const message = result.ok
      ? result.path === "clipboard"
        ? t("common.copied")
        : null
      : t("common.shareFailed");
    if (message) {
      announcer.say(message);
      toast(message);
    }
  };
};
