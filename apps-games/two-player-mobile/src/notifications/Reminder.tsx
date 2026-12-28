import { registerPlugin } from "@capacitor/core";
import { LocalNotifications as notifications } from "@capacitor/local-notifications";
import { useRef, useState } from "preact/hooks";
import { id, tomorrow } from "./time";

const phone = registerPlugin<{ open(): Promise<void> }>("PhoneSettings");
export function Reminder({ slug }: { slug?: string }) {
  const modal = useRef<HTMLDialogElement>(null);
  const [time, pick] = useState("18:00");
  const [message, say] = useState("");
  const [denied, setDenied] = useState(false);
  const [busy, lock] = useState(false);
  const [pending, mark] = useState(false);
  const at = tomorrow(time);
  async function update(action: "check" | "save" | "cancel") {
    lock(true);
    try {
      const current = (await notifications.getPending()).notifications.find((n) => n.id === id);
      mark(!!current);
      if (action === "check") {
        setDenied((await notifications.checkPermissions()).display === "denied");
        const date = current?.schedule?.at;
        say(
          date
            ? "Current reminder · " + new Date(date).toLocaleString()
            : current
              ? "A reminder is scheduled."
              : "",
        );
        return;
      }
      if (action === "cancel") {
        await notifications.cancel({ notifications: [{ id }] });
        mark(false);
        say("Reminder cancelled.");
        return;
      }
      if (!at || tomorrow(time)?.getTime() !== at.getTime()) {
        say("The date changed. Check the time and try again.");
        return;
      }
      if ((await notifications.requestPermissions()).display !== "granted") {
        setDenied(true);
        say("Notifications are off. You can enable them in your phone’s notification settings.");
        return;
      }
      setDenied(false);
      await notifications.schedule({
        notifications: [
          {
            id,
            title: "Thumbfoolery",
            body: "Time for another game?",
            schedule: { at },
            isExactNotification: false,
            extra: slug ? { slug } : {},
          },
        ],
      });
      mark(true);
      say("Reminder set for " + at.toLocaleString());
    } catch {
      say("Couldn’t update reminders. Check notification settings on your phone.");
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
        Remind me tomorrow
      </button>
      <dialog class="remind" ref={modal} aria-label="Game reminder">
        <h2>One more game?</h2>
        <p>Choose one reminder for tomorrow. Your phone may deliver it later.</p>
        <input
          aria-label="Reminder time"
          type="time"
          value={time}
          onInput={(e) => pick(e.currentTarget.value)}
        />
        <strong>{at?.toLocaleString() ?? "Choose another time."}</strong>
        <p role="status">{message}</p>
        {denied && (
          <button
            type="button"
            onClick={() =>
              void phone
                .open()
                .catch(() => say("Open Settings and choose Thumbfoolery to enable notifications."))
            }
          >
            Open phone settings
          </button>
        )}
        <button type="button" disabled={busy || !at} onClick={() => void update("save")}>
          {pending ? "Replace reminder" : "Set reminder"}
        </button>
        {pending && (
          <button type="button" disabled={busy} onClick={() => void update("cancel")}>
            Cancel reminder
          </button>
        )}
        <button type="button" onClick={() => modal.current?.close()}>
          Done
        </button>
      </dialog>
    </>
  );
}
