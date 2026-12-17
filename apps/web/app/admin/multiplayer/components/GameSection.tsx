import {
  formatCount,
  formatDuration,
  formatGameName,
  formatPercent,
  type GameInsights,
} from "@repo/api/match-insights";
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

const n = formatCount;

function Live({ game }: { game: GameInsights }) {
  const { live } = game;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live now</CardTitle>
        <CardDescription>Read from the game's own tables, not the selected range.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Searching tickets" value={n(live.searchingTickets)} />
        <Stat
          label="Active matches"
          value={n(live.activeMatches)}
          hint={`${n(live.activeHumanOnly)} humans only, ${n(live.activeWithBots)} with bots`}
        />
        <Stat label="Open rooms" value={n(live.openRooms)} />
        <Stat
          label="Overdue deadlines"
          value={n(live.overdueDeadlines)}
          hint="Due over 5 s ago, not advanced"
          tone={live.overdueDeadlines > 0 ? "warning" : "default"}
        />
      </CardContent>
    </Card>
  );
}

function Matchmaking({ game }: { game: GameInsights }) {
  const m = game.matchmaking;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Matchmaking</CardTitle>
        <CardDescription>
          Wait to match is measured per ticket, queue entry to match.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Tickets created" value={n(m.ticketsCreated)} />
          <Stat
            label="Matched"
            value={n(m.matched)}
            hint={`${n(m.matchedWithHumans)} with humans, ${n(m.matchedWithBots)} bot-filled`}
          />
          <Stat label="Bot-fill rate" value={formatPercent(m.botFillRate)} />
          <Stat label="Cancelled" value={n(m.cancelled)} />
          <Stat label="Expired" value={n(m.expired)} />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Wait to match</TableHead>
              <TableHead className="text-right">Tickets</TableHead>
              <TableHead className="text-right">p50</TableHead>
              <TableHead className="text-right">p90</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(
              [
                ["All", m.waitAll],
                ["Matched with humans", m.waitHumans],
                ["Bot-filled", m.waitBots],
              ] as const
            ).map(([label, wait]) => (
              <TableRow key={label}>
                <TableCell>{label}</TableCell>
                <TableCell className="text-right">{n(wait.count)}</TableCell>
                <TableCell className="text-right">{formatDuration(wait.p50Ms)}</TableCell>
                <TableCell className="text-right">{formatDuration(wait.p90Ms)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function Matches({ game }: { game: GameInsights }) {
  const m = game.matches;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Matches</CardTitle>
        <CardDescription>
          Ended matches are counted by how they ended; average duration is for completed ones.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Started" value={n(m.started)} />
        <Stat label="Completed" value={n(m.completed)} />
        <Stat label="Forfeits" value={n(m.forfeits)} />
        <Stat label="Abandoned" value={n(m.abandoned)} />
        <Stat label="Aborted" value={n(m.aborted)} />
        <Stat label="Ended on the clock" value={n(m.timeouts)} />
        <Stat label="Turn timeouts" value={n(m.turnTimeouts)} />
        <Stat label="AFK takeovers" value={n(m.afkTakeovers)} />
        <Stat label="Average duration" value={formatDuration(m.averageDurationMs)} />
      </CardContent>
    </Card>
  );
}

function Bots({ game }: { game: GameInsights }) {
  const b = game.bots;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Bots</CardTitle>
        <CardDescription>
          Win rate counts matches with a known winner. Use it to tune the personas.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Matches with a bot" value={n(b.matchesWithBots)} />
          <Stat label="Share of started matches" value={formatPercent(b.matchShare)} />
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Bot difficulty</TableHead>
              <TableHead className="text-right">Human wins</TableHead>
              <TableHead className="text-right">Bot wins</TableHead>
              <TableHead className="text-right">No result</TableHead>
              <TableHead className="text-right">Human win rate</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {b.byDifficulty.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-6 text-center text-sm text-muted-foreground">
                  No finished matches with a bot in this range.
                </TableCell>
              </TableRow>
            ) : (
              b.byDifficulty.map((row) => (
                <TableRow key={row.difficulty}>
                  <TableCell>{row.difficulty}</TableCell>
                  <TableCell className="text-right">{n(row.humanWins)}</TableCell>
                  <TableCell className="text-right">{n(row.botWins)}</TableCell>
                  <TableCell className="text-right">{n(row.unknown)}</TableCell>
                  <TableCell className="text-right">{formatPercent(row.humanWinRate)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

/** Every figure of one game: live state, matchmaking, matches, bots and its advance sources. */
export function GameSection({ game }: { game: GameInsights }) {
  const { advances } = game;
  return (
    <section id={game.gameId} className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-semibold">{formatGameName(game.gameId)}</h2>
        <Badge variant="outline">
          Advances: {n(advances.relay)} relay, {n(advances.cron)} cron
          {advances.cronShare === null ? "" : ` (${formatPercent(advances.cronShare)} cron)`}
        </Badge>
      </div>
      <Live game={game} />
      <Matchmaking game={game} />
      <Matches game={game} />
      <Bots game={game} />
    </section>
  );
}
