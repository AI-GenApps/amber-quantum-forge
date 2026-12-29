import 'ludo_wire_json.dart';

typedef FriendSeat = ({
  String? key,
  String name,
  bool me,
  bool ready,
  int wins,
});
typedef FriendRequest = ({String key, String name});
typedef TableCall = Future<List<FriendsTable>> Function(LudoJson command);

class FriendsTable {
  FriendsTable.fromWire(LudoJson data)
    : id = readText(data, 'id', 36),
      owner = data['owner'] == true,
      key = readOptionalText(data, 'key', 36),
      suffix = readOptionalText(data, 'suffix', 4),
      pending = data['pending'] == true,
      code = readOptionalText(data, 'code', 8),
      inviteMs = readOptionalInteger(data, 'inviteMs'),
      matchId = readOptionalText(data, 'matchId', 128),
      round = readOptionalInteger(data, 'round') ?? 0,
      revision = readOptionalInteger(data, 'revision') ?? 0,
      games = readOptionalInteger(data, 'games') ?? 0,
      members = [
        for (final entry in asJsonList(
          data['members'] ?? [],
          'members',
        ).map((e) => asJsonObject(e, 'member')))
          (
            key: readOptionalText(entry, 'key', 36),
            name: readText(entry, 'name', 128),
            me: readBoolean(entry, 'me'),
            ready: readBoolean(entry, 'ready'),
            wins: readInteger(entry, 'wins'),
          ),
      ],
      requests = [
        for (final entry in asJsonList(
          data['requests'] ?? [],
          'requests',
        ).map((e) => asJsonObject(e, 'request')))
          (name: readText(entry, 'name', 128), key: readText(entry, 'key', 36)),
      ] {
    if (!pending &&
        (members.isEmpty ||
            members.length > 4 ||
            members.where((m) => m.me).length != 1)) {
      throw const LudoProtocolException('Invalid table roster');
    }
  }
  final String id;
  final bool owner, pending;
  final String? key, suffix, code, matchId;
  final int? inviteMs;
  final int round, revision, games;
  final List<FriendSeat> members;
  final List<FriendRequest> requests;
  String get title => owner ? 'Your table' : "${members.first.name}’s table";
  LudoJson command(String action) => {
    'action': action,
    'id': id,
    'round': round,
    'revision': revision,
    if (matchId != null) 'matchId': matchId,
  };
}
