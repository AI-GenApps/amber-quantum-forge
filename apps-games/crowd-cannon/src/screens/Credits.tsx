import { Card, Screen } from "@web-games/kit";
import { GAME_TAGLINE, GAME_TITLE } from "../brand";
import { ScreenHeader } from "../components/ScreenHeader";
import { CREDITS } from "../copy/text";

export function CreditsScreen() {
  return (
    <Screen name="credits" class="cc-page">
      <ScreenHeader title="Credits" wallet={false} />
      <Card title={GAME_TITLE}>
        <p>{GAME_TAGLINE}</p>
        <ul class="cc-facts">
          {CREDITS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}
