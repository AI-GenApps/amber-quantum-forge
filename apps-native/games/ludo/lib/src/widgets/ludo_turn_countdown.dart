/// The turn countdown shared by every board layout's seat pods and docks.
///
/// [LudoTurnCountdown] owns the *only* clock for one tracked turn: a single
/// one-shot timer aligned to whole-second boundaries (so the seconds change
/// exactly when they should, with no drift) and, only while the last five
/// seconds run with motion allowed, one pulse controller. It publishes an
/// immutable [LudoCountdownSnapshot] through an inherited notifier, so only
/// the small leaves that read it ([LudoCountdownRing], [LudoSecondsChip],
/// [LudoCountdownBuilder]) rebuild each second: never the board, the screen
/// or the rest of the pod.
///
/// - Urgency: gold, amber from 10 s, red from 5 s with a gentle pulse. With
///   reduced motion (the app setting or the OS) the colour still changes and
///   nothing pulses.
/// - With no deadline, or while the seat is not active, no timer runs and the
///   leaves render nothing.
/// - The timer stops on dispose, when the turn expires and while the app is
///   in the background; it recomputes from the clock on resume, so a long
///   pause can never leave a stale number.
/// - Screen readers hear "10 seconds left" and "5 seconds left" at most
///   (`announce`), never a tick per second.
library;

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';

/// How close the turn is to expiring.
enum LudoCountdownLevel {
  /// More than 10 s left: gold.
  calm,

  /// 10 s or fewer: amber.
  warn,

  /// 5 s or fewer (or expired): red, pulsing when motion is allowed.
  critical,
}

/// Seconds at or below which the countdown turns amber.
const ludoCountdownWarnSeconds = 10;

/// Seconds at or below which the countdown turns red and pulses.
const ludoCountdownCriticalSeconds = 5;

/// Ring and chip colour while more than 10 s remain.
const ludoCountdownGold = LudoThemeTokens.gold;

/// Ring and chip colour from 10 s.
const ludoCountdownAmber = Color(0xFFFF9F1A);

/// Ring colour from 5 s.
const ludoCountdownRed = Color(0xFFFF4B4B);

/// One immutable reading of a turn clock.
@immutable
class LudoCountdownSnapshot {
  const LudoCountdownSnapshot({
    this.active = false,
    this.secondsLeft = 0,
    this.fraction = 1,
    this.level = LudoCountdownLevel.calm,
    this.pulse = 0,
  });

  /// What a countdown with nothing to count reads.
  static const idle = LudoCountdownSnapshot();

  /// Reads the clock: [deadline] against [now], over [turnDuration].
  factory LudoCountdownSnapshot.measure({
    required DateTime deadline,
    required Duration turnDuration,
    required DateTime now,
    double pulse = 0,
  }) {
    final total = turnDuration.inMicroseconds;
    final left = deadline.difference(now).inMicroseconds;
    final fraction = total <= 0 ? 0.0 : (left / total).clamp(0.0, 1.0);
    final seconds = (fraction * total / 1000000).ceil();
    return LudoCountdownSnapshot(
      active: true,
      secondsLeft: seconds,
      fraction: fraction,
      level: seconds <= ludoCountdownCriticalSeconds
          ? LudoCountdownLevel.critical
          : seconds <= ludoCountdownWarnSeconds
          ? LudoCountdownLevel.warn
          : LudoCountdownLevel.calm,
      pulse: pulse,
    );
  }

  /// Whether a turn is being counted down at all.
  final bool active;

  /// Whole seconds left, rounded up; `0` once expired.
  final int secondsLeft;

  /// The fraction of the turn left, `0..1`.
  final double fraction;

  final LudoCountdownLevel level;

  /// The pulse phase `0..1`; always `0` unless [level] is critical, motion is
  /// allowed and the turn has not expired.
  final double pulse;

  /// Ring / text colour for [level].
  Color get color => switch (level) {
    LudoCountdownLevel.calm => ludoCountdownGold,
    LudoCountdownLevel.warn => ludoCountdownAmber,
    LudoCountdownLevel.critical => ludoCountdownRed,
  };

  /// Chip fill for [level] (dark ink on gold and amber, white on red).
  Color get chipFill => switch (level) {
    LudoCountdownLevel.calm => ludoCountdownGold,
    LudoCountdownLevel.warn => ludoCountdownAmber,
    LudoCountdownLevel.critical => const Color(0xFFD92D3A),
  };

  /// Text colour on [chipFill].
  Color get chipInk => level == LudoCountdownLevel.critical
      ? Colors.white
      : LudoThemeTokens.textOutline;

  LudoCountdownSnapshot withPulse(double value) => LudoCountdownSnapshot(
    active: active,
    secondsLeft: secondsLeft,
    fraction: fraction,
    level: level,
    pulse: value,
  );

  @override
  bool operator ==(Object other) =>
      other is LudoCountdownSnapshot &&
      other.active == active &&
      other.secondsLeft == secondsLeft &&
      other.fraction == fraction &&
      other.level == level &&
      other.pulse == pulse;

  @override
  int get hashCode => Object.hash(active, secondsLeft, fraction, level, pulse);
}

