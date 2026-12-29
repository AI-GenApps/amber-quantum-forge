// Task 30: install attribution. `parseInstallReferrer` is pure; the once-only
// apply is tested over a fake referrer reader and an in-memory state.
import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/telemetry/ludo_analytics_events.dart'
    show clipUserPropertyValue;
import 'package:ludo/src/telemetry/ludo_install_referrer.dart';

import 'ludo_analytics_test_support.dart';

void main() {
  group('parseInstallReferrer', () {
    test('a normal utm string', () {
      final parsed = parseInstallReferrer(
        'utm_source=facebook&utm_medium=cpc&utm_campaign=ludo_in_1'
        '&utm_content=creative_a&utm_term=ludo',
      );
      expect(parsed.source, 'facebook');
      expect(parsed.campaign, 'ludo_in_1');
      expect(parsed.content, 'creative_a');
    });

    test('URL-encoded values are decoded', () {
      final parsed = parseInstallReferrer(
        'utm_source=face%20book&utm_campaign=ludo%2Bin%5F1&utm_content=a+b',
      );
      expect(parsed.source, 'face book');
      expect(parsed.campaign, 'ludo+in_1');
      expect(parsed.content, 'a b');
    });

    test('a malformed percent escape is kept as received, not thrown', () {
      final parsed = parseInstallReferrer('utm_source=100%&utm_campaign=ok');
      expect(parsed.source, '100%');
      expect(parsed.campaign, 'ok');
    });

    test('missing keys come back null', () {
      final parsed = parseInstallReferrer('utm_source=google-play');
      expect(parsed.source, 'google-play');
      expect(parsed.campaign, isNull);
      expect(parsed.content, isNull);
      expect(
        parseInstallReferrer('utm_medium=organic&utm_term=x').isEmpty,
        isTrue,
      );
    });

    test('an empty or blank string is none', () {
      expect(parseInstallReferrer(''), LudoInstallAttribution.none);
      expect(parseInstallReferrer('   '), LudoInstallAttribution.none);
      expect(parseInstallReferrer('&&='), LudoInstallAttribution.none);
    });

    test('oversized values are truncated to 36 characters', () {
      final parsed = parseInstallReferrer(
        'utm_source=${'ludo_' * 20}&utm_campaign=${'ab_' * 13}'
        '&utm_content=${'ab-' * 12}',
      );
      expect(parsed.source, hasLength(36));
      expect(parsed.campaign, 'ab_' * 12);
      expect(parsed.content, 'ab-' * 12);
    });

    test('Meta-style encrypted JSON payload is stored as opaque', () {
      final blob = Uri.encodeQueryComponent(
        '{"source":{"data":"AbCdEf0123456789opaque","nonce":"zz"}}',
      );
      final parsed = parseInstallReferrer(
        'utm_source=apps.facebook.com&utm_campaign=fb4a&utm_content=$blob',
      );
      expect(parsed.source, 'apps.facebook.com');
      expect(parsed.campaign, 'fb4a');
      expect(parsed.content, 'opaque');
    });

    test('a raw (undecoded-looking) JSON payload is opaque in any field', () {
      final parsed = parseInstallReferrer(
        'utm_source=%7B%22source%22%3A%7B%22data%22%3A%22ab%22%7D%7D'
        '&utm_campaign=%5B%22a%22%5D',
      );
      expect(parsed.source, 'opaque');
      expect(parsed.campaign, 'opaque');
    });

    test('click identifiers are never stored, only the literal opaque', () {
      for (final value in [
        'gclid%3DCj0KCQiA',
        'fbclid%3DIwAR0abc',
        'gbraid%3D0AAAAA',
        'wbraid%3DCj8K',
        'Cj0KCQiAx9ZBhDsARIsAGPnvH',
        'IwAR2xyz',
      ]) {
        final parsed = parseInstallReferrer('utm_campaign=$value');
        expect(parsed.campaign, 'opaque', reason: value);
      }
    });

    test('a long random-looking token is opaque, a readable name is not', () {
      expect(
        parseInstallReferrer('utm_content=aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fG3hJ5')
            .content,
        'opaque',
      );
      expect(
        parseInstallReferrer('utm_content=ludo_in_creative_video_01').content,
        'ludo_in_creative_video_01',
      );
    });

    test('readable campaign names with brackets, words and dates are kept', () {
      for (final name in [
        '[IN] Ludo App Installs Dec',
        'Ludo_IN_AppInstall_Dec2026_Creative01',
        'Ludo-India-Android-Installs-2026-12-20',
      ]) {
        final parsed = parseInstallReferrer(
          'utm_source=facebook&utm_campaign=${Uri.encodeQueryComponent(name)}',
        );
        expect(parsed.campaign, clipUserPropertyValue(name), reason: name);
      }
    });

    test('hex, base64url ciphertext and double-encoded JSON are opaque', () {
      final hex = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f6';
      expect(hex, hasLength(44));
      final doubleEncoded = Uri.encodeQueryComponent(
        Uri.encodeQueryComponent('{"source":{"data":"ab12","nonce":"cd34"}}'),
      );
      for (final value in [
        hex,
        '5d41402abc4b2a76b9719d911017c592', // 32 hex (md5-sized)
        '123e4567-e89b-12d3-a456-426614174000', // uuid
        // base64url ciphertext, with `_` and `-` inside
        'Zm9v_YmFy-Q2lwaGVydGV4dEV4YW1wbGU0N2Jhc2U2NHVybA',
        'aB3dE5gH7jK9mN1pQ3sT5vW7yZ9bD1fG3hJ5',
        'AbCdEfGhIjKlMnOpQrStUvWxYzAbCdEfGhIjKlMn', // long, no separators
        '[{"source":"x"}]',
        '["a","b"]',
      ]) {
        final parsed = parseInstallReferrer(
          'utm_content=${Uri.encodeQueryComponent(value)}',
        );
        expect(parsed.content, 'opaque', reason: value);
      }
      // Encoded twice on the wire: one decode in the parser leaves
      // `%7B%22source...`, which must still be caught.
      final parsed = parseInstallReferrer('utm_content=$doubleEncoded');
      expect(parsed.content, 'opaque');
    });

    test('click ids outside the three utm keys are ignored', () {
      final parsed = parseInstallReferrer(
        'gclid=Cj0KCQiA&fbclid=IwAR0&utm_source=google&utm_medium=cpc',
      );
      expect(parsed.source, 'google');
      expect(parsed.campaign, isNull);
      expect(parsed.content, isNull);
    });

    test('no utm keys at all stores nothing (no raw-referrer fallback)', () {
      for (final raw in [
        'gclid=${'a' * 80}',
        'some-free-text-referrer',
        'fbclid=IwAR0abc&gbraid=0AAA',
        'utm_medium=organic&utm_term=x',
      ]) {
        expect(parseInstallReferrer(raw).isEmpty, isTrue, reason: raw);
      }
    });
  });

  group('applyInstallAttribution', () {
    test(
      'sets the three user properties and marks the referrer read',
      () async {
        final analytics = RecordingAnalytics();
        final state = memoryAnalyticsState();
        final done = await applyInstallAttribution(
          reader: _Reader('utm_source=facebook&utm_campaign=c1&utm_content=a'),
          analytics: analytics,
          state: state,
        );

        expect(done, isTrue);
        expect(analytics.userProperties, {
          'install_source': 'facebook',
          'install_campaign': 'c1',
          'install_content': 'a',
        });
        expect(state.referrerRead, isTrue);
      },
    );

    test('runs once per install: a second call reads nothing', () async {
      final analytics = RecordingAnalytics();
      final state = memoryAnalyticsState();
      final reader = _Reader('utm_source=facebook');

      await applyInstallAttribution(
        reader: reader,
        analytics: analytics,
        state: state,
      );
      final second = await applyInstallAttribution(
        reader: reader,
        analytics: analytics,
        state: state,
      );

      expect(second, isFalse);
      expect(reader.reads, 1);
    });

    test('an empty referrer sets nothing but still counts as read', () async {
      final analytics = RecordingAnalytics();
      final state = memoryAnalyticsState();
      await applyInstallAttribution(
        reader: _Reader(null),
        analytics: analytics,
        state: state,
      );
      expect(analytics.userProperties, isEmpty);
      expect(state.referrerRead, isTrue);
    });

    test('a failing reader never throws and is retried next time', () async {
      final analytics = RecordingAnalytics();
      final state = memoryAnalyticsState();
      final done = await applyInstallAttribution(
        reader: _Reader.failing(),
        analytics: analytics,
        state: state,
      );
      expect(done, isFalse);
      expect(state.referrerRead, isFalse);
    });

    test('a reader that never answers is cut off by the timeout', () async {
      final analytics = RecordingAnalytics();
      final state = memoryAnalyticsState();
      final done = await applyInstallAttribution(
        reader: _Reader.hanging(),
        analytics: analytics,
        state: state,
        timeout: const Duration(milliseconds: 20),
      );
      expect(done, isFalse);
      expect(state.referrerRead, isFalse);
    });
  });
}

final class _Reader implements LudoInstallReferrerReader {
  _Reader(this._value) : _mode = 'value';
  _Reader.failing() : _value = null, _mode = 'fail';
  _Reader.hanging() : _value = null, _mode = 'hang';

  final String? _value;
  final String _mode;
  int reads = 0;

  @override
  Future<String?> read() {
    reads++;
    return switch (_mode) {
      'fail' => Future<String?>.error(StateError('no play service')),
      'hang' => Completer<String?>().future,
      _ => Future<String?>.value(_value),
    };
  }
}
