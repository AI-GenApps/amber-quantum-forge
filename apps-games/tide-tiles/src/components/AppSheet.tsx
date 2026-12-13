import { Sheet, type SheetProps } from "@web-games/kit";
import { useEffect, useRef } from "preact/hooks";
import { useApp } from "../app/AppContext";

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const trapTab = (event: KeyboardEvent, dialog: HTMLElement | null): void => {
  if (event.key !== "Tab" || dialog === null) return;
  const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items[items.length - 1];
  if (first === undefined || last === undefined) {
    event.preventDefault();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === dialog)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  } else if (active === null || !dialog.contains(active)) {
    event.preventDefault();
    first.focus();
  }
};

/** The kit sheet plus what a game needs: Android back closes it, Tab stays inside, focus returns afterwards. */
export function AppSheet(props: SheetProps) {
  const { router, feedback } = useApp();
  const latest = useRef(props.onClose);
  latest.current = props.onClose;
  const returnTo = useRef<Element | null>(null);
  const wasOpen = useRef(false);
  if (props.open && !wasOpen.current) returnTo.current = document.activeElement;
  wasOpen.current = props.open;

  useEffect(() => {
    if (!props.open) return undefined;
    feedback.emit("sheet");
    return () => {
      const target = returnTo.current;
      if (target instanceof HTMLElement || target instanceof SVGElement) target.focus();
    };
  }, [props.open, feedback]);

  useEffect(() => {
    if (!props.open) return undefined;
    return router.pushBackInterceptor(() => {
      latest.current();
      return true;
    });
  }, [props.open, router]);

  useEffect(() => {
    if (!props.open) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      const dialogs = document.querySelectorAll<HTMLElement>(".wg-sheet");
      trapTab(event, dialogs[dialogs.length - 1] ?? null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [props.open]);

  return <Sheet {...props} />;
}
