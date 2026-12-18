import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/widgets/ludo_legal_links_panel.dart';

Widget _wrap(LudoOpenUrl openUrl) => MaterialApp(
  home: Scaffold(body: LudoLegalLinksPanel(openUrl: openUrl)),
);

void main() {
  testWidgets('each row opens its page, with terms on iOS', (tester) async {
    final opened = <Uri>[];
    await tester.pumpWidget(
      _wrap((url) async {
        opened.add(url);
        return true;
      }),
    );
    await tester.tap(find.byKey(const Key('settings-support-link')));
    await tester.tap(find.byKey(const Key('settings-privacy-link')));
    await tester.tap(find.byKey(const Key('settings-terms-link')));
    await tester.pump();
    expect(opened, [ludoSupportUrl, ludoPrivacyPolicyUrl, ludoAppleTermsUrl]);
    expect(find.byType(SnackBar), findsNothing);
  }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));

  testWidgets('hides the Apple terms row on Android', (tester) async {
    await tester.pumpWidget(_wrap((_) async => true));
    expect(find.byKey(const Key('settings-terms-link')), findsNothing);
    expect(find.byKey(const Key('settings-privacy-link')), findsOneWidget);
  }, variant: TargetPlatformVariant.only(TargetPlatform.android));

  testWidgets('shows the support email when a page cannot open', (
    tester,
  ) async {
    await tester.pumpWidget(_wrap((_) async => throw StateError('no browser')));
    await tester.tap(find.byKey(const Key('settings-support-link')));
    await tester.pump();
    expect(find.textContaining('proakxira@gmail.com'), findsOneWidget);
  });
}
