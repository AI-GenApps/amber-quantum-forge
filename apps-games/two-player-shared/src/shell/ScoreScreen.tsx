import { Screen } from "@web-games/kit";
import { Mode } from "../online/Mode";
import { scoreText } from "./messages/score";
import { Scoreboard } from "./Scoreboard";
import { useServices } from "./services";
import { useStore } from "./store";

export function ScoreScreen() {
  const services = useServices();
  const tally = useStore(services.scoreboard);
  return (
    <Screen name="score" class="score">
      <h1 class="tab-title">{scoreText.title}</h1>
      <Mode />
      <Scoreboard tally={tally} onReset={() => void services.scoreboard.reset()} />
      <p class="score__note">{scoreText.note}</p>
    </Screen>
  );
}
