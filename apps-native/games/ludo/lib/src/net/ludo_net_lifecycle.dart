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
library;

import 'package:flutter/widgets.dart';

import 'ludo_gateway.dart';
import 'ludo_net_log.dart';

final class LudoNetLifecycle {
  LudoNetLifecycle._();

  static final _gateways = <WeakReference<LudoGateway>>[];
  static AppLifecycleListener? _listener;

  /// Starts forwarding lifecycle changes to [gateway]. Safe to call for
  /// several gateways; a collected one is dropped.
  static void bind(LudoGateway gateway) {
    _gateways.add(WeakReference(gateway));
    _listener ??= AppLifecycleListener(
      onHide: () => _each('hide', (gateway) => gateway.onAppBackgrounded()),
      onShow: () => _each('show', (gateway) => gateway.onAppForegrounded()),
    );
  }

  static void _each(String event, void Function(LudoGateway) action) {
    _gateways.removeWhere((reference) => reference.target == null);
    ludoNetLog('lifecycle $event gateways=${_gateways.length}');
    for (final reference in _gateways) {
      final gateway = reference.target;
      if (gateway != null) action(gateway);
    }
  }
}
