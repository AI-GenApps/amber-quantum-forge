/// Debug/profile-only network diagnostics for device runs: one line per
/// gateway request (`ludo-net: GET matchmaking/tickets/<id> 200 312ms`) and
/// one per online wait state transition (`ludo-net: state matched ...`).
///
/// Output goes through Dart's `print`, which the iOS engine forwards to
/// `syslog` with a `flutter:` prefix in every build mode
/// (`FlutterDartProject.mm`'s `log_message_callback` ->
/// `FlutterLogger.logDirect` -> `vsyslog`), so the lines show up in
/// `idevicesyslog` for debug *and* profile builds. `dart:developer`'s `log`
/// only reaches the VM service, never the device log, and `debugPrint`
/// throttles (delays) bursts, so neither is used.
///
/// Compiled out of release builds: `kReleaseMode` is a compile-time
/// constant, so the whole body is tree-shaken there.
library;

import 'package:flutter/foundation.dart' show kReleaseMode;

/// Whether [ludoNetLog] prints anything (never in a release build).
const bool ludoNetLogEnabled = !kReleaseMode;

/// Test seam: when set, receives each line instead of `print`.
void Function(String line)? ludoNetLogSinkForTest;

/// Prints `ludo-net: <message>` in debug and profile builds only.
void ludoNetLog(String message) {
  if (!ludoNetLogEnabled) return;
  final line = 'ludo-net: $message';
  final sink = ludoNetLogSinkForTest;
  if (sink != null) {
    sink(line);
    return;
  }
  // ignore: avoid_print
  print(line);
}

final _serverTimingTotal = RegExp(r'(?:^|,)\s*total;dur=([0-9.]+)');

/// ` srv=<n>ms` from a response's `Server-Timing: total;dur=<n>` (the Ludo
/// API's own processing time), or empty when absent. Comparing it with the
/// client-measured time separates server work from network and device
/// delay in a device log.
String ludoServerTimingSuffix(Map<String, String> headers) {
  final header = headers['server-timing'];
  if (header == null) return '';
  final match = _serverTimingTotal.firstMatch(header);
  final total = match == null ? null : double.tryParse(match.group(1)!);
  return total == null ? '' : ' srv=${total.round()}ms';
}
