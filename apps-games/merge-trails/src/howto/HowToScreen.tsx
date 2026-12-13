import { Card, Screen } from "@web-games/kit";
import { ScreenHeader } from "../components/ScreenHeader";
import { LessonCard } from "./Lesson";
import { LESSONS } from "./lessons";

export function HowToScreen() {
  return (
    <Screen name="howto" class="mt-screen">
      <ScreenHeader title="How to play" />
      {LESSONS.map((lesson) => (
        <LessonCard key={lesson.title} lesson={lesson} />
      ))}
      <Card title="Goals and stars">
        <p>
          Every level has one goal: make a tile of a tier, melt all the ice, or reach a score. You
          also have a limit of moves. Finish in fewer moves for more stars, up to three.
        </p>
      </Card>
      <Card title="Endless and Daily Trail">
        <p>
          Endless has no goal: merge for as long as you can. The Daily Trail is one shared 5×5 board
          a day with stones, ice, a lock and a key. You get one attempt, and no undo.
        </p>
      </Card>
      <Card title="Controls">
        <p>
          Swipe on the board, or use the arrow keys or W, A, S and D. Press Z to undo. You get a few
          undos in the campaign and in endless runs. Screen reader users can use the move buttons
          under the board.
        </p>
      </Card>
    </Screen>
  );
}
