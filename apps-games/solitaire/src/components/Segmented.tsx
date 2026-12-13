// biome-ignore-all lint/a11y/useSemanticElements: a segmented control is a radio group made of buttons
export interface SegmentedOption<T extends string | number> {
  readonly id: T;
  readonly label: string;
  readonly hint?: string;
  readonly disabled?: boolean;
}

export interface SegmentedProps<T extends string | number> {
  readonly label: string;
  readonly options: readonly SegmentedOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly name?: string;
}

/** Radio-style segmented control; every segment is a 48px button. */
export function Segmented<T extends string | number>(props: SegmentedProps<T>) {
  return (
    <div class="seg" role="radiogroup" aria-label={props.label} data-name={props.name}>
      {props.options.map((option) => (
        <button
          key={String(option.id)}
          type="button"
          role="radio"
          class="seg-item"
          aria-checked={option.id === props.value}
          disabled={option.disabled}
          data-value={String(option.id)}
          onClick={() => props.onChange(option.id)}
        >
          <span>{option.label}</span>
          {option.hint ? <small>{option.hint}</small> : null}
        </button>
      ))}
    </div>
  );
}
