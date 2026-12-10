/// `main.dart`'s lazy, guarded deep-link bootstrap (task 26x): resolves the
/// cold-launch link (if any) and subscribes to the warm-start stream, both
/// through [LudoDeepLinkGateway] (never `package:app_links` directly), and
/// funnels any `w3dev-ludo://room/<code>` link through
/// [LudoDeepLinkRouter.routeRoomCode].
///
/// Called `unawaited` from `main()`, after `runApp`, mirroring
/// `ensureLudoFirebaseInitialized()`'s own "never gates startup, never
/// throws" contract — nothing about booting to the lobby depends on this
/// resolving, and a platform-channel failure (already swallowed inside
/// [LudoDeepLinkGateway]'s production implementation) never surfaces here
/// either.
///
/// Cold-start robustness (ludo-e2e R6/S3): `main()` runs this before the
/// first frame, i.e. at the earliest moment the platform channel can be
/// asked, so a single early read can race the native side recording the
/// launch URL. This therefore (1) subscribes to the live stream *first*
/// (the iOS plugin replays a launch URL recorded before the subscription,
/// and delivers one recorded after it), (2) reads the initial link, and
/// (3) installs [LudoDeepLinkRouter.pollSource] so the lobby can re-read the
/// platform's recorded links once it is built and on every app resume. Each
/// step logs a `ludo-net: deeplink ...` breadcrumb so a device run shows
/// exactly which step saw the link.
library;

import 'dart:async';

import 'ludo_deep_link.dart';
import 'ludo_deep_link_router.dart';
import 'ludo_net_log.dart';

/// Resolves [gateway]'s cold-launch link (if any) and subscribes to its
/// live stream, routing every well-formed `w3dev-ludo://room/<code>` link
/// through [LudoDeepLinkRouter.instance]. A malformed or unrelated link
/// (wrong scheme/host/shape) is ignored, matching
/// [parseLudoRoomInviteCode]'s own "never throws on untrusted input"
/// contract.
///
/// [gateway] defaults to [ProductionLudoDeepLinkGateway] in production;
/// tests pass a fake (or the [NoOpLudoDeepLinkGateway] default) so this
/// function never touches a real platform channel.
Future<void> wireLudoDeepLinks({LudoDeepLinkGateway? gateway}) async {
  final effectiveGateway = gateway ?? ProductionLudoDeepLinkGateway();
  final seen = <String>{};
  ludoNetLog('deeplink wire start');
  // Subscribe first: the native side replays an already-recorded launch URL
  // to the first listener and pushes a later one to an existing listener.
  effectiveGateway.onLink.listen((link) {
    seen.add(link.toString());
    _routeIfRoomInvite(link, 'stream');
  });
  LudoDeepLinkRouter.instance.pollSource = () => _poll(effectiveGateway, seen);
  await _poll(effectiveGateway, seen, includeInitial: true);
}

/// Reads the platform's recorded links ([includeInitial] adds the
/// cold-launch one) and routes any it has not routed before. The "not
/// routed before" rule keeps a re-poll on resume from re-opening the Join
/// sheet for a link that was already handled: `getInitialLink` and
/// `getLatestLink` keep returning the same URL for the whole process.
Future<void> _poll(
  LudoDeepLinkGateway gateway,
  Set<String> seen, {
  bool includeInitial = false,
}) async {
  if (includeInitial) {
    final initial = await gateway.initialLink();
    ludoNetLog('deeplink initialLink=${initial ?? 'none'}');
    if (initial != null && seen.add(initial.toString())) {
      _routeIfRoomInvite(initial, 'initial');
    }
  }
  final latest = await gateway.latestLink();
  if (latest != null) {
    if (seen.add(latest.toString())) {
      _routeIfRoomInvite(latest, 'latest');
    }
  } else if (!includeInitial) {
    ludoNetLog('deeplink poll found no link');
  }
}

void _routeIfRoomInvite(Uri link, String source) {
  final code = parseLudoRoomInviteCode(link.toString());
  if (code == null) {
    ludoNetLog('deeplink ignored $source $link');
    return;
  }
  ludoNetLog('deeplink received $source $code');
  LudoDeepLinkRouter.instance.routeRoomCode(code);
}
