import { useEffect, useRef, useState } from "preact/hooks";
import { useServices } from "../../shell/services";
import { holdText } from "./messages/holdCard";
import "./holdCard.css";

type Props = { label: string; line: string; note: string; small?: boolean };

/** A secret that is in the page only while it is held. Give it a new key for each phase. */
export function HoldCard({ label, line, note, small }: Props) {
  const { feel } = useServices();
  const [shown, show] = useState(false);
  const timer = useRef(0);
  const hide = () => {
    clearTimeout(timer.current);
    show(false);
  };
  useEffect(() => {
    const away = () => document.visibilityState === "hidden" && hide();
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", away);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", away);
    };
  }, []);
  /** Keyboards and screen readers cannot hold, so one press shows the card for five seconds. */
  function toggle() {
    if (shown) return hide();
    show(true);
    timer.current = window.setTimeout(hide, 5000);
  }
  return (
    <div class="hold-card" data-small={small} data-shown={shown}>
      <button
        type="button"
        aria-label={holdText.label}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          clearTimeout(timer.current);
          show(true);
          feel.emit("tap");
        }}
        onPointerUp={hide}
        onPointerCancel={hide}
        onLostPointerCapture={hide}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault();
          if (!e.repeat) toggle();
        }}
        onKeyUp={(e) => e.preventDefault()}
        onClick={(e) => e.detail === 0 && toggle()}
        onBlur={hide}
      />
      <span class="hold-label">{label}</span>
      {shown ? (
        <strong class="hold-line">{line}</strong>
      ) : (
        <span class="hold-prompt" aria-hidden="true">
          {holdText.hold}
        </span>
      )}
      <span class="hold-note">{note}</span>
    </div>
  );
}
