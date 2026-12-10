import { GAME_TAGLINE, GAME_TITLE } from "./brand";

export function App() {
  return (
    <main data-screen="home">
      <h1>{GAME_TITLE}</h1>
      <p>{GAME_TAGLINE}</p>
    </main>
  );
}
