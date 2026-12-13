import { usePalette } from "../app/hooks";
import { MiniBoard } from "../board/MiniBoard";
import type { Lesson } from "./lessons";

/** One lesson: a short text and a before and after board. */
export function LessonCard({ lesson }: { lesson: Lesson }) {
  const palette = usePalette();
  return (
    <article class="mt-lesson">
      <h2 class="mt-lesson__title">{lesson.title}</h2>
      <p>{lesson.text}</p>
      <div class="mt-lesson__boards">
        <figure>
          <MiniBoard rows={lesson.before} label={`Before: ${lesson.title}`} palette={palette} />
          <figcaption>Before</figcaption>
        </figure>
        <span class="mt-lesson__arrow" aria-hidden="true">
          →
        </span>
        <figure>
          <MiniBoard rows={lesson.after} label={`After: ${lesson.title}`} palette={palette} />
          <figcaption>After</figcaption>
        </figure>
      </div>
      <p class="mt-muted">{lesson.action}</p>
    </article>
  );
}
