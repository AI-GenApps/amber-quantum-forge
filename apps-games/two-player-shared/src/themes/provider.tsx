import { providerText } from "./messages/provider";
import "./arcade.css";
import "./table.css";
import { attach, cover, loadTheme } from "./gallery";
import "./games.css";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/chakra-petch/latin-700.css";
import "@fontsource/young-serif/latin-400.css";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/bungee/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "./shell.css";
import { applyTheme, type Lifecycle } from "@web-games/kit";
import { useEffect, useRef, useState } from "preact/hooks";
import type { AppServices } from "../shell/services";
import { type ThemeId, themes } from "./registry";
import { palettes } from "./tokens";

/** Themes with a light page, which need dark status bar text on a phone. */
const pale = new Set<ThemeId>(["pop", "puff"]);

export async function install(services: AppServices, lifecycle: Lifecycle) {
  attach(services);
  const root = document.documentElement;
  let undo: (() => void) | undefined;
  const prepare = async (id: ThemeId) => {
    await Promise.all([
      loadTheme(id),
      ...["tic-tac-toe", "air-hockey"].map((slug) => {
        const img = new Image();
        img.src = cover(id, slug) ?? "";
        return img.decode();
      }),
      document.fonts.load('700 24px "' + palettes[id].font + '"'),
      document.fonts.load('16px "DM Sans"'),
    ]);
  };
  const activate = (id: ThemeId) => {
    const p = palettes[id];
    undo?.();
    undo = applyTheme(p.tokens);
    root.dataset.duoTheme = id;
    for (const [key, value] of Object.entries(p.style)) root.style.setProperty(key, value);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", p.background);
    void lifecycle.setupDisplay({
      lockPortrait: true,
      statusBarColor: p.background,
      statusBarStyle: pale.has(id) ? "dark-text" : "light-text",
    });
  };
  const initial = services.settings.get().theme;
  let failed = false;
  try {
    await prepare(initial);
  } catch {
    failed = true;
  }
  activate(initial);
  services.Appearance = function Appearance() {
    const [draft, set] = useState(services.settings.get().theme);
    const [error, warn] = useState(failed);
    const [busy, lock] = useState(false);
    const version = useRef(0);
    useEffect(
      () => () => {
        version.current++;
      },
      [],
    );
    const preview = palettes[draft];
    const apply = async () => {
      const token = ++version.current;
      lock(true);
      const old = services.settings.get().theme;
      try {
        await prepare(draft);
        if (token !== version.current) return;
        await services.settings.update((current) => ({ ...current, theme: draft }));
        activate(draft);
        failed = false;
        warn(false);
      } catch {
        warn(true);
        if (services.settings.get().theme !== old)
          await services.settings
            .update((current) => ({ ...current, theme: old }))
            .catch(() => warn(true));
      } finally {
        lock(false);
      }
    };
    return (
      <section class="appearance" aria-label={providerText.appearance}>
        <div class="samples">
          {themes.map((id) => (
            <button
              type="button"
              key={id}
              disabled={busy}
              aria-pressed={draft === id}
              onClick={() => set(id)}
              style={{ background: palettes[id].background, color: palettes[id].text }}
            >
              <span style={{ color: palettes[id].players[0] }}>✕</span>
              <span style={{ color: palettes[id].players[1] }}>●</span>
              <br />
              {providerText.looks[id]}
            </button>
          ))}
        </div>
        <div
          class="sample"
          style={{
            ...preview.style,
            background: preview.surface,
            color: preview.text,
            fontFamily: preview.font,
          }}
        >
          <div>
            {["tic-tac-toe", "air-hockey"].map((slug) => (
              <img key={slug} alt="" src={cover(draft, slug)} width="82" height="82" />
            ))}
          </div>
          <strong>{providerText.looks[draft]}</strong>
          <span>{providerText.versus}</span>
        </div>
        {error && <p role="alert">{providerText.failed}</p>}
        <div class="choices">
          <button
            type="button"
            class="duo-button"
            disabled={busy}
            onClick={() => {
              set(services.settings.get().theme);
              warn(false);
            }}
          >
            {providerText.cancel}
          </button>
          <button
            type="button"
            class="duo-button duo-button--primary"
            disabled={busy}
            onClick={apply}
          >
            {error ? providerText.retry : providerText.apply}
          </button>
        </div>
      </section>
    );
  };
}
