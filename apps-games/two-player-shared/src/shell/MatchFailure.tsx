import { developerMode } from "../online/diagnostics";
import { failureText } from "./messages/failure";
export function MatchFailure({ failure, leave }: { failure: string; leave(): void }) {
  return (
    <section class="duo-loading" data-screen="play" data-testid="play-status">
      <p>{failureText.failed}</p>
      {developerMode() && (
        <p class="duo-loading__detail" data-testid="play-error">
          {failure}
        </p>
      )}
      <button type="button" class="duo-button" onClick={leave}>
        {failureText.back}
      </button>
    </section>
  );
}
