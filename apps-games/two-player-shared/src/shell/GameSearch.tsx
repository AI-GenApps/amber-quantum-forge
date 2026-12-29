import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { GameEntry } from "../catalog";
import { Icon } from "./icons";
import { Results } from "./LoadSearch";
import { useServices } from "./services";
import "./search.css";

export function GameSearch({
  games,
  choose,
  disabled = false,
}: {
  games: readonly GameEntry[];
  choose?: ((slug: string) => void) | undefined;
  disabled?: boolean;
}) {
  const s = useServices();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const change = (value: string) => {
    setQuery(value);
    if (!choose) {
      s.lobby.query = value;
      s.updatePlace?.();
    }
  };
  function show(restore: boolean) {
    if (disabled || dialog.current?.open) return;
    if (!restore) s.beginSearch?.();
    change(restore ? (choose ? (input.current?.value ?? "") : s.lobby.query) : "");
    setOpen(true);
    dialog.current?.showModal();
    input.current?.focus({ preventScroll: true });
  }
  function hide() {
    dialog.current?.close();
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  function close() {
    if (!dialog.current?.open) return;
    hide();
    if (history.state?.search) history.back();
  }
  useLayoutEffect(() => {
    const el = dialog.current;
    if (disabled) return;
    s.search = (active) => {
      if (active) show(true);
      else if (el?.open) hide();
    };
    if (history.state?.search && !choose) show(true);
    else if (!choose && s.restoreSearchFocus) {
      delete s.restoreSearchFocus;
      trigger.current?.focus({ preventScroll: true });
    }
    return () => {
      delete s.search;
      if (el?.open) {
        el.close();
        if (history.state?.search) history.back();
      }
    };
  }, [s, disabled]);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const el = dialog.current;
    if (!open || !viewport || !el) return;
    const fit = () => {
      el.style.height = viewport.height + "px";
      el.style.top = viewport.offsetTop + "px";
    };
    fit();
    viewport.addEventListener("resize", fit);
    viewport.addEventListener("scroll", fit);
    return () => {
      viewport.removeEventListener("resize", fit);
      viewport.removeEventListener("scroll", fit);
    };
  }, [open]);
  function clear() {
    change("");
    input.current?.focus();
  }
  return (
    <>
      <button
        class="duo-button search-trigger"
        type="button"
        ref={trigger}
        disabled={disabled}
        aria-label="Search games"
        aria-haspopup="dialog"
        onClick={() => show(false)}
      >
        <Icon name="search" />
      </button>
      <dialog
        class="game-search"
        aria-label="Find a game"
        ref={dialog}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !event.isComposing) {
            event.preventDefault();
            close();
          }
          if (event.key !== "Tab") return;
          const items = event.currentTarget.querySelectorAll<HTMLElement>("button,input");
          const first = items[0],
            last = items[items.length - 1];
          if (event.target === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
      >
        <div class="search-bar">
          <button type="button" aria-label="Back" onClick={close}>
            <Icon name="back" />
          </button>
          <div class="search-field">
            <input
              ref={input}
              type="search"
              aria-label="Search games"
              data-testid="catalog-search"
              placeholder="Search games"
              autocomplete="off"
              spellcheck={false}
              enterkeyhint="search"
              maxLength={128}
              value={query}
              onInput={(e) => change(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.isComposing) e.currentTarget.blur();
              }}
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={clear}>
                <Icon name="close" />
              </button>
            )}
          </div>
        </div>
        {open && (
          <Results
            room={!!choose}
            games={games}
            query={query}
            clear={clear}
            select={(slug) => {
              if (disabled) return;
              if (choose) {
                close();
                choose(slug);
              } else {
                hide();
                s.restoreSearchFocus = true;
                s.router.push("card", { slug });
              }
            }}
          />
        )}
      </dialog>
    </>
  );
}
