import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/widgets/ludo_turn_countdown.dart';

/// A clock the test moves by hand; [reads] counts how often it is asked, so
/// a test can prove a timer stopped (no more reads) without waiting.
class _Clock {
  _Clock(this.now);

  DateTime now;
  int reads = 0;

  DateTime call() {
    reads++;
    return now;
  }

  void advance(Duration by) => now = now.add(by);
}

final _t0 = DateTime(2030, 1, 1, 12);

Widget _host({
  required DateTime? deadline,
  required _Clock clock,
  bool active = true,
  bool reducedMotion = false,
  bool announce = false,
  Widget? leaf,
  ValueChanged<LudoCountdownSnapshot>? onSnapshot,
}) {
  return MaterialApp(
    home: Scaffold(
      body: Center(
        child: LudoTurnCountdown(
          deadline: deadline,
          active: active,
          clock: clock.call,
          reducedMotion: reducedMotion,
          announce: announce,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const LudoSecondsChip(key: Key('chip')),
              const LudoCountdownRing(key: Key('ring'), size: 40),
              LudoCountdownBuilder(
                builder: (context, snapshot) {
                  onSnapshot?.call(snapshot);
                  return Text(
                    'level ${snapshot.level.name}',
                    key: const Key('level'),
                  );
                },
              ),
              ?leaf,
            ],
          ),
        ),
      ),
    ),
  );
}

String _chipText(WidgetTester tester) => tester
    .widget<Text>(
      find.descendant(
        of: find.byKey(const Key('chip')),
        matching: find.byType(Text),
      ),
    )
    .data!;

Color _ringColor(WidgetTester tester) => tester
    .widget<CircularProgressIndicator>(find.byType(CircularProgressIndicator))
    .color!;

