/// The level curve, mirrored from the server's `economy-config.ts`
/// (`xpRequiredForLevel`, `cumulativeXpForLevel`).
///
/// The server's `xp` is LIFETIME XP (cumulative since level 1), while
/// `xpRequiredForNextLevel` is only the XP span of the player's current
/// level. So the XP "into" the current level is `xp - cumulative(level)`,
/// which the server never sends; this file derives it.
///
/// The curve may change on the server. Every consumer must therefore check
/// the server's own `xpRequiredForNextLevel` against [ludoXpRequiredForLevel]
/// (see [ludoXpIntoLevel]) and show nothing derived when they disagree.
library;

import 'dart:math' as math;

/// `100 * level^1.6`, rounded to the nearest 10. The JS is
/// `Math.round(raw / 10) * 10`; for positive numbers Dart's `round()`
/// (half away from zero) is the same as `Math.round` (half up).
int ludoXpRequiredForLevel(int level) {
  if (level < 1) {
    throw RangeError.value(level, 'level', 'must be a positive integer');
  }
  final raw = 100 * math.pow(level, 1.6);
  return (raw / 10).round() * 10;
}

/// Total XP needed to reach [level] from level 1 (0 for level 1).
int ludoCumulativeXpForLevel(int level) {
  if (level < 1) {
    throw RangeError.value(level, 'level', 'must be a positive integer');
  }
  var total = 0;
  for (var step = 1; step < level; step++) {
    total += ludoXpRequiredForLevel(step);
  }
  return total;
}

/// XP earned inside [level], from lifetime [xp], or `null` when it cannot be
/// stated honestly: the server's [serverXpRequired] differs from this app's
/// curve for [level] (the server curve changed), or [xp] does not fall inside
/// [level] (stale or inconsistent values).
int? ludoXpIntoLevel({
  required int level,
  required int xp,
  required int serverXpRequired,
}) {
  if (level < 1) return null;
  final required = ludoXpRequiredForLevel(level);
  if (serverXpRequired != required) return null;
  final into = xp - ludoCumulativeXpForLevel(level);
  if (into < 0 || into >= required) return null;
  return into;
}
