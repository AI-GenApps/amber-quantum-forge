/// Install attribution from the Google Play Install Referrer (task 30).
///
/// The referrer is read once per install (a persisted flag), never blocks
/// startup (a timeout, then continue), and is reduced to three anonymous user
/// properties for cohort splits in Firebase: `install_source`,
/// `install_campaign` and `install_content`. Nothing here identifies a person:
/// the referrer string is set by the ad link, not the player.
library;

import 'dart:async';

import 'package:play_install_referrer/play_install_referrer.dart' as pir;

import 'ludo_analytics.dart';
import 'ludo_analytics_events.dart';
import 'ludo_analytics_state.dart';

/// The attribution fields parsed from an install referrer string.
final class LudoInstallAttribution {
  const LudoInstallAttribution({this.source, this.campaign, this.content});

  static const none = LudoInstallAttribution();

  final String? source;
  final String? campaign;
  final String? content;

  bool get isEmpty => source == null && campaign == null && content == null;

  @override
  bool operator ==(Object other) =>
      other is LudoInstallAttribution &&
      other.source == source &&
      other.campaign == campaign &&
      other.content == content;

  @override
  int get hashCode => Object.hash(source, campaign, content);

  @override
  String toString() =>
      'LudoInstallAttribution(source: $source, campaign: $campaign, '
      'content: $content)';
}

/// The literal stored when a referrer value is not readable campaign text.
const ludoOpaqueAttribution = 'opaque';

/// Click identifiers an ad network may append. They identify a click, so
/// they are never stored (not even clipped).
final _clickIdPattern = RegExp(
  r'(^|[^a-z0-9])(gclid|fbclid|gbraid|wbraid|dclid|msclkid|ttclid|twclid|'
  r'li_fat_id|sccid|irclickid|clickid|click_id)([^a-z0-9]|$)',
  caseSensitive: false,
);

/// Well-known click-id value prefixes (Google Ads, Meta).
final _clickIdValuePrefix = RegExp(
  r'^(Cj0KC|CjwK|EAIaIQ|IwAR|IwY2xj|IwZXh0bgN)',
);

/// Meta's install referrer carries an encrypted JSON payload, for example
/// `{"source":{"data":"<hex>","nonce":"<hex>"}}`. A value is JSON-looking when
/// it opens an object (`{`) or an array of objects/strings (`[{`, `["`), or
/// holds a `"source"` / `"data"` / `"nonce"` key. A plain bracketed label such
/// as `[IN] Ludo App Installs Dec` is not JSON.
final _metaPayloadPattern = RegExp(
  r'^\s*(\{|\[\s*[{"])|"(source|data|nonce)"\s*:',
  caseSensitive: false,
);

/// A long hexadecimal string (an encrypted blob or a hash), or a UUID.
final _hexPattern = RegExp(
  r'^([0-9a-fA-F]{32,}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-'
  r'[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$',
);

/// The characters of a base64 / base64url token.
final _tokenCharsPattern = RegExp(r'^[A-Za-z0-9_\-+/=]+$');

/// One readable "word" of a campaign name: letters (CamelCase allowed) with at
/// most a short trailing number (`Dec2026`, `Creative01`), or a short number.
final _wordPattern = RegExp(r'^([A-Za-z]{1,20}[0-9]{0,6}|[0-9]{1,8})$');

/// `true` when [value] is separated into readable words by `_`, `-` or a
/// space. base64url ciphertext can contain `_` and `-` too, so every piece
/// must look like a word: random ciphertext pieces have digits and letters
/// mixed inside them, or are far longer than a word.
bool _isWordSeparated(String value) {
  final parts = value.split(RegExp(r'[_\- ]+')).where((p) => p.isNotEmpty);
  final list = parts.toList();
  return list.length >= 3 && list.every(_wordPattern.hasMatch);
}

/// One pass of the opacity checks, on a single decoding of the value.
bool _looksOpaqueOnce(String value) {
  if (_metaPayloadPattern.hasMatch(value)) return true;
  if (_clickIdPattern.hasMatch(value)) return true;
  if (_clickIdValuePrefix.hasMatch(value)) return true;
  if (_hexPattern.hasMatch(value)) return true;
  // A long random-looking token. Readable word-separated names are exempt;
  // anything else of token characters that long is treated as ciphertext.
  if (value.length >= 32 &&
      _tokenCharsPattern.hasMatch(value) &&
      !_isWordSeparated(value)) {
    return true;
  }
  return false;
}

