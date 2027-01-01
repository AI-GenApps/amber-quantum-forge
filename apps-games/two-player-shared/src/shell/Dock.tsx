import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { type DockScroll, dockScroll } from "./dockScroll";
import { Icon, type IconName } from "./icons";
import { appText } from "./messages/app";
import type { TabName } from "./routes";
import { useServices } from "./services";
import { goTab } from "./tabs";

const TABS: readonly {
  name: TabName;
  label: "games" | "favourites" | "score" | "settings";
  icon: IconName;
  testId: string;
}[] = [
  { name: "home", label: "games", icon: "games", testId: "tab-games" },
  { name: "favourites", label: "favourites", icon: "heart", testId: "tab-favourites" },
  { name: "score", label: "score", icon: "trophy", testId: "tab-score" },
  { name: "settings", label: "settings", icon: "settings", testId: "open-settings" },
];

/**
 * The floating bottom bar of the tab screens. It slides away while the screen above scrolls down.
 * It listens on its parent, so it must be a sibling of the screen.
 */
export function Dock({ active }: { active: TabName }) {
  const services = useServices();
  const nav = useRef<HTMLElement>(null);
  const scroll = useRef<DockScroll>({ hidden: false, anchor: 0 });
  const [hidden, setHidden] = useState(false);

  const apply = useCallback((next: DockScroll): void => {
    scroll.current = next;
    setHidden(next.hidden);
  }, []);

  useEffect(() => {
    const bar = nav.current;
    const show = (): void => apply({ ...scroll.current, hidden: false });
    bar?.addEventListener("focusin", show);
    return () => bar?.removeEventListener("focusin", show);
  }, [apply]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new tab is a new screen element, shown and re-read.
  useEffect(() => {
    const root = nav.current?.parentElement;
    if (!root) return undefined;
    apply({ hidden: false, anchor: root.querySelector(".wg-screen")?.scrollTop ?? 0 });
    const onScroll = (event: Event): void => {
      const target = event.target as HTMLElement;
      // Only the screen itself: the rows and chips scroll sideways inside it.
      if (!target.classList?.contains("wg-screen")) return;
      apply(
        dockScroll(scroll.current, target.scrollTop, target.scrollHeight - target.clientHeight),
      );
    };
    // Scroll does not bubble, so catch it on the way down.
    root.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => root.removeEventListener("scroll", onScroll, { capture: true });
  }, [active, apply]);

  const open = (name: TabName): void => {
    if (name !== active) {
      goTab(services.router, name);
      return;
    }
    // Tapping the current tab returns to its top.
    const screen = nav.current?.parentElement?.querySelector(".wg-screen");
    if (screen) screen.scrollTop = 0;
  };

  const surprise = (): void => {
    const game = services.surprise(services.games);
    if (game) services.router.push("card", { slug: game.slug });
  };

  const item = ({ name, label, icon, testId }: (typeof TABS)[number]) => (
    <button
      key={name}
      type="button"
      class="dock__tab"
      data-testid={testId}
      aria-current={name === active ? "page" : undefined}
      onClick={() => open(name)}
    >
      {services.Motion && name === active && <span class="tab-marker" />}
      <Icon name={icon} />
      <span>{appText[label]}</span>
    </button>
  );

  return (
    <nav ref={nav} class="dock" aria-label={appText.main} data-testid="dock" data-hidden={hidden}>
      {TABS.slice(0, 2).map(item)}
      <button
        type="button"
        class="dock__surprise"
        data-testid="surprise"
        aria-label={appText.surprise}
        disabled={services.games.length === 0}
        onClick={surprise}
      >
        <Icon name="shuffle" />
      </button>
      {TABS.slice(2).map(item)}
    </nav>
  );
}
