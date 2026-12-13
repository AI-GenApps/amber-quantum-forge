import { GAME_ACCENT, GAME_BACKGROUND, GAME_TAGLINE, GAME_TITLE } from "./brand";

/** Milestone B1 boot screen; G2 replaces it with the real screens. */
export function App() {
  return (
    <main
      style={{
        minHeight: "100%",
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        padding: "24px 16px",
        background: GAME_BACKGROUND,
        color: "#F4F1EA",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div>
        <h1 style={{ margin: 0, color: GAME_ACCENT }}>{GAME_TITLE}</h1>
        <p style={{ margin: "8px 0 0" }}>{GAME_TAGLINE}</p>
      </div>
    </main>
  );
}
