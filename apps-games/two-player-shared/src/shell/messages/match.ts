import { messages } from "../../i18n";

/** Around every match: countdown, results, pause, leaving, and passing the phone. */
export const matchText = messages("shell/messages/match", {
  paused: "Paused",
  resume: "Resume",
  round: "Round {n}",
  go: "Go!",
  finalRound: "Final round",
  roundDone: "Round {n} done",
  over: "Match over",
  rematch: "Rematch",
  home: "Home",
  exitLabel: "Hold to exit the match",
  exitHint: "Hold to exit",
  exit: "Hold: exit",
  preparing: "Preparing match",
  loading: "Loading board and rules…",
  noGame: 'No game called "{game}".',
  cannotOpen: "Couldn’t open this match. Start again from the game page.",
  cannotRestore: "Couldn’t restore this match. Back to games",
  retry: "Retry",
  back: "Back to games",
  pass: "Pass the device",
  passTo: "Pass the device to {name}",
  yourTurn: "{name}, your turn",
  ready: "Tap when you hold the device",
  lookAway: "Hand it over, then look away.",
});
