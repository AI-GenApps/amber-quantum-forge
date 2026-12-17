/// Ties every production [LudoGateway]'s connection pool to the app
/// lifecycle (ludo-e2e r6 S8): when the app is hidden, new requests move to
/// a fresh pool; when it is shown again, requests started before it was
/// hidden are aborted at once and the old pool is closed, instead of each
/// stale request waiting out its deadline on a socket iOS killed while the
/// process was suspended. See `DartIoLudoHttpTransport`.
///
/// `onShow` fires on the hidden -> inactive transition, before any
/// `WidgetsBindingObserver` sees `resumed`, but the order does not matter:
/// requests a screen starts on resume already use the new pool.
///
/// The relay socket of an open match ([subscribe]) follows the same signals:
/// it is closed when the app is hidden (iOS kills it anyway) and reopened at
/// once, with no backoff to wait out, when the app is shown again.
library;

import 'package:flutter/foundation.dart' show visibleForTesting;
import 'package:flutter/widgets.dart';

import 'ludo_gateway.dart';
import 'ludo_net_log.dart';

final class LudoNetLifecycle {
  LudoNetLifecycle._();

  static final _gateways = <WeakReference<LudoGateway>>[];
  static final _subscribers = <_LifecycleSubscriber>[];
  static AppLifecycleListener? _listener;

  /// Starts forwarding lifecycle changes to [gateway]. Safe to call for
  /// several gateways; a collected one is dropped.
  static void bind(LudoGateway gateway) {
    _gateways.add(WeakReference(gateway));
    _ensureListener();
  }

  /// Calls [onHide] when the app is hidden and [onShow] when it is shown
  /// again, until the returned function is called.
  static void Function() subscribe({
    required void Function() onHide,
    required void Function() onShow,
  }) {
    final subscriber = _LifecycleSubscriber(onHide, onShow);
    _subscribers.add(subscriber);
    _ensureListener();
    return () => _subscribers.remove(subscriber);
  }

  static void _ensureListener() {
    _listener ??= AppLifecycleListener(onHide: _hide, onShow: _show);
  }

  static void _hide() {
    _each('hide', (gateway) => gateway.onAppBackgrounded());
    for (final subscriber in List.of(_subscribers)) {
      subscriber.onHide();
    }
  }

  static void _show() {
    _each('show', (gateway) => gateway.onAppForegrounded());
    for (final subscriber in List.of(_subscribers)) {
      subscriber.onShow();
    }
  }

  /// Test seam: the app was hidden.
  @visibleForTesting
  static void hideForTest() => _hide();

  /// Test seam: the app was shown again.
  @visibleForTesting
  static void showForTest() => _show();

  static void _each(String event, void Function(LudoGateway) action) {
    _gateways.removeWhere((reference) => reference.target == null);
    ludoNetLog('lifecycle $event gateways=${_gateways.length}');
    for (final reference in _gateways) {
      final gateway = reference.target;
      if (gateway != null) action(gateway);
    }
  }
}

final class _LifecycleSubscriber {
  const _LifecycleSubscriber(this.onHide, this.onShow);

  final void Function() onHide;
  final void Function() onShow;
}