class _CountdownModel extends ChangeNotifier {
  LudoCountdownSnapshot _snapshot = LudoCountdownSnapshot.idle;

  LudoCountdownSnapshot get snapshot => _snapshot;

  set snapshot(LudoCountdownSnapshot value) {
    if (value == _snapshot) return;
    _snapshot = value;
    notifyListeners();
  }
}

class _CountdownScope extends InheritedNotifier<_CountdownModel> {
  const _CountdownScope({required _CountdownModel model, required super.child})
    : super(notifier: model);
}

/// Owns the clock for one turn and publishes it to the countdown leaves
/// below. Wrap the part of a pod (or dock) that shows the countdown.
class LudoTurnCountdown extends StatefulWidget {
  const LudoTurnCountdown({
    super.key,
    required this.deadline,
    required this.child,
    this.active = true,
    this.turnDuration = const Duration(seconds: 30),
    this.clock,
    this.fixedNow,
    this.reducedMotion = false,
    this.announce = false,
  });

  /// When the turn expires; `null` means no deadline is tracked and nothing
  /// is counted or shown.
  final DateTime? deadline;

  /// The full turn length [deadline] counts down from.
  final Duration turnDuration;

  /// Whether this seat is the one up; an inactive seat never runs a timer.
  final bool active;

  /// The clock; `null` reads [DateTime.now] (or [fixedNow]).
  final DateTime Function()? clock;

  /// A frozen "now" for tests and static renders: no timer runs.
  final DateTime? fixedNow;

  /// Colour-only urgency: no pulse (the OS setting is honoured too).
  final bool reducedMotion;

  /// Whether to announce "10 seconds left" and "5 seconds left" to screen
  /// readers (set it only on the pod of a person who can act).
  final bool announce;

  final Widget child;

  /// The current reading; rebuilds the caller whenever it changes. Reads
  /// [LudoCountdownSnapshot.idle] without an enclosing [LudoTurnCountdown].
  static LudoCountdownSnapshot of(BuildContext context) =>
      context
          .dependOnInheritedWidgetOfExactType<_CountdownScope>()
          ?.notifier
          ?.snapshot ??
      LudoCountdownSnapshot.idle;

  @override
  State<LudoTurnCountdown> createState() => _LudoTurnCountdownState();
}

