import { Button, Sheet } from "@web-games/kit";

export interface MenuSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onRestart: () => void;
  readonly onNewDeal: () => void;
  readonly onChange: () => void;
  readonly onHowTo: () => void;
  readonly onSettings: () => void;
  readonly onHome: () => void;
}

export function MenuSheet(props: MenuSheetProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Game menu" class="menu-sheet">
      <div class="menu-actions">
        <Button variant="primary" fullWidth onClick={props.onClose}>
          Resume
        </Button>
        <Button variant="secondary" fullWidth onClick={props.onRestart}>
          Restart this deal
        </Button>
        <Button variant="secondary" fullWidth onClick={props.onNewDeal}>
          New deal
        </Button>
        <Button variant="secondary" fullWidth onClick={props.onChange}>
          Change game or options
        </Button>
        <Button variant="secondary" fullWidth onClick={props.onHowTo}>
          How to play
        </Button>
        <Button variant="secondary" fullWidth onClick={props.onSettings}>
          Settings
        </Button>
        <Button variant="ghost" fullWidth onClick={props.onHome}>
          Home
        </Button>
      </div>
    </Sheet>
  );
}
