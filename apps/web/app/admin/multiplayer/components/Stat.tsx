import { cn } from "../../../../lib/utils";

interface StatProps {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warning";
}

/** One figure with its label, used in the card grids. */
export function Stat({ label, value, hint, tone = "default" }: StatProps) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={cn("text-xl font-semibold", tone === "warning" && "text-destructive")}>
        {value}
      </div>
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}
