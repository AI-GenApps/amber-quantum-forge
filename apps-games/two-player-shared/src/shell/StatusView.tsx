import "../styles/status.css";

export interface StatusViewProps {
  readonly label: string;
  readonly detail?: string;
  readonly code?: string;
  readonly inline?: boolean;
  readonly full?: boolean;
  readonly testId?: string;
}

export function StatusView({ label, detail, code, inline, full, testId }: StatusViewProps) {
  return (
    <div
      class={
        full
          ? "duo-status duo-status--full"
          : inline
            ? "duo-status duo-status--inline"
            : "duo-status"
      }
      role="status"
      data-testid={testId}
    >
      <span class="duo-orb" aria-hidden="true">
        <span class="duo-orb__ring" />
        <span class="duo-orb__core" />
      </span>
      <div class="duo-status__copy">
        <strong class="duo-status__label">{label}</strong>
        {detail ? <span class="duo-status__detail">{detail}</span> : null}
        {code ? <span class="duo-code-card">{code}</span> : null}
      </div>
    </div>
  );
}
