import type { ComponentChildren } from "preact";
import { useEnv } from "../app/AppContext";
import { Icon } from "./icons";

export function ScreenHeader({ title, right }: { title: string; right?: ComponentChildren }) {
  const env = useEnv();
  return (
    <header class="page-header">
      <button
        type="button"
        class="icon-btn"
        aria-label="Back"
        data-testid="back"
        onClick={() => {
          if (!env.router.pop()) env.router.reset("home");
        }}
      >
        <Icon name="back" />
      </button>
      <h1>{title}</h1>
      <div class="page-header-right">{right}</div>
    </header>
  );
}
