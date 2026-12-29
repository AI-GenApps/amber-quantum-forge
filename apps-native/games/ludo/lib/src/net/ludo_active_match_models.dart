/// Wire model of `GET /games/ludo/:environment/matches/active`
/// (`packages/api/src/games/ludo/active-matches.ts`): the caller's own
/// `waiting`/`active` matches in which they still hold a live seat, so the
/// lobby can offer "Resume match" after the app was killed mid-match
/// (ludo-e2e r6 S10).
library;

import 'ludo_gateway.dart' show LudoCoinTier;
import 'ludo_match_models.dart' show LudoMatchStatus, LudoMode;
import 'ludo_wire_json.dart';

final class LudoActiveMatchSummary {
  const LudoActiveMatchSummary({
    required this.matchId,
    required this.mode,
    required this.origin,
    required this.status,
    required this.seatCount,
    required this.yourSeat,
    required this.yourTurn,
    this.coinTier,
    this.friendTableId,
  });

  final String matchId;
  final String? friendTableId;
  final LudoMode mode;

  /// `room`, `matchmaking` or `direct`: which flow formed the match.
  final String origin;
  final LudoMatchStatus status;
  final int seatCount;
  final int yourSeat;
  final bool yourTurn;

  /// The coin table this match stakes, or `null` for free play.
  final LudoCoinTier? coinTier;

  /// Whether the board can be opened for it now (a `waiting` match has an
  /// incomplete roster, so it has no board yet).
  bool get isResumable => status == LudoMatchStatus.active;

  static LudoActiveMatchSummary fromWire(LudoJson value) {
    requireFields(
      value,
      {
        'match_id',
        'mode',
        'origin',
        'status',
        'seat_count',
        'your_seat',
        'seats',
        'coin_tier',
        'your_turn',
      },
      'active match',
      optional: {'turn_deadline_at', 'updated_at'},
    );
    final tier = readOptionalText(value, 'coin_tier', 16);
    return LudoActiveMatchSummary(
      friendTableId: readOptionalText(value, "friend_table_id", 36),
      matchId: readText(value, 'match_id', 128),
      mode: LudoMode.fromWire(readText(value, 'mode', 16)),
      origin: readText(value, 'origin', 32),
      status: LudoMatchStatus.fromWire(readText(value, 'status', 16)),
      seatCount: readInteger(value, 'seat_count'),
      yourSeat: readInteger(value, 'your_seat'),
      yourTurn: readBoolean(value, 'your_turn'),
      // An unknown tier (e.g. a newer server) must not drop the whole list
      // and hide the resume banner: show the match without a tier label.
      coinTier: tier == null
          ? null
          : LudoCoinTier.values
                .where((candidate) => candidate.wire == tier)
                .firstOrNull,
    );
  }

  /// Decodes the whole `{ "matches": [...] }` response.
  static List<LudoActiveMatchSummary> listFromWire(LudoJson value) {
    requireFields(value, {'matches'}, 'active matches response');
    return [
      for (final entry in asJsonList(value['matches'], 'matches'))
        fromWire(asJsonObject(entry, 'match')),
    ];
  }
}