/// `true` when [value] is not safe, readable campaign text: Meta's encrypted
/// payload, a click identifier, hex or a random token. The value is checked as
/// given and again after one more URL-decoding, so a double-encoded payload
/// (`%257B%2522source...`) is caught. When unsure this answers `true`.
bool _looksOpaque(String value) {
  if (_looksOpaqueOnce(value)) return true;
  final again = _decode(value);
  return again != value && _looksOpaqueOnce(again);
}

/// Parses a Play install referrer such as
/// `utm_source=facebook&utm_medium=cpc&utm_campaign=ludo_in_1&utm_content=a`.
///
/// Only `utm_source`, `utm_campaign` and `utm_content` are read; everything
/// else in the string (click ids, the raw text) is ignored and never stored.
/// Values are URL-decoded and truncated to Firebase's 36 character user
/// property limit. A value that is Meta's encrypted JSON payload or a click
/// identifier is replaced by the literal [ludoOpaqueAttribution] (Meta's
/// campaign data needs server-side decryption, so Firebase can only tell Meta
/// installs from other installs). Missing keys are `null`; an empty or blank
/// string, or one with none of the three keys, is [LudoInstallAttribution.none].
LudoInstallAttribution parseInstallReferrer(String raw) {
  final trimmed = raw.trim();
  if (trimmed.isEmpty) return LudoInstallAttribution.none;
  final values = <String, String>{};
  for (final part in trimmed.split('&')) {
    if (part.isEmpty) continue;
    final eq = part.indexOf('=');
    final key = _decode(eq < 0 ? part : part.substring(0, eq)).toLowerCase();
    final value = eq < 0 ? '' : _decode(part.substring(eq + 1));
    values.putIfAbsent(key, () => value.trim());
  }
  String? pick(String key) {
    final value = values[key];
    if (value == null || value.isEmpty) return null;
    if (_looksOpaque(value)) return ludoOpaqueAttribution;
    return clipUserPropertyValue(value);
  }

  return LudoInstallAttribution(
    source: pick('utm_source'),
    campaign: pick('utm_campaign'),
    content: pick('utm_content'),
  );
}

String _decode(String value) {
  try {
    return Uri.decodeQueryComponent(value);
  } on Object {
    // Malformed percent escapes: keep the text as received.
    return value;
  }
}

/// Seam over the Play Install Referrer plugin.
abstract interface class LudoInstallReferrerReader {
  /// The raw referrer string, or `null` when none could be read. Throws when
  /// the Play service is unavailable.
  Future<String?> read();
}

final class PlayLudoInstallReferrerReader implements LudoInstallReferrerReader {
  const PlayLudoInstallReferrerReader();

  @override
  Future<String?> read() async {
    final details = await pir.PlayInstallReferrer.installReferrer;
    return details.installReferrer;
  }
}

/// Reads the referrer once per install and sets the attribution user
/// properties. Returns `true` when the read completed (and the "read" flag was
/// stored), `false` when it was skipped or failed and will be retried on a
/// later launch. Never throws, never blocks beyond [timeout].
Future<bool> applyInstallAttribution({
  required LudoInstallReferrerReader reader,
  required LudoAnalytics analytics,
  required LudoAnalyticsState state,
  Duration timeout = const Duration(seconds: 10),
}) async {
  try {
    if (state.referrerRead) return false;
    final raw = await reader.read().timeout(timeout);
    final attribution = parseInstallReferrer(raw ?? '');
    if (attribution.source != null) {
      await analytics.setUserProperty(
        ludoUserPropertyInstallSource,
        attribution.source,
      );
    }
    if (attribution.campaign != null) {
      await analytics.setUserProperty(
        ludoUserPropertyInstallCampaign,
        attribution.campaign,
      );
    }
    if (attribution.content != null) {
      await analytics.setUserProperty(
        ludoUserPropertyInstallContent,
        attribution.content,
      );
    }
    await state.markReferrerRead();
    return true;
  } on Object {
    return false;
  }
}
