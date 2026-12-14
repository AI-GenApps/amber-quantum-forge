import { Button } from "@web-games/kit";
import type { StuckHelp } from "./stuck";

export interface StuckBannerProps {
  readonly help: StuckHelp;
  readonly canUndo: boolean;
  readonly onAction: () => void;
  readonly onUndo: () => void;
  readonly onNewDeal: () => void;
  readonly onDismiss: () => void;
}

/**
 * A non-blocking prompt that sits in room the screen already sets aside (the `.stuck-slot` around
 * it: the message line above the controls on a phone, the bottom of the side panel when wide). It
 * is laid over that slot, not in the flow, so showing or hiding it never resizes the table or
 * moves a control. On a phone only the main action and Close show; Undo and Menu are right below.
 */
export function StuckBanner(props: StuckBannerProps) {
  const { help } = props;
  return (
    <section class="stuck-banner" data-testid="stuck-banner" aria-label="No obvious moves">
      <p class="stuck-text" data-testid="stuck-text">
        {help.text}
      </p>
      <div class="stuck-actions">
        {help.action ? (
          <Button variant="primary" size="small" onClick={props.onAction}>
            {help.actionLabel}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          size="small"
          class="stuck-secondary"
          disabled={!props.canUndo}
          onClick={props.onUndo}
        >
          Undo
        </Button>
        <Button variant="secondary" size="small" class="stuck-secondary" onClick={props.onNewDeal}>
          New deal
        </Button>
        <button
          type="button"
          class="stuck-dismiss"
          data-testid="stuck-dismiss"
          aria-label="Dismiss"
          onClick={props.onDismiss}
        >
          <span aria-hidden="true">&times;</span>
        </button>
      </div>
    </section>
  );
}
