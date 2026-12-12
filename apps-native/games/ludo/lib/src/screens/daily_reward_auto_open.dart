/// Opens the daily reward calendar on its own when the lobby is showing and a
/// reward is waiting: at most once per local day, never over another route or
/// dialog, and never for a lobby reached through an invite link.
library;

import 'dart:async' show unawaited;

import 'package:flutter/widgets.dart';

import '../net/ludo_deep_link_router.dart';
import '../net/ludo_net_log.dart';
import '../state/ludo_daily_reward_prompt_store.dart';
import '../state/ludo_daily_reward_state.dart';

/// The once-a-day bookkeeping, owned by the lobby.
class LudoDailyRewardAutoOpenController {
  LudoDailyRewardAutoOpenController({this._store, DateTime Function()? now})
    : _now = now ?? DateTime.now;

  LudoDailyRewardPromptStore? _store;
  final DateTime Function() _now;
  String? _shownDay;
  String? _invitedDay;
  bool _busy = false;

  /// The device's local calendar day, `YYYY-MM-DD`.
  String get _today => _now().toIso8601String().substring(0, 10);

  Future<LudoDailyRewardPromptStore> _resolveStore() async =>
      _store ??= await LudoDailyRewardPromptStore.production();

  bool get _blockedToday => _shownDay == _today || _invitedDay == _today;

  /// The player came here through an invite link: leave them to it today.
  void suppressForInvite() => _invitedDay = _today;

  /// The calendar is being shown (by hand or automatically), so it must not
  /// open by itself again today.
  Future<void> markShown() async {
    final today = _today;
    _shownDay = today;
    try {
      await (await _resolveStore()).saveLastShownDay(today);
    } on Object catch (error) {
      ludoNetLog('daily-reward prompt save failed ${error.runtimeType}');
    }
  }

  /// Calls [open] if today's prompt is still due and [canOpen] holds.
  Future<void> maybeOpen({
    required bool Function() canOpen,
    required VoidCallback open,
  }) async {
    if (_busy || _blockedToday || !canOpen()) return;
    _busy = true;
    try {
      // A cold-launch invite can still be on its way: let it land first.
      await LudoDeepLinkRouter.instance.requestPoll('daily reward');
      final lastShown = await (await _resolveStore()).lastShownDay();
      if (lastShown == _today) {
        ludoNetLog('daily-reward prompt already shown today');
        _shownDay = lastShown;
        return;
      }
      // Re-checked after the awaits: the player may have moved on.
      if (_blockedToday || !canOpen()) return;
      unawaited(markShown());
      open();
    } on Object catch (error) {
      // Without a readable save "once a day" cannot be kept, so stay shut.
      ludoNetLog('daily-reward prompt failed ${error.runtimeType}');
    } finally {
      _busy = false;
    }
  }
}

/// Watches [dailyReward] and the enclosing route, and asks [controller] to
/// open the calendar whenever the lobby becomes eligible.
class LudoDailyRewardAutoOpen extends StatefulWidget {
  const LudoDailyRewardAutoOpen({
    super.key,
    required this.controller,
    required this.dailyReward,
    required this.lobbyReady,
    required this.onOpen,
    required this.child,
  });

  final LudoDailyRewardAutoOpenController controller;
  final LudoDailyRewardState? dailyReward;

  /// `false` while the lobby has something more pressing (or does not yet
  /// know whether it has).
  final bool lobbyReady;
  final VoidCallback onOpen;
  final Widget child;

  @override
  State<LudoDailyRewardAutoOpen> createState() =>
      _LudoDailyRewardAutoOpenState();
}

class _LudoDailyRewardAutoOpenState extends State<LudoDailyRewardAutoOpen> {
  bool _scheduled = false;

  @override
  void initState() {
    super.initState();
    widget.dailyReward?.addListener(_schedule);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Subscribes to the route, so covering or uncovering the lobby re-runs
    // this.
    ModalRoute.isCurrentOf(context);
    _schedule();
  }

  @override
  void didUpdateWidget(LudoDailyRewardAutoOpen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.dailyReward != widget.dailyReward) {
      oldWidget.dailyReward?.removeListener(_schedule);
      widget.dailyReward?.addListener(_schedule);
      _schedule();
    } else if (oldWidget.lobbyReady != widget.lobbyReady) {
      _schedule();
    }
  }

  @override
  void dispose() {
    widget.dailyReward?.removeListener(_schedule);
    super.dispose();
  }

  /// Defers to after the frame: the state notifies during builds too, where a
  /// route cannot be pushed.
  void _schedule() {
    if (_scheduled) return;
    _scheduled = true;
    WidgetsBinding.instance
      ..addPostFrameCallback((_) {
        _scheduled = false;
        if (!mounted) return;
        unawaited(
          widget.controller.maybeOpen(canOpen: _canOpen, open: widget.onOpen),
        );
      })
      ..ensureVisualUpdate();
  }

  String? _lastWhyNot;

  bool _canOpen() {
    final whyNot = _whyNot();
    if (whyNot != _lastWhyNot) {
      _lastWhyNot = whyNot;
      ludoNetLog('daily-reward prompt ${whyNot ?? 'can open'}');
    }
    return whyNot == null;
  }

  /// Why the calendar can't open by itself right now, or `null` if it can.
  String? _whyNot() {
    if (!mounted) return 'unmounted';
    if (!widget.lobbyReady) return 'lobby not ready';
    if (!(ModalRoute.of(context)?.isCurrent ?? true)) return 'covered';
    final dailyReward = widget.dailyReward;
    if (dailyReward == null) return 'no reward state';
    if (dailyReward.isLoading) return 'loading';
    if (dailyReward.isOffline) return 'offline';
    if (!dailyReward.isClaimable) return 'nothing to claim';
    return null;
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
