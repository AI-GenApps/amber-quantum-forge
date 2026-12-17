import {
  formatCount,
  formatDuration,
  formatPercent,
  type RelayHealth,
} from "@repo/api/match-insights";
import { Alert } from "../../../components/ui/alert";
import { Badge } from "../../../components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../components/ui/table";
import { Stat } from "./Stat";

const STATUS_LABEL = { none: "Not reporting", healthy: "Healthy", degraded: "Degraded" } as const;
const n = formatCount;

/** Relay instances from their heartbeats, and how many advances came from the relay versus cron. */
export function RelayHealthSection({ relay }: { relay: RelayHealth }) {
  const { advances } = relay;
  return (
    <section id="relay" className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-semibold">Relay health</h2>
        <Badge
          variant={
            relay.status === "healthy"
              ? "default"
              : relay.status === "degraded"
                ? "destructive"
                : "secondary"
          }
        >
          {STATUS_LABEL[relay.status]}
        </Badge>
      </div>
      {relay.warnings.map((warning) => (
        <Alert key={warning} variant="destructive">
          {warning}
        </Alert>
      ))}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Advances by source</CardTitle>
          <CardDescription>
            Deadlines advanced by the relay timer versus the cron fallback, across all games in the
            selected range. A high cron share means the relay is unhealthy.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Relay" value={n(advances.relay)} />
          <Stat label="Cron" value={n(advances.cron)} />
          <Stat label="Cron share" value={formatPercent(advances.cronShare)} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Instances</CardTitle>
          <CardDescription>
            One heartbeat every 15 s; an instance is stale after 45 s without one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Instance</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Heartbeat age</TableHead>
                <TableHead className="text-right">Sockets</TableHead>
                <TableHead className="text-right">Rooms</TableHead>
                <TableHead className="text-right">Timers armed</TableHead>
                <TableHead className="text-right">Lag p50 / p95</TableHead>
                <TableHead>Version</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {relay.instances.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-6 text-center text-sm text-muted-foreground">
                    No relay instance has reported. Games run on the cron fallback.
                  </TableCell>
                </TableRow>
              ) : (
                relay.instances.map((instance) => (
                  <TableRow key={instance.instanceId}>
                    <TableCell className="font-mono text-xs">{instance.instanceId}</TableCell>
                    <TableCell>
                      <Badge variant={instance.isLeader ? "default" : "secondary"}>
                        {instance.isLeader ? "Leader" : "Standby"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {formatDuration(instance.ageMs)}
                      {instance.stale ? (
                        <Badge variant="destructive" className="ml-2">
                          Stale
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">{n(instance.sockets)}</TableCell>
                    <TableCell className="text-right">{n(instance.rooms)}</TableCell>
                    <TableCell className="text-right">{n(instance.timersArmed)}</TableCell>
                    <TableCell className="text-right">
                      {formatDuration(instance.schedulerLagP50Ms)} /{" "}
                      {formatDuration(instance.schedulerLagP95Ms)}
                    </TableCell>
                    <TableCell className="text-xs">{instance.version ?? "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </section>
  );
}
