/// Bridges a routed room-invite code (parsed by [parseLudoRoomInviteCode]
/// from either a cold-launch `initialLink()` or a warm-start `onLink`
/// event) to whichever `HomeLobbyScreen` instance is currently mounted,
/// without `main.dart` (which resolves the link, outside the widget tree)
/// depending on the widget tree, and without `HomeLobbyScreen` depending on
/// `main.dart`'s bootstrap sequence (task 26x).
///
/// [routeRoomCode] is safe to call before any screen has registered a
/// handler (the common cold-launch race: the link resolves before
/// `HomeLobbyScreen.initState` runs) — the code is held as [_pending] and
/// delivered to the next [register] call instead of being dropped. It stays
/// held while the splash/onboarding screens are showing, because only the
/// lobby registers.
///
/// [routeRoomCode] also de-duplicates: on a cold start the same link can be
/// delivered twice (the `app_links` iOS plugin replays the initial link to the
/// first stream listener *and* `getInitialLink()` returns it), which would
/// stack two Join sheets. The same code routed again within
/// [duplicateWindow], or while it is still held undelivered, is dropped.
///
/// [requestPoll] lets the lobby ask the bootstrap to re-read the platform's
/// recorded links once the lobby is built and on every app resume (see
/// `ludo_deep_link_bootstrap.dart`).
library;

import 'ludo_net_log.dart';

/// Process-wide singleton; a plain `final class` (not a `Provider`/
/// `InheritedWidget`) since exactly one thing routes into it
/// (`wireLudoDeepLinks`) and exactly one thing ever listens
/// (`HomeLobbyScreen`) — see this file's doc comment.
final class LudoDeepLinkRouter {
  LudoDeepLinkRouter._();

  static final LudoDeepLinkRouter instance = LudoDeepLinkRouter._();

  /// How long a repeat of the same room code is treated as a duplicate
  /// delivery of one link rather than a deliberate second open.
  static const duplicateWindow = Duration(seconds: 3);

  void Function(String roomCode)? _handler;
  String? _pending;
  String? _lastCode;
  DateTime? _lastRoutedAt;

  /// Clock used for the duplicate window; tests replace it.
  DateTime Function() clock = DateTime.now;

  /// Installed by `wireLudoDeepLinks`: re-reads the platform's recorded
  /// links and routes any not routed before. `null` until wired.
  Future<void> Function()? pollSource;

  /// The code routed but not yet delivered to a handler, if any.
  String? get pendingCode => _pending;

  /// Whether a lobby handler is currently registered.
  bool get hasHandler => _handler != null;

  /// Registers the handler a mounted `HomeLobbyScreen` invokes a routed
  /// room code with. Pass `null` on dispose to stop receiving codes (a
  /// code routed while unregistered is held, not delivered to a stale
  /// handler). Registering a non-null handler while a code is already
  /// pending (from a cold-launch link resolved before this screen mounted)
  /// delivers it immediately.
  void register(void Function(String roomCode)? handler) {
    _handler = handler;
    final pending = _pending;
    if (handler != null && pending != null) {
      _pending = null;
      ludoNetLog('deeplink delivered $pending (held until lobby registered)');
      handler(pending);
    }
  }

  /// Routes a room code from either the cold-launch or warm-start path.
  /// Delivered immediately if a handler is registered, held as [_pending]
  /// (replacing any earlier still-undelivered code) otherwise.
  void routeRoomCode(String roomCode) {
    final now = clock();
    final lastAt = _lastRoutedAt;
    if (roomCode == _pending ||
        (roomCode == _lastCode &&
            lastAt != null &&
            now.difference(lastAt) < duplicateWindow)) {
      ludoNetLog('deeplink dropped duplicate $roomCode');
      return;
    }
    _lastCode = roomCode;
    _lastRoutedAt = now;
    final handler = _handler;
    if (handler != null) {
      ludoNetLog('deeplink delivered $roomCode');
      handler(roomCode);
    } else {
      ludoNetLog('deeplink held $roomCode (lobby not registered yet)');
      _pending = roomCode;
    }
  }

  /// Asks the bootstrap to re-read the platform's recorded links (see
  /// [pollSource]). Never throws; a no-op before `wireLudoDeepLinks` ran.
  Future<void> requestPoll(String reason) async {
    final poll = pollSource;
    if (poll == null) return;
    ludoNetLog('deeplink poll ($reason)');
    try {
      await poll();
    } on Object catch (error) {
      ludoNetLog('deeplink poll failed: $error');
    }
  }

  /// Test-only reset between cases; production code never calls this.
  void resetForTesting() {
    _handler = null;
    _pending = null;
    _lastCode = null;
    _lastRoutedAt = null;
    pollSource = null;
    clock = DateTime.now;
  }
}
