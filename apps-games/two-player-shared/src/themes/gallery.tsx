import { Arena } from "./Arena";
import { installSprites } from "./sprites";

const sprites = import.meta.glob<string>("../games/*/artwork/*/p[12].svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});

import type { AppServices } from "../shell/services";
import type { manifest } from "./manifest";
import type { ThemeId } from "./registry";

const covers = import.meta.glob<string>("../games/*/artwork/*/cover.svg", {
  query: "?url&no-inline",
  import: "default",
  eager: true,
});
const games = Object.values(
  import.meta.glob<ReturnType<typeof manifest>>("../games/*/theme-manifest.ts", {
    eager: true,
    import: "art",
  }),
);
export function cover(id: ThemeId, slug: string) {
  const game = games.find((item) => item.game.replace(/^\d+-/, "") === slug);
  return game ? covers[game.entries[id].cover] : undefined;
}
export function attach(services: AppServices) {
  installSprites(
    (game, seat) =>
      sprites[
        "../games/" + game + "/artwork/" + services.settings.get().theme + "/" + seat + ".svg"
      ],
  );
  services.prepareArt = async (slug) => {
    const game = games.find((item) => item.game.replace(/^\d+-/, "") === slug);
    if (!game) return;
    await Promise.all(
      game.entries[services.settings.get().theme].art.map((path) => {
        const img = new Image();
        const src = sprites[path];
        if (!src) throw Error("Missing artwork");
        img.src = src;
        return img.decode();
      }),
    );
  };
  services.cover = (slug) => cover(services.settings.get().theme, slug);
  services.Arena = Arena;
  const arenas = new Set(
    games
      .filter((g) => g.entries.pop.slots.includes("field") && g.entries.pop.slots.includes("score"))
      .map((g) => g.game.replace(/^\d+-/, "")),
  );
  services.arenaCover = (slug) => (arenas.has(slug) ? services.cover?.(slug) : undefined);
  services.Showcase = function Showcase() {
    return (
      <section class="showcase" aria-label="Featured games">
        {services.games
          .filter((game) => services.cover?.(game.slug))
          .sort(
            (a, b) =>
              Number(b.id === 33) - Number(a.id === 33) ||
              Number(b.id === 73) - Number(a.id === 73),
          )
          .map((game) => (
            <button
              key={game.slug}
              type="button"
              onClick={() => services.router.push("card", { slug: game.slug })}
            >
              <img
                loading="lazy"
                width="128"
                height="128"
                src={services.cover?.(game.slug)}
                alt=""
              />
              <span>{game.name}</span>
            </button>
          ))}
      </section>
    );
  };
}