class _LudoTurnCountdownState extends State<LudoTurnCountdown>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  final _CountdownModel _model = _CountdownModel();
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 800),
  )..addListener(_onPulse);

  Timer? _timer;
  bool _observing = false;
  bool _foreground = true;
  bool _osReducedMotion = false;
  final Set<int> _announced = {};

  bool get _reduced => widget.reducedMotion || _osReducedMotion;

  DateTime _now() => widget.clock?.call() ?? widget.fixedNow ?? DateTime.now();

  /// Whether time moves on its own (a frozen `fixedNow` has nothing to run).
  bool get _live => widget.clock != null || widget.fixedNow == null;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _osReducedMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    _refresh();
  }

  @override
  void didUpdateWidget(LudoTurnCountdown oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.deadline != widget.deadline ||
        oldWidget.active != widget.active ||
        oldWidget.turnDuration != widget.turnDuration) {
      _announced.clear();
    }
    _refresh();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final foreground =
        state == AppLifecycleState.resumed ||
        state == AppLifecycleState.inactive;
    if (foreground == _foreground) return;
    _foreground = foreground;
    // Going to the background parks the timer and pulse; coming back reads
    // the clock again, so the number is right on the first frame.
    _refresh();
  }

  void _onPulse() {
    final snapshot = _model.snapshot;
    if (!snapshot.active) return;
    _model.snapshot = snapshot.withPulse(
      Curves.easeInOut.transform(_pulse.value),
    );
  }

  void _refresh() {
    final deadline = widget.active ? widget.deadline : null;
    if (deadline == null) {
      _stop();
      _announced.clear();
      _model.snapshot = LudoCountdownSnapshot.idle;
      return;
    }
    final now = _now();
    final snapshot = LudoCountdownSnapshot.measure(
      deadline: deadline,
      turnDuration: widget.turnDuration,
      now: now,
    );
    final expired = snapshot.secondsLeft <= 0;
    final running = _live && _foreground && !expired;
    final pulsing =
        running && snapshot.level == LudoCountdownLevel.critical && !_reduced;
    _model.snapshot = pulsing
        ? snapshot.withPulse(Curves.easeInOut.transform(_pulse.value))
        : snapshot;
    _maybeAnnounce(snapshot);
    if (running) {
      _scheduleNext(deadline.difference(now));
      _syncObserver(true);
    } else {
      _timer?.cancel();
      _timer = null;
      _syncObserver(_live && !expired);
    }
    if (pulsing) {
      if (!_pulse.isAnimating) _pulse.repeat(reverse: true);
    } else if (_pulse.isAnimating || _pulse.value != 0) {
      _pulse.stop();
      _pulse.value = 0;
    }
  }

  /// Wakes once, just after the displayed second changes.
  void _scheduleNext(Duration remaining) {
    _timer?.cancel();
    final intoSecond = remaining.inMicroseconds % 1000000;
    var delay = Duration(
      microseconds: intoSecond <= 0 ? 1000000 : intoSecond + 5000,
    );
    if (delay > const Duration(seconds: 1)) delay = const Duration(seconds: 1);
    _timer = Timer(delay, () {
      _timer = null;
      if (mounted) _refresh();
    });
  }

  void _syncObserver(bool wanted) {
    if (wanted == _observing) return;
    _observing = wanted;
    if (wanted) {
      WidgetsBinding.instance.addObserver(this);
    } else {
      WidgetsBinding.instance.removeObserver(this);
    }
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
    if (_pulse.isAnimating || _pulse.value != 0) {
      _pulse.stop();
      _pulse.value = 0;
    }
    _syncObserver(false);
  }

  /// Announces the 10 s and 5 s marks once each, only when they are crossed
  /// live (resuming already past a mark stays quiet for that mark).
  void _maybeAnnounce(LudoCountdownSnapshot snapshot) {
    if (!widget.announce || snapshot.secondsLeft <= 0) return;
    for (final mark in const [
      ludoCountdownWarnSeconds,
      ludoCountdownCriticalSeconds,
    ]) {
      if (snapshot.secondsLeft > mark || _announced.contains(mark)) continue;
      _announced.addAll(
        const [
          ludoCountdownWarnSeconds,
          ludoCountdownCriticalSeconds,
        ].where((other) => other >= mark),
      );
      if (snapshot.secondsLeft < mark - 1) continue;
      final view = View.maybeOf(context);
      if (view == null) continue;
      unawaited(
        SemanticsService.sendAnnouncement(
          view,
          '${snapshot.secondsLeft} seconds left',
          Directionality.maybeOf(context) ?? TextDirection.ltr,
        ),
      );
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _syncObserver(false);
    _pulse.dispose();
    _model.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      _CountdownScope(model: _model, child: widget.child);
}

/// Builds from the enclosing [LudoTurnCountdown]'s reading; only this leaf
/// rebuilds as it changes.
class LudoCountdownBuilder extends StatelessWidget {
  const LudoCountdownBuilder({super.key, required this.builder});

  final Widget Function(BuildContext context, LudoCountdownSnapshot snapshot)
  builder;

  @override
  Widget build(BuildContext context) =>
      builder(context, LudoTurnCountdown.of(context));
}

/// A circular countdown ring: gold, amber from 10 s, red (with a soft pulsing
/// glow, unless motion is reduced) from 5 s. Renders nothing while no turn is
/// being counted.
class LudoCountdownRing extends StatelessWidget {
  const LudoCountdownRing({
    super.key,
    required this.size,
    this.strokeWidth = 3,
    this.trackColor = const Color(0x29FFFFFF),
  });

  final double size;
  final double strokeWidth;
  final Color trackColor;

  @override
  Widget build(BuildContext context) {
    return LudoCountdownBuilder(
      builder: (context, snapshot) {
        if (!snapshot.active) return SizedBox.square(dimension: size);
        final ring = SizedBox.square(
          dimension: size,
          child: CircularProgressIndicator(
            value: snapshot.fraction,
            strokeWidth: strokeWidth,
            strokeCap: StrokeCap.round,
            color: snapshot.color,
            backgroundColor: trackColor,
          ),
        );
        if (snapshot.pulse <= 0) return ring;
        return DecoratedBox(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: snapshot.color.withValues(
                  alpha: 0.12 + 0.4 * snapshot.pulse,
                ),
                blurRadius: 3 + 7 * snapshot.pulse,
              ),
            ],
          ),
          child: ring,
        );
      },
    );
  }
}

/// A small pill with the whole seconds left ("12s"), coloured like the ring
/// and gently pulsing in the last five seconds unless motion is reduced.
/// Renders nothing while no turn is being counted.
class LudoSecondsChip extends StatelessWidget {
  const LudoSecondsChip({
    super.key,
    this.fontSize = 11,
    this.showIcon = true,
    this.padding = const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
  });

  final double fontSize;
  final bool showIcon;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return LudoCountdownBuilder(
      builder: (context, snapshot) {
        if (!snapshot.active) return const SizedBox.shrink();
        final chip = Container(
          padding: padding,
          decoration: BoxDecoration(
            color: snapshot.chipFill,
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
            border: Border.all(
              color: Colors.white.withValues(alpha: 0.55),
              width: 1,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (showIcon) ...[
                Icon(
                  Icons.timer_outlined,
                  size: fontSize + 1,
                  color: snapshot.chipInk,
                ),
                const SizedBox(width: 2),
              ],
              Text(
                '${snapshot.secondsLeft}s',
                maxLines: 1,
                style: LudoTextStyles.caption.copyWith(
                  fontSize: fontSize,
                  height: 1.1,
                  fontWeight: FontWeight.w900,
                  color: snapshot.chipInk,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        );
        if (snapshot.pulse <= 0) return chip;
        return Transform.scale(scale: 1 + 0.08 * snapshot.pulse, child: chip);
      },
    );
  }
}
