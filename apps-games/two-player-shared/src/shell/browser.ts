import type { ScreenEntry } from "@web-games/kit";
import { ARCHETYPES, findGame } from "../catalog";
import { newMatchSeed } from "../loop/rng";
import type { Routes } from "./routes";
import type { AppServices, LobbyPlace } from "./services";

type Entry = ScreenEntry<Routes>;
const root = "/multiplayer";
export function pathFor(screen: Entry, place: LobbyPlace, search = !!place.query) {
  switch (screen.name) {
    case "home":
      return search
        ? "/search"
        : place.filter !== "all"
          ? "/category/" + place.filter.toLowerCase()
          : "/";
    case "card":
      return "/games/" + screen.params.slug + (screen.params.how ? "/how-to" : "");
    case "play":
      return (
        "/games/" +
        screen.params.slug +
        "/play/" +
        (screen.params.mode === "friend" ? "local" : "bot")
      );
    case "preference":
      return "/settings/" + screen.params.page;
    case "score":
      return "/scores";
    case "online":
    case "party":
      return (
        root +
        ("invite" in screen.params ? "/join" : "resume" in screen.params ? "/lobby" : "/create")
      );
    case "multiplayer":
      return root + (screen.params?.join ? "/join" : "");
    default:
      return "/" + screen.name;
  }
}
export function roomPath(path: string) {
  if (typeof history === "undefined" || !history.state?.duo || location.pathname === root + path)
    return;
  history.replaceState(history.state, "", root + path);
}
function stored() {
  try {
    return JSON.parse(sessionStorage.getItem("duo.catalog") ?? "null");
  } catch {
    return null;
  }
}
export function savePlace(place: LobbyPlace) {
  try {
    sessionStorage.setItem("duo.catalog", JSON.stringify(place));
  } catch {
    return;
  }
}
export function startBrowser(s: AppServices) {
  if (
    !/^https?:$/.test(location.protocol) ||
    (location.hostname === "localhost" &&
      (
        window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }
      ).Capacitor?.isNativePlatform?.())
  )
    return;
  const router = s.router;
  let moving = false;
  let index = Number.isSafeInteger(history.state?.index) ? history.state.index : 0;
  const url = () => pathFor(router.current, s.lobby, false);
  const state = () => ({ duo: 1, index });
  function route() {
    const path = location.pathname.replace(/\/+$/, "") || "/";
    const parts = path.split("/");
    const saved = stored();
    const category = ARCHETYPES.find(
      (a) => a.id.toLowerCase() === parts[2] && parts.length === 3 && parts[1] === "category",
    );
    const search = path === "/search" || path.startsWith("/games/");
    Object.assign(s.lobby, {
      filter:
        category?.id ??
        (search ? ARCHETYPES.find((a) => a.id === saved?.filter)?.id : undefined) ??
        "all",
      query: search && typeof saved?.query === "string" ? saved.query.slice(0, 128) : "",
      scrollTop: Number.isFinite(saved?.scrollTop) ? saved.scrollTop : 0,
    });
    router.reset("home");
    const page = parts[2];
    if (parts[1] === "settings" && parts.length === 3) {
      router.push("settings");
      if (
        page === "language" ||
        page === "performance" ||
        page === "help" ||
        (page === "appearance" && s.Appearance) ||
        (page === "profile" && s.ProfileSettings)
      )
        router.push("preference", { page });
    }
    if (path === "/settings" || path === "/favourites")
      router.push(path === "/settings" ? "settings" : "favourites");
    if (path === "/scores" || path === "/score") router.push("score");
    if (import.meta.env.VITE_DUO_GAMES && parts[1] === "multiplayer") {
      if (path === root + "/create" && import.meta.env.VITE_DUO_PARTY === "true")
        router.push("party", {});
      else
        router.push("multiplayer", {
          join: path === root + "/join",
          expired: path !== root && path !== root + "/join",
        });
    }
    const game = parts[1] === "games" && findGame(s.games, parts[2] ?? "");
    if (!game) return;
    const slug = game.slug;
    router.push("card", { slug });
    if (parts.length === 4 && parts[3] === "how-to") router.push("card", { slug, how: true });
    if (
      !game.roomOnly &&
      parts.length === 5 &&
      parts[3] === "play" &&
      (parts[4] === "local" || (parts[4] === "bot" && game.hasBot))
    ) {
      const bot = parts[4] === "bot";
      router.push("play", {
        slug,
        mode: bot ? "bot" : "friend",
        seed: newMatchSeed(),
        level: bot ? 2 : null,
        recover: true,
      });
    }
  }
  const search = location.pathname === "/search" && router.current.name === "home";
  if (router.current.name === "home") route();
  let searching = search && !!history.state?.search;
  if (!searching) history.replaceState(state(), "", url());
  s.beginSearch = () => {
    searching = true;
    history.pushState(
      { ...state(), search: true },
      "",
      router.current.name === "home" ? "/search" : location.href,
    );
  };
  if (search && !searching) s.beginSearch();
  router.subscribe((screen, action) => {
    if (moving) return;
    if (screen.name === "home") savePlace(s.lobby);
    if (action === "push") {
      index++;
      if (searching) history.replaceState(state(), "", url());
      else history.pushState(state(), "", url());
      searching = false;
    } else if (action === "pop" && index > 0) {
      index--;
      history.back();
    } else history.replaceState(state(), "", url());
  });
  window.addEventListener("popstate", () => {
    const target = history.state?.index ?? 0;
    if (target === index && (searching || history.state?.search)) {
      searching = !!history.state?.search;
      s.search?.(searching);
      if (s.activePath) roomPath(s.activePath().slice(root.length));
      return;
    }
    if (target === index && location.pathname === url()) return;
    if (document.querySelector("details[data-standings][open]")) {
      document.querySelector("details[data-standings]")?.removeAttribute("open");
      history.replaceState(state(), "", root + "/lobby");
      return;
    }
    if (["party", "online", "play"].includes(router.current.name)) {
      history.pushState(state(), "", s.activePath?.() ?? url());
      if (s.guard) s.guard();
      else router.handleBack();
      return;
    }
    index = target;
    moving = true;
    try {
      route();
      history.replaceState(state(), "", url());
    } finally {
      moving = false;
    }
  });
  s.updatePlace = () => {
    if (router.current.name !== "home") return;
    savePlace(s.lobby);
    if (!history.state?.search && url() !== location.pathname)
      history.replaceState(state(), "", url());
  };
}
