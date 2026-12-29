import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:url_launcher/url_launcher.dart';

import 'friends_table_invite.dart';
import 'friends_table_widgets.dart';

class TableScanner extends StatefulWidget {
  const TableScanner({super.key});

  @override
  State<TableScanner> createState() => _TableScannerState();
}

class _TableScannerState extends State<TableScanner>
    with WidgetsBindingObserver {
  final camera = MobileScannerController(
    autoStart: false,
    formats: const [BarcodeFormat.qrCode],
  );
  Future<void> operations = Future.value();
  bool current = false, done = false, retry = false;
  bool foreground =
      WidgetsBinding.instance.lifecycleState == null ||
      WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed;
  String? hint;
  MobileScannerErrorCode? error;

  bool get active => mounted && current && foreground && !done;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final visible = ModalRoute.isCurrentOf(context) ?? false;
    if (current == visible) return;
    current = visible;
    syncCamera();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final resumed = state == AppLifecycleState.resumed;
    if (resumed == foreground) return;
    foreground = resumed;
    syncCamera();
  }

  void syncCamera() {
    final start = active;
    operations = operations.then((_) async {
      if (!mounted) return;
      try {
        if (!start || !active) {
          await camera.stop();
          return;
        }
        if (error == MobileScannerErrorCode.permissionDenied && !retry) return;
        retry = false;
        if (!camera.value.isRunning) await camera.start();
        if (mounted) setState(() => error = camera.value.error?.errorCode);
      } on Exception catch (e) {
        debugPrint('Camera unavailable: ${e.runtimeType}');
        if (mounted) {
          setState(() => error = MobileScannerErrorCode.genericError);
        }
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(camera.dispose());
    super.dispose();
  }

  void leave([String? code]) {
    if (done || !current) return;
    done = true;
    syncCamera();
    Navigator.pop(context, code);
  }

  void detect(BarcodeCapture frame) {
    if (!active || error != null || !camera.value.isRunning) return;
    for (final barcode in frame.barcodes) {
      final code = scanTableLink(barcode.rawValue);
      if (code != null) {
        leave(code);
        return;
      }
    }
    setState(() => hint = 'Try a Friends Table QR code.');
  }

  Future<void> settings() async {
    retry = true;
    try {
      final opened = defaultTargetPlatform == TargetPlatform.iOS
          ? await launchUrl(
              Uri.parse('app-settings:'),
              mode: LaunchMode.externalApplication,
            )
          : await const MethodChannel('app.w3dev.ludo/settings')
                .invokeMethod<bool>('open');
      if (opened == true) return;
    } on Exception catch (e) {
      debugPrint('Settings unavailable: ${e.runtimeType}');
    }
    if (mounted) {
      setState(() => hint = 'Allow camera access in your phone settings.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final denied = error == MobileScannerErrorCode.permissionDenied;
    final message = denied
        ? 'Allow camera access to scan.'
        : error != null
        ? 'Camera unavailable.'
        : hint ?? 'Point at a Friends Table QR code.';
    return PopScope<String>(
      onPopInvokedWithResult: (popped, _) {
        if (popped && !done) {
          done = true;
          syncCamera();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xff0d2050),
        body: SafeArea(
          child: LayoutBuilder(
            builder: (context, space) {
              final wide = space.maxWidth > space.maxHeight;
              return Flex(
                direction: wide ? Axis.horizontal : Axis.vertical,
                children: [
                  Expanded(
                    flex: wide || denied ? 1 : 3,
                    child: MobileScanner(
                      controller: camera,
                      onDetect: detect,
                      errorBuilder: (_, _) => const Center(
                        child: Icon(
                          Icons.no_photography_outlined,
                          size: 60,
                          color: tableGold,
                        ),
                      ),
                    ),
                  ),
                  Flexible(
                    flex: wide || denied ? 1 : 2,
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        spacing: 10,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            message,
                            textAlign: TextAlign.center,
                            style: tableText,
                          ),
                          if (denied && hint != null)
                            Text(hint!, style: tableText),
                          tableButton('Type code', leave, primary: true),
                          if (denied) tableButton('Open settings', settings),
                        ],
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
