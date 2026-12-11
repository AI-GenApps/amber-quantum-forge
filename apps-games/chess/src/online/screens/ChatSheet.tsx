import { t } from "../../strings";
import { AppSheet } from "../../ui/AppSheet";
import { CHAT_PHRASES, type ChatPhrase } from "../wire";

export interface ChatSheetProps {
  readonly open: boolean;
  readonly onSend: (phrase: ChatPhrase) => void;
  readonly onClose: () => void;
}

/** Chat is a fixed set of phrases: nothing a player types ever reaches the opponent. */
export function ChatSheet({ open, onSend, onClose }: ChatSheetProps) {
  return (
    <AppSheet open={open} onClose={onClose} title={t("og.chatTitle")}>
      <div class="ch-chat-grid">
        {CHAT_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            class="ch-side ch-chat-phrase"
            data-phrase={phrase}
            onClick={() => {
              onSend(phrase);
              onClose();
            }}
          >
            {t(`phrase.${phrase}`)}
          </button>
        ))}
      </div>
    </AppSheet>
  );
}
