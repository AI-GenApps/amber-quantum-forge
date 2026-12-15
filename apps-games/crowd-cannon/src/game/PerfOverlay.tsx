import { useEffect, useState } from "preact/hooks";
import type { PerfMeter, PerfReport } from "../dev/perf";

/** Dev-only frame-time read-out (`?perf=1` or a dev build). */
export function PerfOverlay({ meter }: { meter: PerfMeter }) {
  const [report, setReport] = useState<PerfReport>(meter.report());
  useEffect(() => {
    const timer = window.setInterval(() => setReport(meter.report()), 500);
    return () => window.clearInterval(timer);
  }, [meter]);
  return (
    <output class="cc-perf" data-testid="perf">
      {report.avgFrameMs.toFixed(1)} ms/frame · sim {report.avgSimMs.toFixed(2)} · draw{" "}
      {report.avgRenderMs.toFixed(2)} · {report.maxGlims} glims · {report.maxEnemies} foes
    </output>
  );
}
