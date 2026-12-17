import { INSIGHT_RANGES, type InsightRange } from "@repo/api/match-insights";
import Link from "next/link";
import { cn } from "../../../../lib/utils";

const LABELS: Record<InsightRange, string> = { "1h": "1 hour", "24h": "24 hours", "7d": "7 days" };

/** The 1 h / 24 h / 7 d selector. Plain links: the range lives in the URL, so a view can be shared. */
export function RangeSelector({ range }: { range: InsightRange }) {
  return (
    <div className="inline-flex rounded-md border p-1" role="tablist" aria-label="Time range">
      {INSIGHT_RANGES.map((value) => (
        <Link
          key={value}
          href={`/admin/multiplayer?range=${value}`}
          role="tab"
          aria-selected={value === range}
          className={cn(
            "rounded px-3 py-1 text-sm font-medium transition-colors",
            value === range ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {LABELS[value]}
        </Link>
      ))}
    </div>
  );
}
