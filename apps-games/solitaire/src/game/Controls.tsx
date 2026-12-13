import { Icon, type IconName } from "../components/icons";

export interface ControlsProps {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly canAuto: boolean;
  readonly hintEnabled: boolean;
  readonly autoRunning: boolean;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onHint: () => void;
  readonly onAuto: () => void;
  readonly onMenu: () => void;
  readonly vertical?: boolean;
}

interface Item {
  readonly id: string;
  readonly icon: IconName;
  readonly label: string;
  readonly disabled: boolean;
  readonly run: () => void;
}

export function Controls(props: ControlsProps) {
  const items: Item[] = [
    { id: "undo", icon: "undo", label: "Undo", disabled: !props.canUndo, run: props.onUndo },
    { id: "redo", icon: "redo", label: "Redo", disabled: !props.canRedo, run: props.onRedo },
    { id: "hint", icon: "hint", label: "Hint", disabled: !props.hintEnabled, run: props.onHint },
  ];
  if (props.canAuto) {
    items.push({
      id: "auto",
      icon: "wand",
      label: "Finish",
      disabled: props.autoRunning,
      run: props.onAuto,
    });
  }
  items.push({ id: "menu", icon: "menu", label: "Menu", disabled: false, run: props.onMenu });
  return (
    <nav class={`controls${props.vertical ? " controls--side" : ""}`} aria-label="Game controls">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          class="control"
          data-testid={`control-${item.id}`}
          disabled={item.disabled}
          onClick={item.run}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
