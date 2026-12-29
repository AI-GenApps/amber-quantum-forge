import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/friends_table.dart';
import 'package:ludo/src/screens/friends_table_invite.dart';
import 'package:ludo/src/screens/friends_table_screen.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';

const link = 'w3dev-ludo://room/BK7M4WT9';

class TestCamera extends MobileScannerPlatform {
  MobileScannerErrorCode? error;
  int starts = 0, stops = 0;
  final frames = StreamController<BarcodeCapture>.broadcast();

  void scan(String value) => frames.add(
    BarcodeCapture(
      barcodes: [Barcode(rawValue: value, format: BarcodeFormat.qrCode)],
    ),
  );

  @override
  Stream<BarcodeCapture> get barcodesStream => frames.stream;
  @override
  Stream<TorchState> get torchStateStream => const Stream.empty();
  @override
  Stream<double> get zoomScaleStateStream => const Stream.empty();
  @override
  Widget buildCameraView() => const ColoredBox(color: Colors.black);
  @override
  Future<MobileScannerViewAttributes> start(StartOptions options) async {
    starts++;
    expectSync(options.formats, [BarcodeFormat.qrCode]);
    expectSync(options.returnImage, isFalse);
    if (error != null) throw MobileScannerException(errorCode: error!);
    return const MobileScannerViewAttributes(
      cameraDirection: CameraFacing.back,
      currentTorchMode: TorchState.off,
      size: Size(480, 640),
    );
  }

  @override
  Future<void> stop() async {
    stops++;
  }

  @override
  Future<void> dispose() async {}
}

Future<void> tap(WidgetTester tester, String label) async {
  final target = find.text(label);
  await tester.ensureVisible(target);
  await tester.pumpAndSettle();
  await tester.tap(target);
  await tester.pumpAndSettle();
}

void main() {
  test('only canonical table links with server-issued characters scan', () {
    expect(scanTableLink(link), 'BK7M4WT9');
    for (final value in [
      null,
      '',
      'BK7M4WT9',
      'https://room/BK7M4WT9',
      'w3dev-ludo://room/ABC234',
      'w3dev-ludo://room/ABC0IO12',
      'w3dev-ludo://room/%42K7M4WT9',
      'w3dev-ludo://user@room/BK7M4WT9',
      'w3dev-ludo://room.evil/BK7M4WT9',
      '$link/',
      '$link?x',
      '$link#x',
      '$link\n',
    ]) {
      expect(scanTableLink(value), isNull, reason: value);
    }
  });

  late TestCamera camera;
  final original = MobileScannerPlatform.instance;
  final requests = <String>[];
  setUp(() {
    requests.clear();
    MobileScannerPlatform.instance = camera = TestCamera();
  });
  tearDown(() async {
    MobileScannerPlatform.instance = original;
    await camera.frames.close();
  });

  Future<void> open(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: FriendsTableScreen(
          code: '',
          call: (input) async {
            expect(input['action'], 'request');
            requests.add(input['code'] as String);
            return [
              FriendsTable.fromWire({'id': 'table', 'pending': true}),
            ];
          },
        ),
      ),
    );
    expect(camera.starts, 0);
    await tap(tester, 'Scan QR');
    expect(camera.starts, 1);
  }

  testWidgets(
    'foreign frames keep scanning, valid repeats request once after resume',
    (tester) async {
      await open(tester);
      camera.scan('https://example.com');
      await tester.pumpAndSettle();
      expect(find.text('Try a Friends Table QR code.'), findsOneWidget);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pump();
      expect(camera.stops, 1);
      camera.scan(link);
      await tester.pump();
      expect(requests, isEmpty);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      expect(camera.starts, 2);
      camera
        ..scan(link)
        ..scan(link);
      await tester.pumpAndSettle();
      expect(camera.stops, greaterThanOrEqualTo(2));
      expect(requests, ['BK7M4WT9']);
      expect(find.text('Request sent'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    },
  );

  testWidgets('back stops scanning without a request', (tester) async {
    await open(tester);
    await tester.binding.handlePopRoute();
    await tester.pumpAndSettle();
    expect(camera.stops, greaterThanOrEqualTo(1));
    expect(requests, isEmpty);
    expect(find.byType(TextField), findsOneWidget);
  });

  for (final size in [const Size(320, 568), const Size(640, 320)]) {
    for (final denied in [true, false]) {
      testWidgets('manual fallback at $size with denial=$denied', (
        tester,
      ) async {
        await tester.binding.setSurfaceSize(size);
        addTearDown(() => tester.binding.setSurfaceSize(null));
        tester.platformDispatcher.textScaleFactorTestValue = 2;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        camera.error = denied
            ? MobileScannerErrorCode.permissionDenied
            : MobileScannerErrorCode.unsupported;
        await open(tester);
        expect(
          find.text('Open settings'),
          denied ? findsOneWidget : findsNothing,
        );
        await tap(tester, 'Type code');
        await tester.enterText(find.byType(TextField), 'bk7m4wt9');
        await tap(tester, 'Join');
        expect(requests, ['BK7M4WT9']);
        await tester.pumpWidget(const SizedBox());
      });
    }
  }

  testWidgets('settings return retries a denied camera', (tester) async {
    const channel = MethodChannel('app.w3dev.ludo/settings');
    final messenger = tester.binding.defaultBinaryMessenger;
    messenger.setMockMethodCallHandler(channel, (call) async {
      expect(call.method, 'open');
      camera.error = null;
      return true;
    });
    addTearDown(() => messenger.setMockMethodCallHandler(channel, null));
    camera.error = MobileScannerErrorCode.permissionDenied;
    await open(tester);
    await tap(tester, 'Open settings');
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
    tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
    await tester.pumpAndSettle();
    expect(camera.starts, 2);
    expect(find.text('Open settings'), findsNothing);
    await tap(tester, 'Type code');
  });

  testWidgets(
    'expiry hides QR before polling and refresh replaces link and code',
    (tester) async {
      String? shared;
      await tester.pumpWidget(
        MaterialApp(
          home: FriendsTableScreen(
            id: 'table',
            share: (value) async {
              shared = value;
            },
            call: (command) async {
              final fresh = command['action'] == 'refresh';
              return [
                FriendsTable.fromWire({
                  'id': 'table',
                  'owner': true,
                  'code': fresh ? 'BK7M4WT8' : 'BK7M4WT9',
                  'inviteMs': fresh ? 86400000 : 1500,
                  'members': [
                    {'name': 'Host', 'me': true, 'wins': 0, 'ready': true},
                  ],
                }),
              ];
            },
          ),
        ),
      );
      await tester.pump();
      expect(find.byKey(const ValueKey(link)), findsOneWidget);
      await tap(tester, 'Share link');
      expect(shared, link);
      await tester.pump(const Duration(milliseconds: 1500));
      expect(find.byType(QrImageView), findsNothing);
      expect(find.text('BK7M4WT9'), findsNothing);
      await tap(tester, 'New invite');
      expect(find.text('BK7M4WT8'), findsOneWidget);
      const next = 'w3dev-ludo://room/BK7M4WT8';
      expect(find.byKey(const ValueKey(next)), findsOneWidget);
      await tap(tester, 'Share link');
      expect(shared, next);
      await tester.pumpWidget(const SizedBox());
    },
  );
}
