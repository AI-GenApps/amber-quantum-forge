/// Maps the server's net `LudoEvent`s (`ludo_event_models.dart`, snake_case
/// wire DTOs from a `LudoMatchView.recentEvents` window) onto the
/// `ludo_rules` replay events `LudoGame.applyEvents` animates.
///
/// Both libraries define classes with the same names (`LudoDiceRolledEvent`,
/// `LudoTokenCapturedEvent`, ...), so each is imported under a prefix here —
/// never unprefixed together. This only *translates* what the server already
/// decided; it never runs the rules engine.
library;

import 'package:ludo_rules/ludo_rules.dart' as rules;

import 'ludo_event_models.dart' as net;

/// Translates [events] (any order) into rules replay events in `sequence`
/// order. Server-only events with no board effect (`player_joined`,
/// `player_left`, `bot_filled`, `turn_timed_out`, `seat_forfeited`,
/// `match_abandoned`) are dropped.
///
/// The one non-obvious mapping is a capture: the server's
/// `token_captured` carries `seat`/`token_id` of the **capturer** and
/// `captured_seat`/`captured_token_id` of the **victim**, while the rules
/// engine's `tokenCaptured` carries `seat`/`tokenId` of the **victim** and
/// `byseat` of the capturer (`LudoGame.applyEvents` flies the victim's token
/// home using `seat`/`tokenId`).
List<rules.LudoReplayEvent> ludoReplayEventsFromWire(
  Iterable<net.LudoEvent> events,
) {
  final sorted = events.toList()
    ..sort((a, b) => a.sequence.compareTo(b.sequence));
  final mapped = <rules.LudoReplayEvent>[];
  for (final event in sorted) {
    switch (event) {
      case net.LudoDiceRolledEvent():
        mapped.add(
          rules.LudoDiceRolledEvent(seat: event.seat, roll: event.roll),
        );
      case net.LudoTokenMovedEvent():
        mapped.add(
          rules.LudoTokenMovedEvent(
            seat: event.seat,
            tokenId: event.tokenId,
            from: event.fromPathPosition,
            to: event.toPathPosition,
          ),
        );
      case net.LudoTokenCapturedEvent():
        mapped.add(
          rules.LudoTokenCapturedEvent(
            seat: event.capturedSeat,
            tokenId: event.capturedTokenId,
            byseat: event.seat,
          ),
        );
      case net.LudoTokenFinishedEvent():
        mapped.add(
          rules.LudoTokenFinishedEvent(
            seat: event.seat,
            tokenId: event.tokenId,
          ),
        );
      case net.LudoTurnForfeitedEvent():
        mapped.add(
          rules.LudoTurnForfeitedEvent(seat: event.seat, reason: event.reason),
        );
      case net.LudoMatchFinishedEvent():
        mapped.add(
          rules.LudoMatchFinishedEvent(winnerOrder: event.winnerOrder),
        );
      case net.LudoPlayerJoinedEvent() ||
          net.LudoPlayerLeftEvent() ||
          net.LudoBotFilledEvent() ||
          net.LudoTurnTimedOutEvent() ||
          net.LudoSeatForfeitedEvent() ||
          net.LudoMatchAbandonedEvent():
        break;
    }
  }
  return mapped;
}
