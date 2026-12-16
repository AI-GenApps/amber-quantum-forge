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

  test('an opaque subject is not mistaken for a bot', () {
    final player = LudoPlayerState.fromWire(_player({}));
    expect(player.subject.startsWith('bot:'), isFalse);
  });
}
