// Pins the net `LudoEvent` -> `ludo_rules` replay-event mapping that online
// animation relies on. Both libraries define same-named classes, so each is
// imported under a prefix.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_event_mapper.dart';
import 'package:ludo/src/net/ludo_event_models.dart' as net;
import 'package:ludo_rules/ludo_rules.dart' as rules;

const _t = '2026-01-01T00:00:00.000Z';

void main() {
  test('maps every board-affecting event, in sequence order', () {
    final mapped = ludoReplayEventsFromWire([
      // Deliberately out of order: the mapper orders by sequence.
      const net.LudoTokenFinishedEvent(
        eventId: 'm:3',
        matchId: 'm',
        sequence: 3,
        createdAt: _t,
        seat: 1,
        tokenId: 2,
      ),
      const net.LudoDiceRolledEvent(
        eventId: 'm:1',
        matchId: 'm',
        sequence: 1,
        createdAt: _t,
        seat: 1,
        roll: 6,
      ),
      const net.LudoTokenMovedEvent(
        eventId: 'm:2',
        matchId: 'm',
        sequence: 2,
        createdAt: _t,
        seat: 1,
        tokenId: 2,
        fromPathPosition: 50,
        toPathPosition: 56,
      ),
      const net.LudoTurnForfeitedEvent(
        eventId: 'm:4',
        matchId: 'm',
        sequence: 4,
        createdAt: _t,
        seat: 0,
        reason: 'no-legal-move',
      ),
      const net.LudoMatchFinishedEvent(
        eventId: 'm:5',
        matchId: 'm',
        sequence: 5,
        createdAt: _t,
        winnerOrder: [1, 0],
      ),
    ]);

    expect(mapped.map((event) => event.runtimeType), [
      rules.LudoDiceRolledEvent,
      rules.LudoTokenMovedEvent,
      rules.LudoTokenFinishedEvent,
      rules.LudoTurnForfeitedEvent,
      rules.LudoMatchFinishedEvent,
    ]);
    final dice = mapped[0] as rules.LudoDiceRolledEvent;
    expect((dice.seat, dice.roll), (1, 6));
    final moved = mapped[1] as rules.LudoTokenMovedEvent;
    expect((moved.seat, moved.tokenId, moved.from, moved.to), (1, 2, 50, 56));
    final finished = mapped[4] as rules.LudoMatchFinishedEvent;
    expect(finished.winnerOrder.toList(), [1, 0]);
  });

  test('token_captured: server seat/token are the capturer, the rules event '
      'carries the victim as seat/tokenId and the capturer as byseat', () {
    final mapped = ludoReplayEventsFromWire([
      const net.LudoTokenCapturedEvent(
        eventId: 'm:7',
        matchId: 'm',
        sequence: 7,
        createdAt: _t,
        seat: 0, // capturer
        tokenId: 3,
        capturedSeat: 1, // victim
        capturedTokenId: 2,
      ),
    ]);

    final captured = mapped.single as rules.LudoTokenCapturedEvent;
    expect(captured.seat, 1);
    expect(captured.tokenId, 2);
    expect(captured.byseat, 0);
  });

  test('drops server-only events that have no board effect', () {
    final mapped = ludoReplayEventsFromWire([
      const net.LudoPlayerJoinedEvent(
        eventId: 'm:0',
        matchId: 'm',
        sequence: 0,
        createdAt: _t,
        seat: 1,
        subject: 'u',
      ),
      const net.LudoBotFilledEvent(
        eventId: 'm:1',
        matchId: 'm',
        sequence: 1,
        createdAt: _t,
        seat: 2,
      ),
      const net.LudoTurnTimedOutEvent(
        eventId: 'm:2',
        matchId: 'm',
        sequence: 2,
        createdAt: _t,
        seat: 1,
      ),
      const net.LudoSeatForfeitedEvent(
        eventId: 'm:3',
        matchId: 'm',
        sequence: 3,
        createdAt: _t,
        seat: 1,
      ),
      const net.LudoPlayerLeftEvent(
        eventId: 'm:4',
        matchId: 'm',
        sequence: 4,
        createdAt: _t,
        seat: 1,
      ),
      const net.LudoMatchAbandonedEvent(
        eventId: 'm:5',
        matchId: 'm',
        sequence: 5,
        createdAt: _t,
      ),
    ]);
    expect(mapped, isEmpty);
  });
}
