/// The match relay's protocol v1 (`docs-internal/architecture/match-relay.md`),
/// as far as the Ludo client uses it (epic 33, milestone 7). Mirrors
/// `packages/match-core/src/relay/frames.ts`; the client never imports server
/// code.
///
/// The relay only fans out what the API publishes after a commit. For Ludo
/// the `event` payload is the very document the Firestore mirror writes
/// (`matchViewToWire(view, null)`): a [LudoMatchView] with `your_seat` null,
/// opaque seat ids, no uid and no bot marker.
library;

import 'dart:convert';

import 'ludo_session_models.dart' show LudoMatchView;
import 'ludo_wire_json.dart';

/// WebSocket sub-protocol the relay speaks.
const ludoRelaySubprotocol = 'match.v1';

/// Prefix of the second offered sub-protocol, which carries the relay token.
const ludoRelayBearerPrefix = 'bearer.';

/// The `join` frame: enter the room once, resuming after [lastSeq].
String ludoRelayJoinFrame(int lastSeq) =>
    jsonEncode({'type': 'join', 'lastSeq': lastSeq});

/// The `ping` frame.
const ludoRelayPingFrame = '{"type":"ping"}';

/// What `POST /api/games/ludo/matches/:matchId/relay-token` answers: a token
/// for this match's room and the socket address to open.
final class LudoRelayToken {
  const LudoRelayToken({required this.token, required this.url});

  final String token;

  /// `wss://` address of the relay socket.
  final String url;

  static LudoRelayToken fromWire(LudoJson value) {
    requireFields(value, {'token', 'url'}, 'relay token response');
    return LudoRelayToken(
      token: readText(value, 'token', 4096),
      url: readText(value, 'url', 2048),
    );
  }
}

/// One server frame.
sealed class LudoRelayFrame {
  const LudoRelayFrame();
}

/// First answer to `join`; [seq] is the room's latest sequence number.
final class LudoRelayHello extends LudoRelayFrame {
  const LudoRelayHello(this.seq);

  final int seq;
}

/// One published frame. [payload] is a Ludo match view in wire form.
final class LudoRelayEvent extends LudoRelayFrame {
  const LudoRelayEvent(this.seq, this.payload);

  final int seq;
  final Object? payload;
}

/// The client cannot be brought up to date from the relay's buffer: read the
/// HTTP snapshot, then keep listening.
final class LudoRelayResyncRequired extends LudoRelayFrame {
  const LudoRelayResyncRequired(this.seq);

  final int seq;
}

/// Names only the caller's own seat; the client does not use it.
final class LudoRelayPresence extends LudoRelayFrame {
  const LudoRelayPresence();
}

final class LudoRelayPong extends LudoRelayFrame {
  const LudoRelayPong();
}

final class LudoRelayError extends LudoRelayFrame {
  const LudoRelayError(this.code);

  final String code;
}

bool _isCount(Object? value) => value is int && value >= 0;

/// Reads one relay frame; `null` for anything that is not a known,
/// well-formed frame (the connection ignores it).
LudoRelayFrame? parseLudoRelayFrame(String text) {
  final Object? json;
  try {
    json = jsonDecode(text);
  } on FormatException {
    return null;
  }
  if (json is! Map) return null;
  final seq = json['seq'];
  switch (json['type']) {
    case 'hello':
      return _isCount(seq) ? LudoRelayHello(seq as int) : null;
    case 'event':
      return _isCount(seq) ? LudoRelayEvent(seq as int, json['payload']) : null;
    case 'resync_required':
      return _isCount(seq) ? LudoRelayResyncRequired(seq as int) : null;
    case 'presence':
      return const LudoRelayPresence();
    case 'pong':
      return const LudoRelayPong();
    case 'error':
      final code = json['code'];
      return LudoRelayError(code is String ? code : 'error');
    default:
      return null;
  }
}

/// The match view an `event` frame carries, or `null` when the payload is not
/// a well-formed view (a frame from a newer server is skipped, never thrown
/// at the board; the next poll or snapshot carries the state anyway).
LudoMatchView? ludoMatchViewFromRelayEvent(LudoRelayEvent event) {
  final payload = event.payload;
  if (payload is! Map) return null;
  try {
    return LudoMatchView.fromWire(asJsonObject(payload, 'relay payload'));
  } on Object {
    return null;
  }
}
