// Milestone M1: an online match is playable. The local seat rolls and moves
// by sending `roll_dice`/`move_token` through a real `LudoGateway` running
// on a scripted fake transport (the gateway is a final class, so it is
// never subclassed or mocked), against a fake `LudoMatchStateSource`. Server
// state is authoritative: every outcome in these tests comes from a server
// view, never from the local rules engine.
import 'dart:async';

import 'package:flame/game.dart';
import 'package:flutter/material.dart';

import 'dart:ui' show Tristate;

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/automation/ludo_automation.dart';
import 'package:ludo/src/game/ludo_board_geometry.dart' show ludoYardSlotGrid;
import 'package:ludo/src/game/ludo_capture_particles.dart'
    show LudoCaptureBurstComponent;
import 'package:ludo/src/game/ludo_game.dart';
import 'package:ludo/src/net/ludo_engine_state_codec.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart' as wire;
import 'package:ludo/src/net/ludo_match_state_source.dart';
import 'package:ludo/src/net/ludo_session_models.dart' show LudoMatchView;
import 'package:ludo/src/net/ludo_wire_json.dart' show LudoApiException;
import 'package:ludo/src/screens/results_screen.dart' show ResultsScreen;
import 'package:ludo/src/screens/game_board_screen.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';
import 'package:ludo/src/screens/pause_quit_dialog.dart';
import 'package:ludo/src/state/ludo_sound_settings.dart';
import 'package:ludo/src/state/reduced_motion_setting.dart';
import 'package:ludo/src/telemetry/ludo_telemetry.dart' show LudoMatchVariant;
import 'package:ludo/src/widgets/dice_zone.dart';
import 'package:ludo/src/widgets/ludo_reconnecting_banner.dart';
import 'package:ludo/src/widgets/ludo_rolling_die.dart';
import 'package:ludo_rules/ludo_rules.dart';

import '../net/ludo_test_support.dart';

const _commandsKey = 'POST matches/match-1/commands';
const _t0 = '2026-01-01T00:00:00.000Z';

String _ts(int second) =>
    '2026-01-01T00:00:${second.toString().padLeft(2, '0')}.000Z';

/// A classic 2-seat wire match state: seat 0 red (the local seat), seat 1
/// yellow (the remote seat).
Map<String, Object?> _stateWire({
  required int current,
  required String phase,
  required int second,
  int? roll,
  List<int> red = const [10, -1, -1, -1],
  List<int> yellow = const [-1, -1, -1, -1],
  String? deadline,
  List<int> winnerOrder = const [],
  String? status,
}) => {
  'match_id': 'match-1',
  'environment': 'debug',
  'mode': 'classic',
  'status': status ?? (phase == 'finished' ? 'finished' : 'active'),
  'players': [
    {
      'seat': 0,
      'subject': 'me',
      'color': 'red',
      'tokens': [
        for (var i = 0; i < 4; i++) {'id': i, 'path_position': red[i]},
      ],
      'capture_count': 0,
    },
    {
      'seat': 1,
      'subject': 'them',
      'color': 'yellow',
      'tokens': [
        for (var i = 0; i < 4; i++) {'id': i, 'path_position': yellow[i]},
      ],
      'capture_count': 0,
    },
  ],
  'current_player_index': current,
  'phase': phase,
  'current_roll': roll,
  'consecutive_sixes': 0,
  'winner_order': winnerOrder,
  'deadline_at': deadline,
  'updated_at': _ts(second),
};

Map<String, Object?> _event(String type, int seq, Map<String, Object?> extra) =>
    {
      'type': type,
      'event_id': 'match-1:$seq',
      'match_id': 'match-1',
      'sequence': seq,
      'created_at': _t0,
      ...extra,
    };

Map<String, Object?> _dice(int seq, int seat, int roll) =>
    _event('dice_rolled', seq, {'seat': seat, 'roll': roll});

Map<String, Object?> _moved(int seq, int seat, int token, int from, int to) =>
    _event('token_moved', seq, {
      'seat': seat,
      'token_id': token,
      'from_path_position': from,
      'to_path_position': to,
    });

LudoMatchView _view(
  Map<String, Object?> state, {
  List<Map<String, Object?>> events = const [],
}) => LudoMatchView.fromWire({
  'match_id': 'match-1',
  'environment': 'debug',
  'match_state': state,
  'recent_events': events,
  'published_at': _ts(59),
});

/// A scripted [LudoHttpTransport]: every request is recorded; [handler]
/// decides the response (it may await a completer to hold a command
/// in flight).
final class _ScriptedTransport implements LudoHttpTransport {
  final requests = <({String key, Map<String, Object?> body})>[];
  Future<LudoHttpResponse> Function(Map<String, Object?> body)? handler;

  int get commandCount => requests.where((r) => r.key == _commandsKey).length;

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

LudoHttpResponse _commandOk(Map<String, Object?> state) =>
    jsonResponse({'match_state': state, 'idempotent': false});

LudoHttpResponse _apiError(String code, int status) => jsonResponse(
  ludoFixtureError(code, statusCode: status),
  statusCode: status,
);

/// A [LudoMatchStateSource] that, like `FirestoreMatchStateSource`, does
/// NOT emit on [states] when [refresh] is called (unless [emitOnRefresh]).
final class _FakeSource
    implements LudoMatchStateSource, LudoMatchPermanentFailureSource {
  final _states = StreamController<LudoMatchView>.broadcast();
  final _connected = StreamController<bool>.broadcast();
  final _permanent = StreamController<LudoApiException>.broadcast();

  @override
  Stream<LudoApiException> get permanentFailures => _permanent.stream;

  void reportPermanentFailure() => _permanent.add(
    const LudoApiException(
      statusCode: 404,
      code: 'ludo_match_not_found',
      message: 'gone',
      diagnosticId: 'x',
    ),
  );
  LudoMatchView? refreshView;
  Object? refreshError;
  bool emitOnRefresh = false;
  int refreshCount = 0;

  @override
  Stream<LudoMatchView> get states => _states.stream;

  @override
  Stream<bool> get connected => _connected.stream;

  void emit(LudoMatchView view) => _states.add(view);

  @override
  Future<LudoMatchView> refresh() async {
    refreshCount += 1;
    final error = refreshError;
    if (error != null) throw error;
    final view = refreshView;
    if (view == null) throw StateError('refreshView not set');
    if (emitOnRefresh) _states.add(view);
    return view;
  }

  @override
  void dispose() {
    unawaited(_states.close());
    unawaited(_connected.close());
    unawaited(_permanent.close());
  }
}

LudoLocalMatchConfig _config() => const LudoLocalMatchConfig(
  ruleset: LudoRuleset.classic,
  isComputerMatch: false,
  seats: [
    LudoSeatConfig(color: LudoColor.red, isBot: false),
    LudoSeatConfig(color: LudoColor.yellow, isBot: false),
  ],
);

const _identities = [
  LudoSeatIdentity(name: 'You', avatarId: 'red-face'),
  LudoSeatIdentity(name: 'Them', avatarId: 'yellow-face'),
];

final class _Harness {
  _Harness(this.transport, this.source);

