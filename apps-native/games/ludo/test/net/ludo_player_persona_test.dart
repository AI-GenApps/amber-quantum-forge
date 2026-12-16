// The server (epic 33 M3) hides which seat is a bot: `subject` is the caller's
// own uid on their seat and an opaque `seat_...` id elsewhere, and every seat
// carries additive `seat_id` / `display_name` / `avatar_id` persona fields.
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_match_models.dart';

Map<String, Object?> _player(Map<String, Object?> extra) => {
  'seat': 1,
  'subject': 'seat_0123456789abcdef',
  'color': 'yellow',
  'tokens': [
    for (var id = 0; id < 4; id++) {'id': id, 'path_position': -1},
  ],
  'capture_count': 0,
  ...extra,
};

void main() {
  test('reads the persona fields the server now sends', () {
    final player = LudoPlayerState.fromWire(
      _player({
        'seat_id': 'seat_0123456789abcdef',
        'display_name': 'Sunita_37',
        'avatar_id': 'yellow-face',
      }),
    );
    expect(player.seatId, 'seat_0123456789abcdef');
    expect(player.displayName, 'Sunita_37');
    expect(player.avatarId, 'yellow-face');
  });

  test('still reads a player from a server that sends no persona', () {
    final player = LudoPlayerState.fromWire(_player({}));
    expect(player.displayName, isNull);
    expect(player.avatarId, isNull);
    expect(player.toWire().containsKey('display_name'), isFalse);
  });

  test('reads your_seat from a match state, and tolerates its absence', () {
    final base = {
      'match_id': 'match-1',
      'environment': 'debug',
      'mode': 'classic',
      'status': 'active',
      'players': [_player({})],
      'current_player_index': 0,
      'phase': 'awaiting_roll',
      'current_roll': null,
      'consecutive_sixes': 0,
      'winner_order': <Object?>[],
      'deadline_at': null,
      'updated_at': '2026-01-01T00:00:00.000Z',
    };
    expect(LudoMatchState.fromWire({...base, 'your_seat': 1}).yourSeat, 1);
    // A state fanned out to everyone (Firestore) carries null.
    expect(
      LudoMatchState.fromWire({...base, 'your_seat': null}).yourSeat,
      isNull,
    );
    expect(LudoMatchState.fromWire(base).yourSeat, isNull);
  });

  test('an opaque subject is not mistaken for a bot', () {
    final player = LudoPlayerState.fromWire(_player({}));
    expect(player.subject.startsWith('bot:'), isFalse);
  });
}