void main() {
  group('LudoCountdownSnapshot.measure', () {
    LudoCountdownSnapshot at(int seconds) => LudoCountdownSnapshot.measure(
      deadline: _t0.add(Duration(seconds: seconds)),
      turnDuration: const Duration(seconds: 30),
      now: _t0,
    );

    test('gold above 10 s, amber from 10 s, red from 5 s', () {
      expect(at(30).level, LudoCountdownLevel.calm);
      expect(at(11).level, LudoCountdownLevel.calm);
      expect(at(10).level, LudoCountdownLevel.warn);
      expect(at(6).level, LudoCountdownLevel.warn);
      expect(at(5).level, LudoCountdownLevel.critical);
      expect(at(1).level, LudoCountdownLevel.critical);
      expect(at(0).level, LudoCountdownLevel.critical);
      expect(at(30).color, ludoCountdownGold);
      expect(at(10).color, ludoCountdownAmber);
      expect(at(5).color, ludoCountdownRed);
    });

    test('rounds seconds up and clamps to the turn length', () {
      final partial = LudoCountdownSnapshot.measure(
        deadline: _t0.add(const Duration(milliseconds: 9100)),
        turnDuration: const Duration(seconds: 30),
        now: _t0,
      );
      expect(partial.secondsLeft, 10);
      expect(at(500).secondsLeft, 30, reason: 'a far deadline never exceeds');
      expect(at(-4).secondsLeft, 0);
      expect(at(-4).fraction, 0);
    });
  });

  testWidgets('the chip and ring tick down and change colour', (tester) async {
    final clock = _Clock(_t0);
    await tester.pumpWidget(
      _host(deadline: _t0.add(const Duration(seconds: 12)), clock: clock),
    );
    expect(_chipText(tester), '12s');
    expect(_ringColor(tester), ludoCountdownGold);

    clock.advance(const Duration(seconds: 2));
    await tester.pump(const Duration(seconds: 1));
    expect(_chipText(tester), '10s');
    expect(_ringColor(tester), ludoCountdownAmber);

    clock.advance(const Duration(seconds: 5));
    await tester.pump(const Duration(seconds: 1));
    expect(_chipText(tester), '5s');
    expect(_ringColor(tester), ludoCountdownRed);

    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('only the leaves rebuild on a tick, not the surrounding tree', (
    tester,
  ) async {
    final clock = _Clock(_t0);
    var outerBuilds = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) {
            outerBuilds++;
            return Scaffold(
              body: LudoTurnCountdown(
                deadline: _t0.add(const Duration(seconds: 20)),
                clock: clock.call,
                child: const Column(
                  children: [
                    LudoSecondsChip(key: Key('chip')),
                    LudoCountdownRing(size: 30),
                  ],
                ),
              ),
            );
          },
        ),
      ),
    );
    final before = outerBuilds;
    for (var i = 0; i < 5; i++) {
      clock.advance(const Duration(seconds: 1));
      await tester.pump(const Duration(seconds: 1));
    }
    expect(_chipText(tester), '15s');
    expect(outerBuilds, before);

    await tester.pumpWidget(const SizedBox.shrink());
  });

  testWidgets('nothing is counted, and no clock is read, without a deadline '
      'or while the seat is inactive', (tester) async {
    final clock = _Clock(_t0);
    await tester.pumpWidget(_host(deadline: null, clock: clock));
    expect(find.byKey(const Key('chip')), findsOneWidget);
    expect(find.text('0s'), findsNothing);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    await tester.pump(const Duration(seconds: 5));
    expect(clock.reads, 0);

    await tester.pumpWidget(
      _host(
        deadline: _t0.add(const Duration(seconds: 20)),
        clock: clock,
        active: false,
      ),
    );
    await tester.pump(const Duration(seconds: 5));
    expect(clock.reads, 0);
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('the timer stops when the seat stops being active', (
    tester,
  ) async {
    final clock = _Clock(_t0);
    final deadline = _t0.add(const Duration(seconds: 20));
    await tester.pumpWidget(_host(deadline: deadline, clock: clock));
    await tester.pump(const Duration(seconds: 2));
    expect(clock.reads, greaterThan(1));

    await tester.pumpWidget(
      _host(deadline: deadline, clock: clock, active: false),
    );
    final reads = clock.reads;
    await tester.pump(const Duration(seconds: 10));
    expect(clock.reads, reads, reason: 'no tick after the seat went idle');
    expect(find.byType(CircularProgressIndicator), findsNothing);
  });

  testWidgets('the timer stops once the turn has expired', (tester) async {
    final clock = _Clock(_t0);
    await tester.pumpWidget(
      _host(deadline: _t0.add(const Duration(seconds: 2)), clock: clock),
    );
    clock.advance(const Duration(seconds: 3));
    await tester.pump(const Duration(seconds: 2));
    expect(_chipText(tester), '0s');
    final reads = clock.reads;
    await tester.pump(const Duration(seconds: 10));
    expect(clock.reads, reads);
    // Expired and static: nothing is left to settle.
    await tester.pumpAndSettle();
  });

  testWidgets('pauses in the background and re-reads the clock on resume', (
    tester,
  ) async {
    final clock = _Clock(_t0);
    await tester.pumpWidget(
      _host(deadline: _t0.add(const Duration(seconds: 25)), clock: clock),
    );
    expect(_chipText(tester), '25s');

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    await tester.pump();
    final reads = clock.reads;
    clock.advance(const Duration(seconds: 12));
    await tester.pump(const Duration(seconds: 6));
    expect(clock.reads, reads, reason: 'no ticking in the background');

    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pump();
    expect(_chipText(tester), '13s', reason: 'resume reads the clock at once');

    clock.advance(const Duration(seconds: 1));
    await tester.pump(const Duration(seconds: 1));
    expect(_chipText(tester), '12s', reason: 'and it keeps ticking');

    await tester.pumpWidget(const SizedBox.shrink());
  });

  group('pulse', () {
    Future<double> maxPulse(
      WidgetTester tester, {
      required bool reduced,
      required int seconds,
    }) async {
      var peak = 0.0;
      final clock = _Clock(_t0);
      await tester.pumpWidget(
        _host(
          deadline: _t0.add(Duration(seconds: seconds)),
          clock: clock,
          reducedMotion: reduced,
          onSnapshot: (s) => peak = s.pulse > peak ? s.pulse : peak,
        ),
      );
      for (var i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      await tester.pumpWidget(const SizedBox.shrink());
      return peak;
    }

    testWidgets('pulses only in the last five seconds with motion allowed', (
      tester,
    ) async {
      expect(
        await maxPulse(tester, reduced: false, seconds: 4),
        greaterThan(0),
      );
      expect(await maxPulse(tester, reduced: false, seconds: 8), 0);
      expect(await maxPulse(tester, reduced: false, seconds: 25), 0);
    });

    testWidgets('reduced motion changes colour only, never pulses', (
      tester,
    ) async {
      expect(await maxPulse(tester, reduced: true, seconds: 4), 0);
      final clock = _Clock(_t0);
      await tester.pumpWidget(
        _host(
          deadline: _t0.add(const Duration(seconds: 4)),
          clock: clock,
          reducedMotion: true,
        ),
      );
      expect(_ringColor(tester), ludoCountdownRed);
      // No pulse controller is running, so everything settles.
      await tester.pump(const Duration(milliseconds: 1));
      expect(tester.binding.hasScheduledFrame, isFalse);
      await tester.pumpWidget(const SizedBox.shrink());
    });

    testWidgets('the OS reduce-motion setting is honoured too', (tester) async {
      var peak = 0.0;
      final clock = _Clock(_t0);
      await tester.pumpWidget(
        MediaQuery(
          data: const MediaQueryData(disableAnimations: true),
          child: _host(
            deadline: _t0.add(const Duration(seconds: 3)),
            clock: clock,
            onSnapshot: (s) => peak = s.pulse > peak ? s.pulse : peak,
          ),
        ),
      );
      for (var i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      expect(peak, 0);
      await tester.pumpWidget(const SizedBox.shrink());
    });
  });

  group('screen reader announcements', () {
    late List<String> spoken;

    setUp(() {
      spoken = [];
    });

    Future<void> run(WidgetTester tester, {required bool announce}) async {
      tester.binding.defaultBinaryMessenger
          .setMockDecodedMessageHandler<dynamic>(SystemChannels.accessibility, (
            message,
          ) async {
            final map = message as Map<Object?, Object?>;
            if (map['type'] == 'announce') {
              spoken.add((map['data']! as Map)['message']! as String);
            }
            return null;
          });
      addTearDown(
        () => tester.binding.defaultBinaryMessenger
            .setMockDecodedMessageHandler<dynamic>(
              SystemChannels.accessibility,
              null,
            ),
      );
      final clock = _Clock(_t0);
      await tester.pumpWidget(
        _host(
          deadline: _t0.add(const Duration(seconds: 30)),
          clock: clock,
          announce: announce,
          reducedMotion: true,
        ),
      );
      for (var i = 0; i < 30; i++) {
        clock.advance(const Duration(seconds: 1));
        await tester.pump(const Duration(seconds: 1));
      }
      await tester.pumpWidget(const SizedBox.shrink());
    }

    testWidgets('announces 10 and 5 seconds, once each, never per second', (
      tester,
    ) async {
      await run(tester, announce: true);
      expect(spoken, ['10 seconds left', '5 seconds left']);
    });

    testWidgets('says nothing unless asked to announce', (tester) async {
      await run(tester, announce: false);
      expect(spoken, isEmpty);
    });
  });

  testWidgets('no timer or ticker is left behind after dispose', (
    tester,
  ) async {
    final clock = _Clock(_t0);
    await tester.pumpWidget(
      _host(deadline: _t0.add(const Duration(seconds: 3)), clock: clock),
    );
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpWidget(const SizedBox.shrink());
    // The test framework itself fails a test that leaves a timer pending or
    // a ticker running; the tree is empty here, so nothing may remain.
    await tester.pump(const Duration(seconds: 5));
  });
}