  final _ScriptedTransport transport;
  final _FakeSource source;
}

Future<_Harness> _pumpBoard(
  WidgetTester tester, {
  required Map<String, Object?> initial,
  bool reducedMotion = true,
  DateTime Function()? now,
  int localSeat = 0,
  bool autoMove = false,
  bool emitBaseline = true,
  bool failFirstCheck = false,
}) async {
  final transport = _ScriptedTransport();
  if (failFirstCheck) {
    transport.handler = (_) async => throw TimeoutException("offline");
  }
  final source = _FakeSource();
  addTearDown(() {
    // The screen disposes the session (and so the source) itself.
  });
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
    localSeat: localSeat,
    friendTableId: initial["friend_table_id"] as String?,
    initialTableState: initial["friend_table_id"] == null
        ? null
        : wire.LudoMatchState.fromWire(initial),
    initialCanReclaimSeat: wire.LudoMatchState.fromWire(initial).canReclaimSeat,
    stateSource: source,
  );
  await tester.pumpWidget(
    MaterialApp(
      home: GameBoardScreen(
        autoMove: autoMove,
        config: _config(),
        seatIdentities: _identities,
        soundSettings: LudoSoundSettings(),
        reducedMotion: ReducedMotionSetting(enabled: reducedMotion),
        initialState: ludoEngineStateFromWire(
          wire.LudoMatchState.fromWire(initial),
        ),
        onlineMatch: session,
        onlineVariant: LudoMatchVariant.online,
        nowForTest: now,
      ),
    ),
  );
  await _pump(tester);
  // The first view is the baseline: snapped to, never replayed.
  if (emitBaseline) source.emit(_view(initial));
  await _pump(tester);
  return _Harness(transport, source);
}

/// Like [_pumpBoard], but the board is a pushed route over a "lobby" page,
/// so a Quit that pops it is observable. [popped] completes when the board
/// route is popped.
Future<({_Harness harness, Future<void> popped})> _pumpPushedBoard(
  WidgetTester tester, {
  required Map<String, Object?> initial,
}) async {
  final transport = _ScriptedTransport();
  final source = _FakeSource();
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
    localSeat: 0,
    stateSource: source,
  );
  final navigatorKey = GlobalKey<NavigatorState>();
  await tester.pumpWidget(
    MaterialApp(
      navigatorKey: navigatorKey,
      home: const Scaffold(body: Text('lobby')),
    ),
  );
  final popped = navigatorKey.currentState!.push<void>(
    MaterialPageRoute<void>(
      builder: (_) => GameBoardScreen(
        autoMove: false,
        config: _config(),
        seatIdentities: _identities,
        soundSettings: LudoSoundSettings(),
        reducedMotion: ReducedMotionSetting(enabled: true),
        initialState: ludoEngineStateFromWire(
          wire.LudoMatchState.fromWire(initial),
        ),
        onlineMatch: session,
        onlineVariant: LudoMatchVariant.online,
      ),
    ),
  );
  await _pump(tester, ms: 600);
  source.emit(_view(initial));
  await _pump(tester);
  return (harness: _Harness(transport, source), popped: popped);
}

Future<void> _tapQuit(WidgetTester tester) async {
  await tester.tap(find.byKey(const Key('game-board-menu-button')));
  await _pump(tester, ms: 600);
  await tester.tap(find.text('Quit'));
  await _pump(tester, ms: 800);
}

/// Fixed-step pumps: a live `FlameGame` and the ring's 1s ticker both keep
/// frames scheduled, so `pumpAndSettle` would hang.
Future<void> _pump(WidgetTester tester, {int ms = 300}) async {
  for (var elapsed = 0; elapsed < ms; elapsed += 50) {
    await tester.pump(const Duration(milliseconds: 50));
  }
}

LudoGame _game(WidgetTester tester) => tester
    .widget<GameWidget<LudoGame>>(find.byType(GameWidget<LudoGame>))
    .game!;

Finder _tokenHit(String color, int id) =>
    find.byKey(ValueKey('token-hit-$color-$id'));

bool _diceEnabled(WidgetTester tester) =>
    tester.widget<DiceZone>(find.byType(DiceZone)).enabled;

({String label, bool? enabled, String identifier}) _semantics(
  WidgetTester tester,
  String identifier,
) {
  final node = tester.getSemantics(find.bySemanticsIdentifier(identifier));
  final data = node.getSemanticsData();
  return (
    label: data.label,
    enabled: switch (data.flagsCollection.isEnabled) {
      Tristate.isTrue => true,
      Tristate.isFalse => false,
      _ => null,
    },
    identifier: data.identifier,
  );
}

