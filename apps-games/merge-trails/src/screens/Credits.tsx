import { Card, Screen } from "@web-games/kit";
import { GAME_TITLE } from "../brand";
import { ScreenHeader } from "../components/ScreenHeader";

const LIBRARIES = ["Preact", "Capacitor", "Vite"];

export function CreditsScreen() {
  return (
    <Screen name="credits" class="mt-screen">
      <ScreenHeader title="Credits" />
      <Card title={GAME_TITLE}>
        <p>Original game design, level design, tile art and code by W3Dev.</p>
        <p>
          Every sound is synthesised in code by the game itself. The fonts are the ones on your
          device. The forty levels were solved by a program, so every one can be won with three
          stars.
        </p>
      </Card>
      <Card title="Open source">
        <ul>
          {LIBRARIES.map((name) => (
            <li key={name}>{name}</li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}
