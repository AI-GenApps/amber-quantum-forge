import { useEffect, useState } from "preact/hooks";
import { toastText } from "./messages/toast";
import { dismissNotification, getNotifications, subscribeNotifications } from "./notifications";
import "../styles/notifications.css";

export function Notifications() {
  const [items, setItems] = useState(getNotifications);
  useEffect(() => subscribeNotifications(() => setItems(getNotifications())), []);
  if (!items.length) return null;
  return (
    <div class="duo-toasts" aria-live="polite" aria-relevant="additions text">
      {items.map((item) => (
        <div
          key={item.id}
          class="duo-toast"
          data-persistent={item.persistent}
          data-tone={item.tone ?? "info"}
          role={item.tone === "error" ? "alert" : "status"}
        >
          <span class="duo-toast__dot" aria-hidden="true" />
          <div class="duo-toast__body">
            <strong class="duo-toast__text">{item.text}</strong>
            {item.detail ? <span class="duo-toast__detail">{item.detail}</span> : null}
          </div>
          {item.actions?.length ? (
            <div class="duo-toast__actions">
              {item.actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  class={
                    action.primary
                      ? "duo-button duo-button--primary duo-toast__btn"
                      : "duo-button duo-toast__btn"
                  }
                  onClick={action.onClick}
                >
                  {action.label}
                </button>
              ))}
            </div>
          ) : null}
          {!item.persistent ? (
            <button
              type="button"
              class="duo-toast__close"
              aria-label={toastText.dismiss}
              onClick={() => dismissNotification(item.id)}
            >
              ×
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
