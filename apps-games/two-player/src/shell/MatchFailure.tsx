export function MatchFailure({ failure, leave }: { failure: string; leave(): void }) {
  return (
    <section class="duo-loading" data-screen="play" data-testid="play-status">
      <p>Something went wrong with this game.</p>
      <p class="duo-loading__detail" data-testid="play-error">
        {failure}
      </p>
      <button type="button" class="duo-button" onClick={leave}>
        Back
      </button>
    </section>
  );
}
