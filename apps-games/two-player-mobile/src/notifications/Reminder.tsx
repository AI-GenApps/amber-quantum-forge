import { registerPlugin } from "@capacitor/core";
import { LocalNotifications as notifications } from "@capacitor/local-notifications";
import { useRef, useState } from "preact/hooks";
import { fill } from "../../../two-player-shared/src/i18n";
import { date } from "../../../two-player-shared/src/i18n/format";
import { mobileText } from "../../../two-player-shared/src/messages/mobile";
import { id, tomorrow } from "./time";

const dateTime = (value: Date) => date(value, { dateStyle: "short", timeStyle: "medium" });
// english: a native plugin name.
const phone = registerPlugin<{ open(): Promise<void> }>("PhoneSettings");
export function Reminder({ slug }: { slug?: string }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [time, pick] = useState("18:00");
  const [message, say] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, lock] = useState(false);
  const [pending, mark] = useState(false);
  const at = tomorrow(time);
  const text = mobileText.reminder;
  async function update(action: "check" | "save" | "cancel") {
    lock(true);
    try {
      const current = (await notifications.getPending()).notifications.find((n) => n.id === id);
      mark(!!current);
      if (action === "check") {
        setDenied((await notifications.checkPermissions()).display === "denied");
        const due = current?.schedule?.at;
        say(
          due
            ? fill(text.current, { time: dateTime(new Date(due)) })
            : current
              ? text.scheduled
              : "",
        );
        return;
      }
      if (action === "cancel") {
        await notifications.cancel({ notifications: [{ id }] });
        mark(false);
        say(text.cancelled);
        return;
      }
      if (!at || tomorrow(time)?.getTime() !== at.getTime()) {
        say(text.dateChanged);
        return;
      }
      if ((await notifications.requestPermissions()).display !== "granted") {
        setDenied(true);
        say(text.off);
        return;
      }
      setDenied(false);
      await notifications.schedule({
        notifications: [
          {
            id,
            title: "Thumbfoolery", // english: the product name.
            body: text.body,
            schedule: { at },
            isExactNotification: false,
            extra: slug ? { slug } : {},
          },
        ],
      });
      mark(true);
      say(fill(text.set, { time: dateTime(at) }));
    } catch {
      say(text.failed);
    } finally {
      lock(false);
    }
  }
  return (
    <>
      <button
        type="button"
        class="duo-button"
        onClick={() => {
          modal.current?.showModal();
          void update("check");
        }}
      >
        {text.open}
      </button>
      <dialog class="remind" ref={modal} aria-label={text.label}>
        <h2>{text.title}</h2>
        <p>{text.choose}</p>
        <input
          aria-label={text.time}
          type="time"
          value={time}
          onInput={(e) => pick(e.currentTarget.value)}
        />
        <strong>{at ? dateTime(at) : text.another}</strong>
        <p role="status">{message}</p>
        {denied && (
          <button type="button" onClick={() => void phone.open().catch(() => say(text.enable))}>
            {text.settings}
          </button>
        )}
        <button type="button" disabled={busy || !at} onClick={() => void update("save")}>
          {pending ? text.replace : text.save}
        </button>
        {pending && (
          <button type="button" disabled={busy} onClick={() => void update("cancel")}>
            {text.cancel}
          </button>
        )}
        <button type="button" onClick={() => modal.current?.close()}>
          {text.done}
        </button>
      </dialog>
    </>
  );
}