void main() {
  testWidgets(
    'a failed check never trusts a fast phone and a refresh anchors the countdown',
    (tester) async {
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      var phone = DateTime.utc(2040);
      final server = DateTime.parse(_ts(59));
      final paused = {
        ..._stateWire(current: 1, phase: 'awaiting_roll', second: 1),
        'friend_table_id': 'table',
        'your_seat': 0,
        'friend_controls': {
          'revision': 1,
          'electorate': 1,
          'away': [1],
          'bots': [],
          'votes': [],
          'until': server.millisecondsSinceEpoch + 300000,
          'answer_by': null,
          'ask_at': 0,
        },
      };
      final h = await _pumpBoard(
        tester,
        initial: paused,
        emitBaseline: false,
        now: () => phone,
        failFirstCheck: true,
      );
      expect(h.transport.requests.single.body['action'], 'check');
      expect(find.textContaining('Waiting for Them'), findsOneWidget);
      expect(find.textContaining('5:00'), findsNothing);
      expect(find.text('Wait 5 more minutes'), findsNothing);
      h.source.refreshView = _view(paused);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await _pump(tester);
      expect(find.textContaining('5:00'), findsOneWidget);
      expect(find.text('Wait 5 more minutes'), findsNothing);
      phone = phone.add(const Duration(minutes: 5));
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();
      expect(find.text('Wait 5 more minutes'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    },
  );
  for (final size in [const Size(390, 844), const Size(320, 568)]) {
    testWidgets('table board stays in place at $size', (tester) async {
      await tester.binding.setSurfaceSize(size);
      addTearDown(() => tester.binding.setSurfaceSize(null));
      var now = DateTime.parse(_ts(59));
      Map<String, Object?> view(int rev, bool paused) => {
        ..._stateWire(current: 0, phase: 'awaiting_roll', second: rev),
        'friend_table_id': 'table',
        'your_seat': 0,
        'friend_controls': {
          'revision': rev,
          'electorate': rev,
          'away': [if (paused) 1],
          'bots': [],
          'votes': [],
          'until': paused ? now.millisecondsSinceEpoch + 2000 : null,
          'answer_by': null,
          'ask_at': 0,
        },
      };
      final h = await _pumpBoard(
        tester,
        initial: view(1, false),
        now: () => now,
      );
      Rect rect() => tester.getRect(find.byKey(const Key('corner-pods-board')));
      final original = rect();
      h.source.emit(_view(view(2, true)));
      await _pump(tester);
      expect(rect(), original);
      now = now.add(const Duration(seconds: 3));
      await tester.pump(const Duration(seconds: 2));
      await tester.pump();
      expect(find.text('Wait 5 more minutes'), findsOneWidget);
      expect(rect(), original);
      h.source.emit(_view(view(3, false)));
      await _pump(tester);
      expect(rect(), original);
      await tester.pumpWidget(const SizedBox());
    });
  }
  for (final width in [320, 390, 640]) {
    testWidgets(
      'paused table blocks auto-moves and offers choices at zero, $width',
      (tester) async {
        await tester.binding.setSurfaceSize(
          Size(
            width.toDouble(),
            width == 640
                ? 320
                : width == 320
                ? 568
                : 844,
          ),
        );
        addTearDown(() => tester.binding.setSurfaceSize(null));
        tester.platformDispatcher.textScaleFactorTestValue = width != 390
            ? 2
            : 1;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        var now = DateTime.parse(_ts(59));
        final initial = {
          ..._stateWire(current: 0, phase: 'awaiting_move', roll: 1, second: 1),
          'your_seat': 0,
          'friend_table_id': 'table',
          'friend_controls': {
            'revision': 3,
            'electorate': 2,
            'away': [1],
            'bots': [],
            'votes': [],
            'until': now.millisecondsSinceEpoch + 2000,
            'answer_by': null,
            'ask_at': 0,
          },
        };
        final h = await _pumpBoard(
          tester,
          initial: initial,
          autoMove: true,
          now: () => now,
        );
        expect(find.text('Bring in a bot'), findsOneWidget);
        const gold = Color(0xffffc93c);
        Material surface(String label) => tester.widget<Material>(
          find
              .ancestor(of: find.text(label), matching: find.byType(Material))
              .first,
        );
        expect(surface('Bring in a bot').color, gold);
        expect(find.text('Wait 5 more minutes'), findsNothing);
        now = now.add(const Duration(seconds: 3));
        await tester.pump(const Duration(seconds: 3));
        await tester.pump();
        expect(find.text('Wait 5 more minutes'), findsOneWidget);
        expect(find.text('End game'), findsOneWidget);
        expect(
          (surface('Bring in a bot').shape! as OutlinedBorder).side.color,
          gold,
        );
        expect(
          (surface('End game').shape! as OutlinedBorder).side.color,
          const Color(0xffff9494),
        );
        expect(h.transport.commandCount, 0);
        h.transport.handler = (_) async => _apiError('ludo_wrong_phase', 409);
        await tester.ensureVisible(find.text('End game'));
        await tester.pump();
        expect(find.text('End game').hitTestable(), findsOneWidget);
        await tester.ensureVisible(find.text('Bring in a bot'));
        await tester.pump();
        await tester.tap(find.text('Bring in a bot'));
        await _pump(tester);
        expect(h.transport.requests.last.body, {
          'action': 'bot',
          'revision': 2,
          'seat': 1,
        });
        await tester.pumpWidget(const SizedBox());
      },
    );
  }
  for (final size in [
    const Size(320, 568),
    const Size(640, 320),
    const Size(390, 844),
  ]) {
    testWidgets('restarted owner deliberately returns at $size', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(size);
      addTearDown(() => tester.binding.setSurfaceSize(null));
      tester.platformDispatcher.textScaleFactorTestValue = size.width == 320
          ? 2
          : 1;
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      final initial = _stateWire(current: 1, phase: 'awaiting_roll', second: 1)
        ..['your_seat'] = 0
        ..['can_reclaim_seat'] = true;
      final h = await _pumpBoard(tester, initial: initial, emitBaseline: false);
      expect(find.text('A bot is playing for you'), findsOneWidget);
      expect(h.transport.commandCount, 0);
      final normal = {
        ...initial,
        'updated_at': _ts(2),
        'can_reclaim_seat': false,
      };
      h.source.refreshView = _view(normal);
      h.transport.handler = (_) async => _commandOk(normal);
      await tester.tap(find.text('Take my seat back'));
      await _pump(tester);
      expect(h.transport.requests.single.body['type'], 'reclaim_seat');
      expect(find.text('Take my seat back'), findsNothing);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    });
  }

  testWidgets(
    'a public frame cannot hide a takeover or let auto-move reclaim it',
    (tester) async {
      final initial =
          _stateWire(current: 0, phase: 'awaiting_move', second: 1, roll: 1)
            ..['your_seat'] = 0
            ..['can_reclaim_seat'] = true;
      final h = await _pumpBoard(tester, initial: initial, autoMove: true);
      h.source.emit(
        _view(
          _stateWire(current: 0, phase: 'awaiting_move', second: 2, roll: 1),
        ),
      );
      await _pump(tester);
      await tester.pump(const Duration(seconds: 1));
      expect(h.transport.commandCount, 0);
      h.transport.handler = (_) async => _apiError('ludo_invalid_command', 422);
      h.source.refreshView = _view({...initial, 'updated_at': _ts(3)});
      await tester.tap(find.text('Take my seat back'));
      await _pump(tester);
      expect(
        find.textContaining("Couldn't take your seat back"),
        findsOneWidget,
      );
      expect(find.text('Take my seat back'), findsOneWidget);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets(
    'a local timeout on the relay checks private state without sending a command',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );
      final next = _stateWire(current: 1, phase: 'awaiting_roll', second: 2);
      final events = [
        _event('turn_timed_out', 0, {'seat': 0}),
      ];
      h.source.refreshView = _view({
        ...next,
        'your_seat': 0,
        'can_reclaim_seat': true,
      }, events: events);
      h.source.emit(_view(next, events: events));
      await _pump(tester);
      expect(h.source.refreshCount, 1);
      expect(h.transport.commandCount, 0);
      expect(find.text('Take my seat back'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets(
    'a shared frame hides the return button as soon as the owner places',
    (tester) async {
      final initial = _stateWire(current: 0, phase: 'awaiting_roll', second: 1)
        ..['your_seat'] = 0
        ..['can_reclaim_seat'] = true;
      final h = await _pumpBoard(tester, initial: initial);
      expect(find.text('Take my seat back'), findsOneWidget);
      h.source.emit(
        _view(
          _stateWire(
            current: 1,
            phase: 'awaiting_roll',
            second: 2,
            winnerOrder: const [0],
          ),
        ),
      );
      await _pump(tester);
      expect(find.text('Take my seat back'), findsNothing);
      expect(find.byType(GameBoardScreen), findsOneWidget);
      expect(h.source.refreshCount, 0);
      await tester.pumpWidget(const SizedBox());
    },
  );

  tearDown(() => ludoAutomationEnabledOverride = null);

  testWidgets('centre die: my roll starts at the pad, the remote seat\'s at '
      'its pod', (tester) async {
    final h = await _pumpBoard(
      tester,
      initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
      reducedMotion: false,
    );
    final die = find.byKey(const Key('centre-die'));
    expect(die, findsNothing);

    // The opponent rolls.
    h.source.emit(
      _view(
        _stateWire(current: 0, phase: 'awaiting_roll', second: 2),
        events: [_dice(0, 1, 3)],
      ),
    );
    await tester.pump();
    await tester.pump();
    expect(tester.widget<LudoRollingDie>(die).face, 3);
    final pod = find.byKey(const ValueKey('seat-pod-topRight'));
    expect(
      (tester.getCenter(die) - tester.getCenter(pod)).distance,
      lessThan(3),
    );
    await _pump(tester, ms: 2400);

    // My own roll, from the pad I tapped.
    final rolled = _stateWire(
      current: 0,
      phase: 'awaiting_move',
      second: 3,
      roll: 4,
    );
    h.transport.handler = (_) async => _commandOk(rolled);
    h.source.refreshView = _view(rolled, events: [_dice(1, 0, 4)]);
    final pad = tester.getCenter(find.byType(DiceZone));
    await tester.tap(find.byType(DiceZone));
    for (var i = 0; i < 5; i++) {
      await tester.pump();
      if (tester.widget<LudoRollingDie>(die).face == 4) break;
    }
    expect(tester.widget<LudoRollingDie>(die).face, 4);
    expect((tester.getCenter(die) - pad).distance, lessThan(3));
    await _pump(tester, ms: 2400);
    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('local roll -> move -> opponent turn: each server transition is '
      'rendered, the local seat acts only on its own turn', (tester) async {
    final h = await _pumpBoard(
      tester,
      initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
    );
    expect(_diceEnabled(tester), isTrue);

    // 1) Roll. The server (not a local RNG) decides it is a 4.
    final rolled = _stateWire(
      current: 0,
      phase: 'awaiting_move',
      second: 2,
      roll: 4,
    );
    h.transport.handler = (_) async => _commandOk(rolled);
    h.source.refreshView = _view(rolled, events: [_dice(0, 0, 4)]);
    await tester.tap(find.byType(DiceZone));
    await _pump(tester);

    expect(h.transport.requests.single.key, _commandsKey);
    expect(
      h.transport.requests.single.body['idempotency_key'],
      isA<String>().having((k) => k, 'non-empty', isNotEmpty),
    );
    expect(h.transport.requests.single.body['type'], 'roll_dice');
    expect(h.transport.requests.single.body['match_id'], 'match-1');
    expect(h.source.refreshCount, 1);
    expect(_game(tester).matchState!.currentRoll, 4);
    expect(_game(tester).dice.displayFace, 4);
    // Rolled: dice is locked and token 0 (the only legal one) is live.
    expect(_diceEnabled(tester), isFalse);

    // 2) Move token 0 via its overlay.
    final moved = _stateWire(
      current: 1,
      phase: 'awaiting_roll',
      second: 3,
      red: const [14, -1, -1, -1],
    );
    h.transport.handler = (_) async => _commandOk(moved);
    h.source.refreshView = _view(
      moved,
      events: [_dice(0, 0, 4), _moved(1, 0, 0, 10, 14)],
    );
    await tester.tap(_tokenHit('red', 0));
    await _pump(tester);

    expect(h.transport.requests.last.body['type'], 'move_token');
    expect(h.transport.requests.last.body['token_id'], 0);
    final redZero = _game(tester).tokens
        .firstWhere((t) => t.color == LudoColor.red && t.tokenId == 0);
    final expected = LudoGame.placementsFor(
      ludoEngineStateFromWire(wire.LudoMatchState.fromWire(moved)),
    ).firstWhere((p) => p.color == LudoColor.red && p.tokenId == 0).cell;
    expect(redZero.currentCell, expected);
    // Opponent's turn now: nothing for the local seat to do.
    expect(_diceEnabled(tester), isFalse);

    // 3) The opponent rolls a 6 (pushed via the stream, not by us).
    final theirRoll = _stateWire(
      current: 1,
      phase: 'awaiting_move',
      second: 4,
      roll: 6,
      red: const [14, -1, -1, -1],
    );
    h.source.emit(_view(theirRoll, events: [_dice(2, 1, 6)]));
    await _pump(tester);
    expect(_game(tester).dice.displayFace, 6);
    expect(_diceEnabled(tester), isFalse);
    expect(h.transport.commandCount, 2, reason: 'no command for their turn');

    // 4) ...and moves a token out of the yard.
    final theirMove = _stateWire(
      current: 1,
      phase: 'awaiting_roll',
      second: 5,
      red: const [14, -1, -1, -1],
      yellow: const [0, -1, -1, -1],
    );
    h.source.emit(
      _view(theirMove, events: [_dice(2, 1, 6), _moved(3, 1, 0, -1, 0)]),
    );
    await _pump(tester);
    final yellowZero = _game(tester).tokens
        .firstWhere((t) => t.color == LudoColor.yellow && t.tokenId == 0);
    expect(
      yellowZero.currentCell,
      LudoGame.placementsFor(
        ludoEngineStateFromWire(wire.LudoMatchState.fromWire(theirMove)),
      ).firstWhere((p) => p.color == LudoColor.yellow && p.tokenId == 0).cell,
    );
  });

  testWidgets(
    'a remote seat\'s roll animates through the dice tumble (not a snap)',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
        reducedMotion: false,
      );
      h.source.emit(
        _view(
          _stateWire(current: 1, phase: 'awaiting_move', second: 2, roll: 5),
          events: [_dice(0, 1, 5)],
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 40));
      expect(_game(tester).dice.isRolling, isTrue);
      await _pump(tester, ms: 2000);
      expect(_game(tester).dice.displayFace, 5);
    },
  );

  testWidgets('a capture event flies the victim home and the board ends on the '
      'server state', (tester) async {
    // Find a red/yellow pair of path positions sharing a non-safe shared
    // track cell, so the server "capture" is geometrically real.
    const board = LudoBoard();
    int? redPos;
    int? yellowPos;
    for (var r = 1; r < 30 && redPos == null; r++) {
      for (var y = 4; y < 30; y++) {
        final cell = board.absoluteCellOf(LudoColor.red, r);
        if (board.absoluteCellOf(LudoColor.yellow, y) == cell &&
            !board.isSafeCell(cell) &&
            board.isOnSharedTrack(LudoRuleset.classic, r) &&
            board.isOnSharedTrack(LudoRuleset.classic, y)) {
          redPos = r;
          yellowPos = y;
          break;
        }
      }
    }
    expect(redPos, isNotNull);
    final h = await _pumpBoard(
      tester,
      initial: _stateWire(
        current: 1,
        phase: 'awaiting_move',
        second: 1,
        roll: 3,
        red: [redPos!, -1, -1, -1],
        yellow: [yellowPos! - 3, -1, -1, -1],
      ),
      reducedMotion: false,
    );
    final after = _stateWire(
      current: 1,
      phase: 'awaiting_roll',
      second: 2,
      red: const [-1, -1, -1, -1],
      yellow: [yellowPos, -1, -1, -1],
    );
    h.source.emit(
      _view(
        after,
        events: [
          _moved(0, 1, 0, yellowPos - 3, yellowPos),
          _event('token_captured', 1, {
            'seat': 1,
            'token_id': 0,
            'captured_seat': 0,
            'captured_token_id': 0,
          }),
        ],
      ),
    );
    // The capture effect runs (a snap would spawn no burst at all).
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 50));
    expect(
      _game(tester).children.whereType<LudoCaptureBurstComponent>(),
      isNotEmpty,
    );
    await _pump(tester, ms: 1500);
    final redZero = _game(tester).tokens
        .firstWhere((t) => t.color == LudoColor.red && t.tokenId == 0);
    expect(redZero.currentCell, ludoYardSlotGrid(LudoColor.red, 0));
  });

  testWidgets(
    'a gap in the 20-event window snaps to the final state instead of a '
    'partial replay',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
        reducedMotion: false,
      );
      // Baseline watermark is -1 (no events yet). A view whose lowest new
      // sequence is 5 missed events 0-4.
      h.source.emit(
        _view(
          _stateWire(
            current: 0,
            phase: 'awaiting_roll',
            second: 9,
            yellow: const [3, -1, -1, -1],
          ),
          events: [_dice(5, 1, 3), _moved(6, 1, 0, 0, 3)],
        ),
      );
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 40));
      expect(_game(tester).dice.isRolling, isFalse);
      expect(
        _game(tester).tokens.any((t) => t.isAnimating),
        isFalse,
        reason: 'snap, not a hop',
      );
      expect(_game(tester).matchState!.currentPlayerIndex, 0);
    },
  );

  testWidgets(
    'the same view delivered by the stream and by refresh() applies once '
    'and never replays its dice event',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );
      h.source.emitOnRefresh = true;
      final rolled = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 2,
        roll: 4,
      );
      h.transport.handler = (_) async => _commandOk(rolled);
      h.source.refreshView = _view(rolled, events: [_dice(0, 0, 4)]);
      await tester.tap(find.byType(DiceZone));
      await _pump(tester);
      // A lagging Firestore re-delivery of the very same view.
      h.source.emit(h.source.refreshView!);
      await _pump(tester);
      expect(_game(tester).dice.displayFace, 4);
      expect(h.transport.commandCount, 1);
    },
  );

  testWidgets('illegal/stale command (409): resync, short notice, and the next '
      'attempt uses a fresh idempotency key', (tester) async {
    final h = await _pumpBoard(
      tester,
      initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
    );
    // While we were about to roll, the server moved on (our turn timed
    // out): it is the opponent's turn.
    final moved = _stateWire(current: 1, phase: 'awaiting_roll', second: 4);
    h.transport.handler = (_) async => _apiError('ludo_wrong_turn', 409);
    h.source.refreshView = _view(moved, events: [_dice(0, 0, 2)]);

    await tester.tap(find.byType(DiceZone));
    await _pump(tester);

    expect(h.transport.commandCount, 1);
    expect(h.source.refreshCount, 1, reason: 'a 409 resyncs');
    expect(_game(tester).matchState!.currentPlayerIndex, 1);
    expect(find.byKey(const Key('online-command-notice')), findsOneWidget);
    expect(find.byType(LudoReconnectingBanner), findsNothing);
    final firstKey = h.transport.requests.single.body['idempotency_key'];
    // The notice is short-lived and non-blocking.
    await _pump(tester, ms: 2500);
    expect(find.byKey(const Key('online-command-notice')), findsNothing);

    // Back to our turn; the stale attempt must not be replayed.
    h.source.emit(
      _view(_stateWire(current: 0, phase: 'awaiting_roll', second: 6)),
    );
    await _pump(tester);
    final rolled = _stateWire(
      current: 0,
      phase: 'awaiting_move',
      second: 7,
      roll: 3,
    );
    h.transport.handler = (_) async => _commandOk(rolled);
    h.source.refreshView = _view(rolled, events: [_dice(0, 0, 3)]);
    await tester.tap(find.byType(DiceZone));
    await _pump(tester);

    expect(h.transport.commandCount, 2);
    expect(h.transport.requests.last.body['idempotency_key'], isNot(firstKey));
  });

  testWidgets(
    '422 illegal move is handled like a stale command (notice + resync)',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(
          current: 0,
          phase: 'awaiting_move',
          second: 1,
          roll: 4,
        ),
      );
      h.transport.handler = (_) async => _apiError('ludo_illegal_move', 422);
      h.source.refreshView = _view(
        _stateWire(current: 0, phase: 'awaiting_move', second: 2, roll: 4),
      );
      await tester.tap(_tokenHit('red', 0));
      await _pump(tester);
      expect(h.source.refreshCount, 1);
      expect(find.byKey(const Key('online-command-notice')), findsOneWidget);
    },
  );

  testWidgets(
    'network error: reconnect banner stays up, the board resyncs, and a '
    'retry of the same attempt reuses its idempotency key',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );
      h.transport.handler = (_) async =>
          throw const LudoTransportException('Request timed out');
      h.source.refreshError = const LudoTransportException('offline');

      await tester.tap(find.byType(DiceZone));
      await _pump(tester);
      expect(find.byType(LudoReconnectingBanner), findsOneWidget);
      expect(h.source.refreshCount, 1, reason: 'resync was attempted');
      expect(find.byKey(const Key('online-command-notice')), findsNothing);
      // Input is released so the player can retry.
      expect(_diceEnabled(tester), isTrue);

      final rolled = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 2,
        roll: 2,
      );
      h.transport.handler = (_) async => _commandOk(rolled);
      h.source.refreshError = null;
      h.source.refreshView = _view(rolled, events: [_dice(0, 0, 2)]);
      await tester.tap(find.byType(DiceZone));
      await _pump(tester);

      expect(h.transport.commandCount, 2);
      expect(
        h.transport.requests[1].body['idempotency_key'],
        h.transport.requests[0].body['idempotency_key'],
        reason: 'an unknown-outcome retry must replay the same key',
      );
      expect(find.byType(LudoReconnectingBanner), findsNothing);
    },
  );

  testWidgets(
    'a command in flight disables roll and token input and a second tap '
    'sends nothing',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );
      final gate = Completer<LudoHttpResponse>();
      h.transport.handler = (_) => gate.future;
      await tester.tap(find.byType(DiceZone));
      await tester.pump();

      expect(_diceEnabled(tester), isFalse);
      await tester.tap(find.byType(DiceZone), warnIfMissed: false);
      await tester.pump();
      expect(h.transport.commandCount, 1);

      final rolled = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 2,
        roll: 4,
      );
      h.source.refreshView = _view(rolled, events: [_dice(0, 0, 4)]);
      gate.complete(_commandOk(rolled));
      await _pump(tester);
      expect(h.transport.commandCount, 1);
      expect(_game(tester).matchState!.currentRoll, 4);
    },
  );

  testWidgets(
    'one tap on a legal token sends exactly one move_token whether it hits '
    'the overlay or the Flame token',
    (tester) async {
      final awaitingMove = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 1,
        roll: 4,
      );
      Future<void> scenario(
        Future<void> Function(WidgetTester, _Harness) tap,
      ) async {
        final h = await _pumpBoard(tester, initial: awaitingMove);
        final gate = Completer<LudoHttpResponse>();
        h.transport.handler = (_) => gate.future;
        await tap(tester, h);
        await tester.pump();
        expect(h.transport.commandCount, 1);
        final done = _stateWire(
          current: 1,
          phase: 'awaiting_roll',
          second: 2,
          red: const [14, -1, -1, -1],
        );
        h.source.refreshView = _view(done, events: [_moved(0, 0, 0, 10, 14)]);
        gate.complete(_commandOk(done));
        await _pump(tester);
        expect(h.transport.commandCount, 1);
        await tester.pumpWidget(const SizedBox());
      }

      // Overlay only.
      await scenario((tester, h) => tester.tap(_tokenHit('red', 0)));
      // Flame token only.
      await scenario((tester, h) async {
        _game(tester).tokens
            .firstWhere((t) => t.color == LudoColor.red && t.tokenId == 0)
            .onTap
            ?.call(LudoColor.red, 0);
      });
      // Both in the same tick (the overlay's handler runs first, then the
      // canvas token's).
      await scenario((tester, h) async {
        final overlay = tester.getCenter(_tokenHit('red', 0));
        final gesture = await tester.startGesture(overlay);
        _game(tester).tokens
            .firstWhere((t) => t.color == LudoColor.red && t.tokenId == 0)
            .onTap
            ?.call(LudoColor.red, 0);
        await gesture.up();
      });
    },
  );

  testWidgets(
    'auto-move: a lone legal token is moved for the local seat with exactly '
    'one move_token, and nothing more after the server answers',
    (tester) async {
      final awaitingMove = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 1,
        roll: 4,
      );
      final h = await _pumpBoard(tester, initial: awaitingMove, autoMove: true);
      final gate = Completer<LudoHttpResponse>();
      h.transport.handler = (_) => gate.future;
      // No tap: the auto-move fires after its short delay.
      await _pump(tester, ms: 800);
      expect(h.transport.commandCount, 1);
      final command = h.transport.requests.lastWhere(
        (r) => r.key == _commandsKey,
      );
      expect(command.body['type'], 'move_token');
      expect(command.body['token_id'], 0);
      final done = _stateWire(
        current: 1,
        phase: 'awaiting_roll',
        second: 2,
        red: const [14, -1, -1, -1],
      );
      h.source.refreshView = _view(done, events: [_moved(0, 0, 0, 10, 14)]);
      gate.complete(_commandOk(done));
      await _pump(tester, ms: 1500);
      expect(h.transport.commandCount, 1);
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets(
    'tapping a token that is not a legal move (or an opponent\'s) sends '
    'nothing',
    (tester) async {
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(
          current: 0,
          phase: 'awaiting_move',
          second: 1,
          roll: 4,
        ),
      );
      h.transport.handler = (_) async => throw StateError('must not send');
      // Token 1 is in the yard: a 4 can't release it.
      _game(tester).onTokenTap?.call(LudoColor.red, 1);
      _game(tester).onTokenTap?.call(LudoColor.yellow, 0);
      await tester.tap(_tokenHit('red', 1), warnIfMissed: false);
      await _pump(tester);
      expect(h.transport.requests, isEmpty);
    },
  );

  testWidgets(
    'the turn ring follows the server deadline (never a local 30s timer, '
    'even after the local seat acts) and ticks every second',
    (tester) async {
      var now = DateTime.utc(2026, 1, 1, 0, 0, 0);
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(
          current: 0,
          phase: 'awaiting_roll',
          second: 1,
          deadline: '2026-01-01T00:00:20.000Z',
        ),
        now: () => now,
      );
      double ring() =>
          tester
              .widget<CircularProgressIndicator>(
                find.byType(CircularProgressIndicator),
              )
              .value ??
          -1;
      expect(ring(), closeTo(20 / 30, 0.01));

      // One second later the ring has advanced without any state update.
      now = DateTime.utc(2026, 1, 1, 0, 0, 5);
      await tester.pump(const Duration(seconds: 1));
      expect(ring(), closeTo(15 / 30, 0.01));

      // Acting locally must not re-arm a local 30s deadline: the roll is
      // sent, and until the server publishes a new deadline the ring still
      // reflects the old one.
      final gate = Completer<LudoHttpResponse>();
      h.transport.handler = (_) => gate.future;
      await tester.tap(find.byType(DiceZone));
      await tester.pump(const Duration(seconds: 1));
      expect(ring(), closeTo(15 / 30, 0.05));
      final rolled = _stateWire(
        current: 0,
        phase: 'awaiting_move',
        second: 2,
        roll: 4,
        deadline: '2026-01-01T00:00:35.000Z',
      );
      h.source.refreshView = _view(rolled, events: [_dice(0, 0, 4)]);
      gate.complete(_commandOk(rolled));
      await _pump(tester);
      expect(ring(), closeTo(30 / 30, 0.01));
    },
  );

  testWidgets('a finished server state navigates to results once', (
    tester,
  ) async {
    final h = await _pumpBoard(
      tester,
      initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
    );
    final finished = _stateWire(
      current: 1,
      phase: 'finished',
      second: 9,
      winnerOrder: const [1, 0],
    );
    h.source.emit(
      _view(
        finished,
        events: [
          _event('match_finished', 0, {
            'winner_order': [1, 0],
          }),
        ],
      ),
    );
    await _pump(tester, ms: 1000);
    expect(find.byType(GameBoardScreen), findsNothing);
  });

  group('automation contract', () {
    testWidgets('non-release: identifiers, labels and enabled flags', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      final h = await _pumpBoard(
        tester,
        initial: _stateWire(
          current: 0,
          phase: 'awaiting_move',
          second: 1,
          roll: 4,
        ),
      );
      await _pump(tester);

      expect(_semantics(tester, 'ludo-roll-dice').label, contains('Roll dice'));
      expect(_semantics(tester, 'ludo-roll-dice').enabled, isFalse);
      expect(_semantics(tester, 'ludo-match-id').label, 'match-1');
      expect(_semantics(tester, 'ludo-local-seat').label, 'red');
      final legal = _semantics(tester, 'ludo-token-red-0');
      expect(legal.label, 'Token red 0');
      expect(legal.enabled, isTrue);
      expect(_semantics(tester, 'ludo-token-red-1').enabled, isFalse);
      expect(_semantics(tester, 'ludo-token-yellow-0').enabled, isFalse);
      // Every token of both seats has a target.
      for (final color in ['red', 'yellow']) {
        for (var id = 0; id < 4; id++) {
          expect(
            find.bySemanticsIdentifier('ludo-token-$color-$id'),
            findsOneWidget,
          );
        }
      }

      // Pressing the semantic node (what an accessibility "activate" does)
      // sends the move.
      h.transport.handler = (_) async => _commandOk(
        _stateWire(
          current: 1,
          phase: 'awaiting_roll',
          second: 2,
          red: const [14, -1, -1, -1],
        ),
      );
      h.source.refreshView = _view(
        _stateWire(
          current: 1,
          phase: 'awaiting_roll',
          second: 2,
          red: const [14, -1, -1, -1],
        ),
        events: [_moved(0, 0, 0, 10, 14)],
      );
      tester.semantics.tap(find.semantics.byLabel('Token red 0'));
      await _pump(tester);
      expect(h.transport.commandCount, 1);
      expect(h.transport.requests.single.body['token_id'], 0);
      semantics.dispose();
    });

    testWidgets('the roll control is enabled only on the local seat\'s turn', (
      tester,
    ) async {
      final semantics = tester.ensureSemantics();
      await _pumpBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );
      expect(_semantics(tester, 'ludo-roll-dice').enabled, isTrue);
      semantics.dispose();

      final again = tester.ensureSemantics();
      await tester.pumpWidget(const SizedBox());
      await _pumpBoard(
        tester,
        initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
      );
      expect(_semantics(tester, 'ludo-roll-dice').enabled, isFalse);
      again.dispose();
    });

    testWidgets('release behavior: no automation node of any kind', (
      tester,
    ) async {
      ludoAutomationEnabledOverride = false;
      final semantics = tester.ensureSemantics();
      await _pumpBoard(
        tester,
        initial: _stateWire(
          current: 0,
          phase: 'awaiting_move',
          second: 1,
          roll: 4,
        ),
      );
      for (final id in [
        'ludo-roll-dice',
        'ludo-match-id',
        'ludo-local-seat',
        'ludo-token-red-0',
      ]) {
        expect(find.bySemanticsIdentifier(id), findsNothing, reason: id);
      }
      expect(find.byKey(const ValueKey('token-hit-red-0')), findsNothing);
      semantics.dispose();
    });
  });

  group('Quit from an online match', () {
    Map<String, Object?> opening() =>
        _stateWire(current: 0, phase: 'awaiting_roll', second: 1);
    Map<String, Object?> forfeited() => _stateWire(
      current: 1,
      phase: 'finished',
      second: 3,
      winnerOrder: const [1, 0],
    );
    const pendingNotice = Key('surrender-pending-notice');
    const overlay = Key('leaving-match-overlay');

    /// Past every background retry, so no timer outlives the test.
    Future<void> drainRetries(WidgetTester tester) async {
      await tester.pump(const Duration(seconds: 90));
      await _pump(tester);
    }

    testWidgets('the board stays until the server has the surrender, then '
        'pops to the lobby without showing results', (tester) async {
      final board = await _pumpPushedBoard(tester, initial: opening());
      var didPop = false;
      unawaited(board.popped.then((_) => didPop = true));
      final reply = Completer<LudoHttpResponse>();
      board.harness.transport.handler = (_) => reply.future;

      await _tapQuit(tester);

      expect(board.harness.transport.requests.single.body['type'], 'surrender');
      expect(didPop, isFalse, reason: 'not left before the send finished');
      expect(find.byKey(overlay), findsOneWidget);

      // The poll that reports our own forfeit arrives first.
      board.harness.source.emit(_view(forfeited()));
      await _pump(tester);
      expect(find.byType(ResultsScreen), findsNothing);

      reply.complete(_commandOk(forfeited()));
      await _pump(tester, ms: 800);

      expect(didPop, isTrue);
      expect(find.text('lobby'), findsOneWidget);
      expect(find.byType(ResultsScreen), findsNothing);
      expect(find.byKey(pendingNotice), findsNothing);
      expect(board.harness.transport.commandCount, 1);
    });

    testWidgets("surrenders (never claim_timeout) on an opponent's expired "
        'turn', (tester) async {
      final board = await _pumpPushedBoard(
        tester,
        initial: _stateWire(
          current: 1,
          phase: 'awaiting_roll',
          second: 1,
          deadline: _t0,
        ),
      );
      board.harness.transport.handler = (_) async => _commandOk(forfeited());

      await _tapQuit(tester);

      expect(board.harness.transport.requests.single.body['type'], 'surrender');
      expect(find.text('lobby'), findsOneWidget);
    });

    for (final (name, status, code) in [
      ('the match is over', 409, 'ludo_wrong_phase'),
      ('the match is gone', 404, 'ludo_match_not_found'),
    ]) {
      testWidgets('leaves quietly when $name', (tester) async {
        final board = await _pumpPushedBoard(tester, initial: opening());
        board.harness.transport.handler = (_) async => _apiError(code, status);

        await _tapQuit(tester);

        expect(find.text('lobby'), findsOneWidget);
        expect(find.byKey(pendingNotice), findsNothing);
        expect(board.harness.transport.commandCount, 1);
      });
    }

    for (final (name, handler)
        in <(String, Future<LudoHttpResponse> Function(Map<String, Object?>))>[
          ('a 503', (_) async => _apiError('ludo_internal', 503)),
          (
            'a transport failure',
            (_) async => throw const LudoTransportException('refused'),
          ),
        ]) {
      testWidgets('$name still lets the player leave, says so, and retries '
          'the same surrender', (tester) async {
        final board = await _pumpPushedBoard(tester, initial: opening());
        board.harness.transport.handler = handler;

        await _tapQuit(tester);

        expect(find.text('lobby'), findsOneWidget);
        expect(find.byType(GameBoardScreen), findsNothing);
        expect(find.byKey(pendingNotice), findsOneWidget);

        board.harness.transport.handler = (_) async => _commandOk(forfeited());
        await drainRetries(tester);

        expect(board.harness.transport.commandCount, 2);
        expect(
          board.harness.transport.requests
              .map((r) => r.body['idempotency_key'])
              .toSet(),
          hasLength(1),
        );
      });
    }

    testWidgets('a hanging send releases the player after the timeout', (
      tester,
    ) async {
      final board = await _pumpPushedBoard(tester, initial: opening());
      final hang = Completer<LudoHttpResponse>();
      board.harness.transport.handler = (_) => hang.future;

      await _tapQuit(tester);
      expect(find.byType(GameBoardScreen), findsOneWidget);

      await tester.pump(ludoSurrenderTimeout);
      await _pump(tester, ms: 800);

      expect(find.text('lobby'), findsOneWidget);
      expect(find.byKey(pendingNotice), findsOneWidget);
      hang.complete(_commandOk(forfeited()));
      await drainRetries(tester);
      expect(find.text('lobby'), findsOneWidget);
    });

    testWidgets('the pause dialog says quitting forfeits the match', (
      tester,
    ) async {
      await _pumpPushedBoard(tester, initial: opening());

      await tester.tap(find.byKey(const Key('game-board-menu-button')));
      await _pump(tester, ms: 600);

      expect(find.text(ludoQuitForfeitWarning), findsOneWidget);
    });

    testWidgets('system back asks through the pause dialog instead of '
        'abandoning the match', (tester) async {
      final board = await _pumpPushedBoard(tester, initial: opening());
      var didPop = false;
      unawaited(board.popped.then((_) => didPop = true));
      board.harness.transport.handler = (_) async => _commandOk(forfeited());

      await tester.binding.handlePopRoute();
      await _pump(tester, ms: 600);

      expect(didPop, isFalse);
      expect(find.byType(PauseQuitDialog), findsOneWidget);
      expect(board.harness.transport.commandCount, 0);

      // Back again only closes the dialog.
      await tester.binding.handlePopRoute();
      await _pump(tester, ms: 600);
      expect(find.byType(PauseQuitDialog), findsNothing);
      expect(find.byType(GameBoardScreen), findsOneWidget);
    });
  });

  group('another player leaving an online match', () {
    Map<String, Object?> left(int seq) =>
        _event('seat_forfeited', seq, {'seat': 1});

    testWidgets('the remaining player is taken to the results and told why', (
      tester,
    ) async {
      final board = await _pumpPushedBoard(
        tester,
        initial: _stateWire(current: 0, phase: 'awaiting_roll', second: 1),
      );

      board.harness.source.emit(
        _view(
          _stateWire(
            current: 0,
            phase: 'finished',
            second: 3,
            winnerOrder: const [0, 1],
          ),
          events: [left(0)],
        ),
      );
      await _pump(tester, ms: 800);

      expect(find.byType(ResultsScreen), findsOneWidget);
      expect(
        find.text('${_identities[1].name} left the match'),
        findsOneWidget,
      );
    });

    testWidgets('a match that plays on shows a notice once', (tester) async {
      final board = await _pumpPushedBoard(
        tester,
        initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
      );
      final notice = find.text('${_identities[1].name} left the match');

      board.harness.source.emit(
        _view(
          _stateWire(current: 0, phase: 'awaiting_roll', second: 2),
          events: [left(0)],
        ),
      );
      await _pump(tester);
      expect(notice, findsOneWidget);
      expect(find.byType(GameBoardScreen), findsOneWidget);

      await _pump(tester, ms: 2500);
      board.harness.source.emit(
        _view(
          _stateWire(current: 0, phase: 'awaiting_roll', second: 4),
          events: [left(0), left(1)],
        ),
      );
      await _pump(tester);
      expect(notice, findsNothing);
    });
  });

  group('a match the server ended without the engine finishing', () {
    for (final status in ['abandoned', 'finished']) {
      testWidgets('status $status leaves the board with a notice', (
        tester,
      ) async {
        final board = await _pumpPushedBoard(
          tester,
          initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
        );
        var didPop = false;
        unawaited(board.popped.then((_) => didPop = true));

        board.harness.source.emit(
          _view(
            _stateWire(
              current: 1,
              phase: 'awaiting_roll',
              second: 2,
              status: status,
            ),
          ),
        );
        await _pump(tester, ms: 800);

        expect(didPop, isTrue);
        expect(find.byType(GameBoardScreen), findsNothing);
        expect(find.byType(ResultsScreen), findsNothing);
        expect(find.text('lobby'), findsOneWidget);
        expect(find.text('This match has ended'), findsOneWidget);
        await _pump(tester, ms: 3500);
      });
    }
  });

  group('a match the server keeps answering 403/404 for', () {
    testWidgets('shows a Leave match pill that exits the board', (
      tester,
    ) async {
      final board = await _pumpPushedBoard(
        tester,
        initial: _stateWire(current: 1, phase: 'awaiting_roll', second: 1),
      );
      var didPop = false;
      unawaited(board.popped.then((_) => didPop = true));
      expect(find.byKey(const Key('match-unavailable-pill')), findsNothing);

      board.harness.source.reportPermanentFailure();
      await _pump(tester);

      expect(find.byKey(const Key('match-unavailable-pill')), findsOneWidget);
      await tester.tap(find.byKey(const Key('match-unavailable-leave-button')));
      await _pump(tester, ms: 800);

      expect(didPop, isTrue);
      expect(find.text('lobby'), findsOneWidget);
    });
  });
}
