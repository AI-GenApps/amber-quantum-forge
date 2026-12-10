/// Online half of the board-orientation pixel tests (see
/// `board_orientation_pixels_test.dart`): the automation hit targets of an
/// online board sit on the rendered yard tokens in every orientation.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/net/ludo_engine_state_codec.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart' as wire;
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart' show LudoMatchView;
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart' show LudoMatchVariant;
import 'package:ludo_rules/ludo_rules.dart';

import '../net/ludo_test_support.dart';
import '../support/board_orientation_support.dart';

void main() {
  tearDown(() => ludoAutomationEnabledOverride = null);

  // -------------------------------------------------------------------------
  // Online boards: the automation hit targets sit on the rendered tokens.
  // -------------------------------------------------------------------------
  for (final diamond in [false, true]) {
    for (final local in LudoColor.values) {
      final shape = diamond ? 'diamond' : 'square';
      testWidgets('online, $shape, local ${local.name}: hit targets are on '
          'the rendered yard tokens and a tap sends the right token', (
        tester,
      ) async {
        final seat = LudoColor.values.indexOf(local);
        final turns = turnsToBottomLeft(local, diamond);
        useCrispPhone(tester);
        final transport = _ScriptedTransport();
        final source = _FakeSource();
        final stateWire = _onlineStateWire(currentSeat: seat);
        final session = LudoOnlineMatchSession(
          gateway: LudoGateway(
            config: LudoNetworkConfig(
              apiBaseUri: Uri.parse('https://api.example.test/'),
              environment: 'debug',
            ),
            transport: transport,
          ),
          matchId: 'match-1',
          gameToken: 'token',
          localSeat: seat,
          stateSource: source,
        );
        final layout = LudoBoardLayoutSetting(
          layout: diamond
              ? LudoBoardLayout.astralDiamond
              : LudoBoardLayout.cornerPods,
        );
        await tester.pumpWidget(
          MaterialApp(
            home: GameBoardScreen(
              config: vsComputer(LudoColor.values),
              seatIdentities: identities(LudoColor.values),
              soundSettings: LudoSoundSettings(),
              reducedMotion: ReducedMotionSetting(enabled: true),
              initialState: ludoEngineStateFromWire(
                wire.LudoMatchState.fromWire(stateWire),
              ),
              onlineMatch: session,
              onlineVariant: LudoMatchVariant.online,
              boardLayout: layout,
            ),
          ),
        );
        await pumpFrames(tester);
        source.emit(_view(stateWire));
        await pumpFrames(tester);

        expect(gameOf(tester).view.quarterTurns, turns);
        final board = boardRect(tester);
        final placements = LudoGame.placementsFor(gameOf(tester).matchState!);
        final spread = gameOf(tester).skin.yard.slotSpread;
        for (final placement in placements.where((p) => p.color == local)) {
          final fraction = cellFraction(placement.cell, yardSlotSpread: spread);
          final spot = global(
            board,
            turnPoint(fraction.$1, fraction.$2, turns, diamond),
          );
          final target = find.byKey(
            ValueKey('token-hit-${local.name}-${placement.tokenId}'),
          );
          expect(target, findsOneWidget);
          final center = tester.getCenter(target);
          expect(
            (center - spot).distance,
            lessThan(1.5),
            reason: 'hit target of ${local.name} ${placement.tokenId}',
          );
        }

        // Tap token 2 (a yard token the six lets out): that exact token id
        // is what goes to the server.
        final tapTarget = find.byKey(ValueKey('token-hit-${local.name}-2'));
        final moved = _onlineStateWire(
          currentSeat: (seat + 1) % 4,
          phase: 'awaiting_roll',
          second: 2,
          path: {
            seat: const [-1, -1, 0, -1],
          },
        );
        transport.handler = (_) async =>
            jsonResponse({'match_state': moved, 'idempotent': false});
        source.refreshView = _view(moved);
        await tester.tap(tapTarget);
        await pumpFrames(tester);
        expect(transport.requests.last.body['type'], 'move_token');
        expect(transport.requests.last.body['token_id'], 2);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Online scaffolding (a scripted transport and a fake state source).
// ---------------------------------------------------------------------------

String _ts(int second) =>
    '2026-01-01T00:00:${second.toString().padLeft(2, '0')}.000Z';

/// A classic 4-seat wire state: every seat's tokens are in the yard (or at
/// [path]'s positions) and [currentSeat] holds a pending 6.
Map<String, Object?> _onlineStateWire({
  required int currentSeat,
  String phase = 'awaiting_move',
  int second = 1,
  Map<int, List<int>> path = const {},
}) => {
  'match_id': 'match-1',
  'environment': 'debug',
  'mode': 'classic',
  'status': 'active',
  'players': [
    for (var seat = 0; seat < 4; seat++)
      {
        'seat': seat,
        'subject': 'p$seat',
        'color': LudoColor.values[seat].name,
        'tokens': [
          for (var id = 0; id < 4; id++)
            {
              'id': id,
              'path_position': (path[seat] ?? const [-1, -1, -1, -1])[id],
            },
        ],
        'capture_count': 0,
      },
  ],
  'current_player_index': currentSeat,
  'phase': phase,
  'current_roll': phase == 'awaiting_move' ? 6 : null,
  'consecutive_sixes': 0,
  'winner_order': const <int>[],
  'deadline_at': null,
  'updated_at': _ts(second),
};

LudoMatchView _view(Map<String, Object?> state) => LudoMatchView.fromWire({
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': state,
  'recent_events': const <Object?>[],
  'published_at': _ts(59),
});

final class _ScriptedTransport implements LudoHttpTransport {
  final requests = <({String key, Map<String, Object?> body})>[];
  Future<LudoHttpResponse> Function(Map<String, Object?> body)? handler;

  @override
  Future<LudoHttpResponse> send({
    required String method,
    required Uri uri,
    required Map<String, String> headers,
    required Object? body,
    required Duration timeout,
    required int maxRequestBytes,
    required int maxResponseBytes,
  }) {
    final key = ludoRequestKey(method, uri);
    final map = (body as Map?)?.cast<String, Object?>() ?? {};
    requests.add((key: key, body: map));
    final run = handler;
    if (run == null) throw StateError('No handler for $key');
    return run(map);
  }
}

final class _FakeSource
    implements LudoMatchStateSource, LudoMatchPermanentFailureSource {
  final _states = StreamController<LudoMatchView>.broadcast();
  final _connected = StreamController<bool>.broadcast();
  final _permanent = StreamController<LudoApiException>.broadcast();

  LudoMatchView? refreshView;

  @override
  Stream<LudoApiException> get permanentFailures => _permanent.stream;

  @override
  Stream<LudoMatchView> get states => _states.stream;

  @override
  Stream<bool> get connected => _connected.stream;

  void emit(LudoMatchView view) => _states.add(view);

  @override
  Future<LudoMatchView> refresh() async {
    final view = refreshView;
    if (view == null) throw StateError('refreshView not set');
    return view;
  }

  @override
  void dispose() {
    unawaited(_states.close());
    unawaited(_connected.close());
    unawaited(_permanent.close());
  }
}
