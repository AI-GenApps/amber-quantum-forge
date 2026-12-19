// Task 30: native configuration that keeps analytics and the Meta SDK from
// starting before consent. These are file checks: a manifest or plist edit
// that re-enables an SDK at process launch fails here instead of in review.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

String _read(String path) => File(path).readAsStringSync();

void main() {
  group('iOS Info.plist', () {
    final plist = _read('ios/Runner/Info.plist');

    for (final key in [
      'FacebookAutoInitEnabled',
      'FacebookAutoLogAppEventsEnabled',
      'FacebookAdvertiserIDCollectionEnabled',
      'FBSDKAutoLogMetaDataEnabled',
      'FIREBASE_ANALYTICS_COLLECTION_ENABLED',
      'GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_STORAGE',
      'GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_USER_DATA',
      'GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_PERSONALIZATION_SIGNALS',
    ]) {
      test('$key stays false (must not be removed or flipped)', () {
        expect(
          RegExp('<key>$key</key>\\s*<false/>').hasMatch(plist),
          isTrue,
          reason:
              'The facebook_app_events iOS plugin initializes the Meta SDK at '
              'launch unless FacebookAutoInitEnabled is false.',
        );
      });
    }
  });

  group('Android manifest', () {
    final manifest = _read('android/app/src/main/AndroidManifest.xml');

    test('the Meta SDK content provider is removed (no start at launch)', () {
      expect(
        RegExp(
          r'<provider[^>]*com\.facebook\.internal\.FacebookInitProvider'
          r'[^>]*tools:node="remove"',
          dotAll: true,
        ).hasMatch(manifest),
        isTrue,
      );
    });

    for (final name in [
      'com.facebook.sdk.AutoInitEnabled',
      'com.facebook.sdk.AutoLogAppEventsEnabled',
      'com.facebook.sdk.AdvertiserIDCollectionEnabled',
      'com.facebook.sdk.AutoLogMetaDataEnabled',
      'firebase_analytics_collection_enabled',
      'google_analytics_default_allow_ad_storage',
      'google_analytics_default_allow_ad_user_data',
      'google_analytics_default_allow_ad_personalization_signals',
    ]) {
      test('$name defaults to false', () {
        expect(
          RegExp('android:name="$name"\\s*android:value="false"')
              .hasMatch(manifest),
          isTrue,
        );
      });
    }

    test('the unused custom-audience permission is removed', () {
      expect(
        RegExp(r'ACCESS_ADSERVICES_CUSTOM_AUDIENCE"\s*tools:node="remove"')
            .hasMatch(manifest),
        isTrue,
      );
    });

    test('AD_ID is never declared by hand (it merges in from the SDKs)', () {
      expect(manifest, isNot(contains('permission.AD_ID')));
    });
  });

  test('the Meta SDK version is pinned in Gradle', () {
    final gradle = _read('android/app/build.gradle.kts');
    expect(gradle, contains('com.facebook.android:facebook-core'));
    expect(gradle, contains('strictly("19.1.0")'));
  });
}
