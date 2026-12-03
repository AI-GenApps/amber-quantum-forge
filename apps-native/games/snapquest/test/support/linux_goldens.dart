import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';

/// Goldens are rendered and compared on Linux only (CI's Android job).
///
/// Text and path anti-aliasing differs between Linux and macOS, and even
/// between macOS machines, so one set of PNGs can't match on every host.
/// Elsewhere the widgets still build and paint and every other assertion
/// still runs; only the pixel comparison is skipped. To update a golden,
/// run `flutter test --update-goldens` on Linux, or take the `_testImage`
/// PNG from CI's golden-failures artifact.
void useLinuxOnlyGoldens() {
  if (Platform.isLinux) return;
  goldenFileComparator = _SkippedGoldenComparator();
}

class _SkippedGoldenComparator extends GoldenFileComparator {
  @override
  Future<bool> compare(Uint8List imageBytes, Uri golden) async => true;

  @override
  Future<void> update(Uri golden, Uint8List imageBytes) async {
    throw UnsupportedError(
      'Goldens are Linux renders; refusing to update $golden on '
      '${Platform.operatingSystem}.',
    );
  }
}
