// Fakes shared by the relay client tests (epic 33, milestone 7): a scripted
// socket, a socket factory that records every socket it opens, and scripted
// token grants. Nothing here touches the network.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_relay_grant.dart';
import 'package:ludo/src/net/ludo_relay_socket.dart';
import 'package:ludo/src/net/ludo_relay_wire.dart';
import 'package:ludo/src/net/ludo_session_models.dart' show LudoMatchView;
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;

/// A [Random] whose jitter is always zero, so backoff delays are exact.
final class ZeroRandom implements Random {
  @override
  bool nextBool() => false;

  @override
  double nextDouble() => 0;

  @override
  int nextInt(int max) => 0;
}

/// A match view in wire form, built from the shared route fixture so no test
/// hand-rolls a parallel match-state shape.
Map<String, Object?> relayMatchViewWire({
  String matchId = 'match-1',
  String updatedAt = '2026-01-01T00:00:00.000Z',
}) {
  final fixture = jsonDecode(
    File('test/fixtures/ludo_route_fixture.json').readAsStringSync(),
  ) as Map<String, Object?>;
  return {
    'match_id': matchId,
    'environment': 'debug',
    'match_state': {
      ...(fixture['match_state'] as Map).cast<String, Object?>(),
      'match_id': matchId,
      'updated_at': updatedAt,
    },
    'recent_events': const <Object?>[],
    'published_at': '2026-01-01T00:00:02.000Z',
  };
}

/// A socket the test drives by hand.
final class FakeLudoRelaySocket implements LudoRelaySocket {
  FakeLudoRelaySocket(this.url, this.protocols);

  final Uri url;
  final List<String> protocols;
  final sent = <String>[];
  bool closed = false;

  final _opened = Completer<void>();
  final _frames = StreamController<String>();

  @override
  Future<void> get opened => _opened.future;

  @override
  Stream<String> get frames => _frames.stream;

  @override
  void send(String text) => sent.add(text);

  @override
  void close() {
    closed = true;
    if (!_frames.isClosed) unawaited(_frames.close());
  }

  /// The upgrade succeeded.
  void open() => _opened.complete();

  /// The upgrade was refused.
  void failToOpen() {
    _opened.completeError(StateError('refused'));
    serverClose();
  }

  /// The relay sent [frame].
  void receive(Map<String, Object?> frame) {
    if (!_frames.isClosed) _frames.add(jsonEncode(frame));
  }

  /// The relay (or the network) ended the connection.
  void serverClose() {
    if (!_frames.isClosed) unawaited(_frames.close());
  }

  /// Opens the socket and answers the join with `hello`.
  void join({int seq = 100}) {
    open();
    receive({
      'type': 'hello',
      'protocol': 1,
      'room': 'ludo:match-1',
      'seq': seq,
    });
  }

  /// The frames sent that have this `type`.
  List<Map<String, Object?>> sentOfType(String type) => [
    for (final text in sent)
      if ((jsonDecode(text) as Map)['type'] == type)
        (jsonDecode(text) as Map).cast<String, Object?>(),
  ];
}

/// Records every socket opened.
final class FakeSocketFactory {
  final sockets = <FakeLudoRelaySocket>[];

  FakeLudoRelaySocket? get latest => sockets.isEmpty ? null : sockets.last;

  LudoRelaySocket call(Uri url, List<String> protocols) {
    final socket = FakeLudoRelaySocket(url, protocols);
    sockets.add(socket);
    return socket;
  }
}

/// Scripted [LudoRelayGrants]: hands out `token-N` until [answer] says
/// otherwise.
final class FakeGrants implements LudoRelayGrants {
  /// `null` makes the next request answer "no relay for this match".
  LudoRelayToken? Function(int call)? answer;
  final freshFlags = <bool>[];
  Object? failure;

  int get calls => freshFlags.length;

  @override
  Future<LudoRelayToken?> get({bool fresh = false}) async {
    freshFlags.add(fresh);
    final error = failure;
    if (error != null) throw error;
    final custom = answer;
    if (custom != null) return custom(calls);
    return LudoRelayToken(
      token: 'token-$calls',
      url: 'wss://relay.example.test/v1/ws',
    );
  }
}

/// The Firestore-over-polling source the relay wraps, scripted.
final class FakeBaseSource
    implements
        LudoMatchStateSource,
        LudoMatchPermanentFailureSource,
        LudoPollRateControl {
  final statesController = StreamController<LudoMatchView>.broadcast();
  final connectedController = StreamController<bool>.broadcast();
  final failuresController = StreamController<LudoApiException>.broadcast();
  final intervals = <Duration>[];
  int refreshes = 0;
  bool disposed = false;
  bool refreshFails = false;

  /// When set, `refresh` waits for it, so a test can hold a read open.
  Completer<void>? refreshGate;

  @override
  Stream<LudoMatchView> get states => statesController.stream;

  @override
  Stream<bool> get connected => connectedController.stream;

  @override
  Stream<LudoApiException> get permanentFailures => failuresController.stream;

  @override
  Future<LudoMatchView> refresh() async {
    refreshes += 1;
    final gate = refreshGate;
    if (gate != null) await gate.future;
    if (refreshFails) throw StateError('offline');
    final view = LudoMatchView.fromWire(relayMatchViewWire(matchId: 'http'));
    statesController.add(view);
    return view;
  }

  @override
  void setPollInterval(Duration interval) => intervals.add(interval);

  @override
  void dispose() => disposed = true;
}
