import { Card, Screen } from "@web-games/kit";
import { ScreenHeader } from "../components/ScreenHeader";
import { controlRows, LESSONS } from "../copy/text";
import { isTouchOnly } from "./touchOnly";

export function HowToScreen() {
  return (
    <Screen name="howto" class="cc-page">
      <ScreenHeader title="How to play" wallet={false} />
      <div class="cc-columns">
        <div class="cc-stack">
          {LESSONS.map((lesson, i) => (
            <Card key={lesson.title} title={`${i + 1}. ${lesson.title}`}>
              <p>{lesson.text}</p>
            </Card>
          ))}
        </div>
        <Card title="Controls">
          <dl class="cc-controls">
            {controlRows(isTouchOnly()).map(([keys, what]) => (
              <div key={keys}>
                <dt>{keys}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </Screen>
  );
}
