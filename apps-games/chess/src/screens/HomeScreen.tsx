import { createGame, pieceAt, START_FEN, toSquare } from "@web-games/chess-core";
import { Button, Card, Screen } from "@web-games/kit";
import { useApp } from "../app/AppContext";
import { useSave, useSettingsView } from "../app/hooks";
import { ArtImage } from "../art/ArtImage";
import { Emblem } from "../art/fallbacks";
import { isLightSquare, squareOrigin } from "../board/layout";
import { PieceGlyph } from "../board/pieces/PieceGlyph";
import { type BoardStyle, resolveBoardStyle } from "../board/themes";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { Icon, type IconName } from "../components/icons";
import { selectDaily } from "../state/selectors";
import { t } from "../strings";
import { effectiveAppTheme } from "../theme/appThemes";
import { StudioHome } from "./StudioHome";

const FOOTER: ReadonlyArray<{
  readonly route: "stats" | "history" | "settings" | "about";
  readonly icon: IconName;
  readonly label: "home.stats" | "home.history" | "home.settings" | "home.about";
}> = [
  { route: "stats", icon: "stats", label: "home.stats" },
  { route: "history", icon: "history", label: "home.history" },
  { route: "settings", icon: "settings", label: "home.settings" },
  { route: "about", icon: "info", label: "home.about" },
];

const HOME_POSITION = createGame(START_FEN).position();
const HOME_SQUARES = Array.from({ length: 64 }, (_, index) =>
  toSquare(index % 8, 7 - Math.floor(index / 8)),
);

function HomeBoard({ style }: { readonly style: BoardStyle }) {
  return (
    <svg
      class="ch-home-mini-board"
      data-home-board="true"
      viewBox="0 0 840 840"
      aria-hidden="true"
      focusable="false"
    >
      <rect width={840} height={840} fill={style.palette.frame} />
      {HOME_SQUARES.map((square) => {
        const origin = squareOrigin(square, false);
        const x = origin.x + 20;
        const y = origin.y + 20;
        const piece = pieceAt(HOME_POSITION.board, square);
        return (
          <g key={square}>
            <rect
              x={x}
              y={y}
              width={100}
              height={100}
              fill={isLightSquare(square) ? style.palette.light : style.palette.dark}
            />
            {piece === 0 ? null : (
              <PieceGlyph
                piece={piece}
                paint={style.pieces}
                x={x}
                y={y}
                thick={style.highContrast}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function ClassicHome() {
  const { router, services } = useApp();
  const save = useSave();
  const settings = useSettingsView();
  const daily = selectDaily(save, services.today());
  const theme = effectiveAppTheme(settings.appTheme, settings.highContrast);
  const paintedArt = theme.backdrop === null;
  const boardStyle = resolveBoardStyle(
    settings.boardTheme,
    settings.pieceSet,
    settings.highContrast,
  );
  return (
    <Screen name="home" class="ch-screen ch-home">
      <div class="ch-home-hero">
        <div
          class="ch-home-art"
          data-home-theme={theme.id}
          data-art-kind={paintedArt ? "painted" : "board"}
        >
          {paintedArt ? (
            <ArtImage slot="key-art" class="ch-home-art-image" />
          ) : (
            <HomeBoard style={boardStyle} />
          )}
        </div>
        <div class="ch-home-heading">
          <span class="ch-home-emblem-wrap" aria-hidden="true">
            <Emblem class="ch-home-emblem" />
          </span>
          <span class="ch-home-title-copy">
            <span class="ch-home-edition">{theme.name}</span>
            <h1 class="ch-brand">{GAME_TITLE}</h1>
          </span>
        </div>
        <p class="ch-tagline">{GAME_TAGLINE}</p>
      </div>
      <div class="ch-home-main">
        {save.game !== null ? (
          <Button
            variant="primary"
            size="large"
            fullWidth
            onClick={() =>
              router.push("game", {
                mode: save.game?.mode ?? "ai",
                opponent: save.game?.opponent ?? null,
                side: "white",
                resume: true,
              })
            }
            class="ch-home-continue"
          >
            {t("home.continue")}
          </Button>
        ) : null}
        <Button
          variant={save.game === null ? "primary" : "secondary"}
          size="large"
          fullWidth
          onClick={() => router.push("setup", { mode: "ai" })}
          class="ch-home-play"
        >
          {t("home.play")}
        </Button>
        <Button
          variant="secondary"
          size="large"
          fullWidth
          onClick={() => router.push("online")}
          class="ch-home-online"
        >
          <Icon name="globe" size={20} />
          <span>{t("home.online")}</span>
          <Icon name="chevron" size={18} />
        </Button>
        <div class="ch-home-pair">
          <Button
            variant="secondary"
            size="large"
            fullWidth
            onClick={() => router.push("setup", { mode: "pass" })}
            class="ch-home-mode"
          >
            <Icon name="people" size={20} /> {t("home.pass")}
          </Button>
          <Button
            variant="secondary"
            size="large"
            fullWidth
            onClick={() => router.push("chapters")}
            class="ch-home-mode"
          >
            <Icon name="puzzle" size={20} /> {t("home.puzzles")}
          </Button>
        </div>
        <button
          type="button"
          class="ch-daily-btn"
          data-daily-card="true"
          onClick={() => router.push("daily")}
          aria-label={t(daily.solved ? "home.dailySolvedLabel" : "home.dailyLabel", {
            count: daily.streak,
          })}
        >
          <Card tone="raised">
            <span class="ch-daily-inner">
              <span class="ch-daily-medallion" aria-hidden="true">
                <Icon name={daily.solved ? "check" : "flame"} size={22} />
              </span>
              <span class="ch-daily-copy">
                <span class="ch-daily-head">
                  <span class="ch-daily-title">{t("home.daily")}</span>
                  <Icon name="chevron" size={18} />
                </span>
                <span class="ch-streak-line" data-streak={daily.streak}>
                  {daily.streak > 0
                    ? t("home.streak", { count: daily.streak })
                    : t("home.streakNone")}
                </span>
                <span class="ch-muted">
                  {daily.solved ? t("home.dailySolved") : t("home.dailyOpen")}
                </span>
              </span>
            </span>
          </Card>
        </button>
      </div>
      <nav class="ch-home-foot" aria-label={t("home.more")}>
        {FOOTER.map((entry) => (
          <button
            key={entry.route}
            type="button"
            class="ch-foot-btn"
            data-route={entry.route}
            onClick={() => router.push(entry.route)}
          >
            <Icon name={entry.icon} />
            <span>{t(entry.label)}</span>
          </button>
        ))}
        <button
          type="button"
          class="ch-foot-btn"
          data-route="howto"
          onClick={() => router.push("howto", { page: "board" })}
        >
          <Icon name="book" />
          <span>{t("home.howto")}</span>
        </button>
      </nav>
    </Screen>
  );
}

export function HomeScreen() {
  const settings = useSettingsView();
  return settings.appDesign === "studio" ? <StudioHome /> : <ClassicHome />;
}
