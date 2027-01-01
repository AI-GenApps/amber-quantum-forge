import { render } from "preact";

/** Loads quicker than this show no bar. */
const SHOW_AFTER = 300;

/** The loading bar. It moves between the real steps of starting up. */
export function createLoading(host: HTMLElement) {
  let text = "";
  let share = 0;
  let shown = false;
  let over = false;
  const draw = () => {
    if (!shown || over) return;
    render(
      <div class="notice" role="status">
        <p>{text}</p>
        <progress max={1} value={share} aria-label="Loading" />
      </div>,
      host,
    );
  };
  const timer = setTimeout(() => {
    shown = true;
    draw();
  }, SHOW_AFTER);
  const show = (next: string, at: number) => {
    text = next;
    share = at;
    draw();
  };
  return {
    show,
    /** Show the step and let the page paint it before the work starts. */
    next(step: string, at: number): Promise<void> {
      show(step, at);
      return new Promise((resolve) => setTimeout(resolve, 20));
    },
    done(): void {
      over = true;
      clearTimeout(timer);
    },
  };
}
