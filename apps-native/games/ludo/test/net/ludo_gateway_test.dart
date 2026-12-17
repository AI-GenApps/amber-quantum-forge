// Fixture-based tests for `LudoGateway`: never touches the network (a
// [FixtureLudoTransport]/[QueueLudoTransport] stands in for the real
// `dart:io` transport), and every response decoded here is built from
// `test/fixtures/ludo_route_fixture.json` — a field-for-field copy of the
// server-side fixture data in `packages/api/src/games/ludo/
// contract-regressions.test.ts`/`routes.test.ts` — so a server-side field
// rename would fail this test's decode rather than only `apps/web`'s
// TypeScript build.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_command_models.dart';
import 'package:ludo/src/net/ludo_gateway.dart';
import 'package:ludo/src/net/ludo_http.dart';
import 'package:ludo/src/net/ludo_match_models.dart';
import 'package:ludo/src/net/ludo_session_models.dart';
import 'package:ludo/src/net/ludo_wire_json.dart';

import 'ludo_test_support.dart';

Map<String, Object?> _fixture = {};

Map<String, Object?> _envelope(String key) =>
    (_fixture[key] as Map).cast<String, Object?>();

LudoNetworkConfig _config() => LudoNetworkConfig(
  apiBaseUri: Uri.parse('https://api.example.test/'),
  environment: 'debug',
);

void main() {
  setUpAll(() {
    final raw = File('test/fixtures/ludo_route_fixture.json')
        .readAsStringSync();
    _fixture = jsonDecode(raw) as Map<String, Object?>;
  });

  group('LudoGateway request shaping', () {
    test(
      'exchangeFirebaseIdToken posts idToken to /api/auth/exchange',
      () async {
        final transport = FixtureLudoTransport({
          'POST api/auth/exchange': jsonResponse(
            _envelope('auth_exchange_response'),
          ),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.exchangeFirebaseIdToken(
          'firebase-id-token',
        );
        expect(result.accessToken, 'fixture-access-token');
        expect(result.refreshToken, 'fixture-refresh-token');
        expect(result.uid, 'player-a');
        final sent = transport.requests.single;
        expect(sent.$1, 'POST api/auth/exchange');
        expect(sent.$2, {'idToken': 'firebase-id-token'});
      },
    );

    test(
      'refreshApiAccessToken decodes a response with no user field',
      () async {
        final transport = FixtureLudoTransport({
          'POST api/auth/refresh': jsonResponse(
            _envelope('auth_refresh_response'),
          ),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.refreshApiAccessToken('old-refresh-token');
        expect(result.accessToken, 'fixture-access-token-2');
        expect(result.uid, isNull);
      },
    );

    test(
      'exchangeSession sends the API access token as Authorization',
      () async {
        final responses = QueueLudoTransport({
          'POST session': [jsonResponse(_envelope('session_response'))],
        });
        final gateway = LudoGateway(config: _config(), transport: responses);
        final result = await gateway.exchangeSession(
          apiAccessToken: 'api-access-token',
        );
        expect(result.gameToken, 'fixture-game-token');
        expect(result.subject, 'player-a');
        expect(result.expiresIn, 300);
        expect(responses.requests.single.$3, 'Bearer api-access-token');
      },
    );

    test(
      'createMatch posts the create_match command and decodes match_state',
      () async {
        final transport = FixtureLudoTransport({
          'POST matches': jsonResponse({
            'match_state': _envelope('match_state'),
            'idempotent': false,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.createMatch(
          command: const LudoCreateMatchCommand(
            idempotencyKey: 'idem-1',
            mode: LudoMode.quick,
            seats: 4,
          ),
          gameToken: 'game-token',
        );
        expect(result.idempotent, isFalse);
        expect(result.matchState.matchId, 'match-1');
        expect(result.matchState.mode, LudoMode.quick);
        expect(result.matchState.players, hasLength(2));
        expect(result.matchState.players.first.tokens.first.pathPosition, -1);
        final sentBody = transport.requests.single.$2 as Map;
        expect(sentBody['type'], 'create_match');
        expect(sentBody['idempotency_key'], 'idem-1');
        expect(sentBody['mode'], 'quick');
        expect(sentBody['seats'], 4);
      },
    );

    test('getMatchState decodes a plain match_state response', () async {
      final transport = FixtureLudoTransport({
        'GET matches/match-1': jsonResponse({
          'match_state': _envelope('match_state'),
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final state = await gateway.getMatchState(
        matchId: 'match-1',
        gameToken: 'game-token',
      );
      expect(state.status, LudoMatchStatus.active);
      expect(state.winnerOrder, isEmpty);
      expect(state.deadlineAt, '2026-01-01T00:00:30.000Z');
    });

    test('getMatchView decodes match_state plus recent_events', () async {
      final transport = FixtureLudoTransport({
        'GET matches/match-1/state': jsonResponse({
          'match_view': {
            'match_id': 'match-1',
            'environment': 'debug',
            'match_state': _envelope('match_state'),
            'recent_events': _fixture['events'],
            'published_at': '2026-01-01T00:00:02.000Z',
          },
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final view = await gateway.getMatchView(
        matchId: 'match-1',
        gameToken: 'game-token',
      );
      expect(view.recentEvents, hasLength(12));
      expect(view.recentEvents.first.type, 'dice_rolled');
      expect(view.recentEvents.last.type, 'match_abandoned');
      expect(view.publishedAt, '2026-01-01T00:00:02.000Z');
    });

    test('sendCommand posts roll_dice to matches/:id/commands', () async {
      final transport = FixtureLudoTransport({
        'POST matches/match-1/commands': jsonResponse({
          'match_state': _envelope('match_state'),
          'idempotent': true,
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.sendCommand(
        command: const LudoRollDiceCommand(
          idempotencyKey: 'idem-2',
          matchId: 'match-1',
        ),
        gameToken: 'game-token',
      );
      expect(result.idempotent, isTrue);
      final sentBody = transport.requests.single.$2 as Map;
      expect(sentBody['type'], 'roll_dice');
      expect(sentBody['match_id'], 'match-1');
    });

    test(
      'createMatchmakingTicket posts mode/seat_target/idempotency_key',
      () async {
        final transport = FixtureLudoTransport({
          'POST matchmaking/tickets': jsonResponse({
            'ticket': _envelope('matchmaking_ticket'),
            'idempotent': false,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.createMatchmakingTicket(
          mode: LudoMode.classic,
          seatTarget: 4,
          idempotencyKey: 'idem-3',
          gameToken: 'game-token',
        );
        expect(result.ticket.ticketId, 'ticket-1');
        expect(result.ticket.status, LudoMatchmakingTicketStatus.searching);
        final sentBody = transport.requests.single.$2 as Map;
        expect(sentBody, {
          'mode': 'classic',
          'seat_target': 4,
          'idempotency_key': 'idem-3',
        });
      },
    );

    test(
      'cancelMatchmakingTicket sends DELETE and decodes the ticket',
      () async {
        final transport = FixtureLudoTransport({
          'DELETE matchmaking/tickets/ticket-1': jsonResponse({
            'ticket': _envelope('matchmaking_ticket'),
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final ticket = await gateway.cancelMatchmakingTicket(
          ticketId: 'ticket-1',
          gameToken: 'game-token',
        );
        expect(ticket.ticketId, 'ticket-1');
      },
    );

    test('getMatchmakingTicket sends GET and decodes the ticket', () async {
      final transport = FixtureLudoTransport({
        'GET matchmaking/tickets/ticket-1': jsonResponse({
          'ticket': _envelope('matchmaking_ticket'),
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final ticket = await gateway.getMatchmakingTicket(
        ticketId: 'ticket-1',
        gameToken: 'game-token',
      );
      expect(ticket.ticketId, 'ticket-1');
      expect(ticket.status, LudoMatchmakingTicketStatus.searching);
    });

    test('createRoom decodes room + invite_link', () async {
      final transport = FixtureLudoTransport({
        'POST rooms': jsonResponse({
          'room': _envelope('room'),
          'invite_link': 'w3dev-ludo://room/ABC123',
          'idempotent': false,
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.createRoom(
        mode: LudoMode.classic,
        seatTarget: 4,
        idempotencyKey: 'idem-4',
        gameToken: 'game-token',
      );
      expect(result.room.roomCode, 'ABC123');
      expect(result.inviteLink, 'w3dev-ludo://room/ABC123');
    });

    test(
      'createRoom omits coin_tier for a free room (unchanged body)',
      () async {
        final transport = FixtureLudoTransport({
          'POST rooms': jsonResponse({
            'room': _envelope('room'),
            'invite_link': 'w3dev-ludo://room/ABC123',
            'idempotent': false,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        await gateway.createRoom(
          mode: LudoMode.classic,
          seatTarget: 2,
          idempotencyKey: 'idem-free',
          gameToken: 'game-token',
        );
        expect(transport.requests.single.$2, {
          'mode': 'classic',
          'seat_target': 2,
          'idempotency_key': 'idem-free',
        });
      },
    );

    test(
      'createRoom and joinRoom send display_name only when a name is given',
      () async {
        final transport = FixtureLudoTransport({
          'POST rooms': jsonResponse({
            'room': _envelope('room'),
            'invite_link': 'w3dev-ludo://room/ABC123',
            'idempotent': false,
          }),
          'POST rooms/ABC123/join': jsonResponse({
            'room': _envelope('room'),
            'match_state': _envelope('match_state'),
            'idempotent': false,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        await gateway.createRoom(
          mode: LudoMode.classic,
          seatTarget: 2,
          idempotencyKey: 'idem-name',
          gameToken: 'game-token',
          displayName: 'Asha',
        );
        await gateway.joinRoom(
          roomCode: 'ABC123',
          idempotencyKey: 'idem-join',
          gameToken: 'game-token',
          displayName: '  ',
        );
        expect(
          transport.requests.first.$2,
          containsPair('display_name', 'Asha'),
        );
        expect(transport.requests.last.$2, {'idempotency_key': 'idem-join'});
      },
    );

    test('createRoom sends coin_tier when a coin table is chosen', () async {
      final transport = FixtureLudoTransport({
        'POST rooms': jsonResponse({
          'room': _envelope('room'),
          'invite_link': 'w3dev-ludo://room/ABC123',
          'idempotent': false,
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await gateway.createRoom(
        mode: LudoMode.quick,
        seatTarget: 2,
        idempotencyKey: 'idem-low',
        gameToken: 'game-token',
        coinTier: LudoCoinTier.low,
      );
      expect(transport.requests.single.$2, {
        'mode': 'quick',
        'seat_target': 2,
        'idempotency_key': 'idem-low',
        'coin_tier': 'low',
      });
    });

    test('createMatchmakingTicket sends coin_tier for every tier', () async {
      for (final tier in LudoCoinTier.values) {
        final transport = FixtureLudoTransport({
          'POST matchmaking/tickets': jsonResponse({
            'ticket': _envelope('matchmaking_ticket'),
            'idempotent': false,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        await gateway.createMatchmakingTicket(
          mode: LudoMode.classic,
          seatTarget: 2,
          idempotencyKey: 'idem-${tier.wire}',
          gameToken: 'game-token',
          coinTier: tier,
        );
        final sentBody = transport.requests.single.$2 as Map;
        expect(sentBody['coin_tier'], tier.wire);
      }
    });

    test('LudoCoinTier mirrors the server wire values and entry fees', () {
      // packages/api/src/games/ludo/economy-config.ts coinTables.
      expect(
        {for (final tier in LudoCoinTier.values) tier.wire: tier.entryFee},
        {'low': 500, 'mid': 2000, 'high': 10000},
      );
    });

    test('getRoom sends GET and decodes the room', () async {
      final transport = FixtureLudoTransport({
        'GET rooms/ABC123': jsonResponse({'room': _envelope('room')}),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final room = await gateway.getRoom(
        roomCode: 'ABC123',
        gameToken: 'game-token',
      );
      expect(room.roomCode, 'ABC123');
    });

    test('joinRoom decodes room + match_state', () async {
      final transport = FixtureLudoTransport({
        'POST rooms/ABC123/join': jsonResponse({
          'room': _envelope('room'),
          'match_state': _envelope('match_state'),
          'idempotent': false,
        }),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.joinRoom(
        roomCode: 'ABC123',
        idempotencyKey: 'idem-5',
        gameToken: 'game-token',
      );
      expect(result.room.roomCode, 'ABC123');
      expect(result.matchState.matchId, 'match-1');
    });
  });

  group('LudoGateway wallet/profile/inventory/progression (task 26e)', () {
    test('getWallet decodes coins/diamonds', () async {
      final transport = FixtureLudoTransport({
        'GET wallet': jsonResponse(_envelope('wallet_response')),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final wallet = await gateway.getWallet(gameToken: 'game-token');
      expect(wallet.coins, 500);
      expect(wallet.diamonds, 10);
      // The fixture predates the flag: absent means coin tables are off.
      expect(wallet.coinTablesEnabled, isFalse);
    });

    test('getWallet reads coin_tables_enabled, and only a literal true '
        'turns coin tables on', () async {
      Future<bool> flagFor(Object? raw) async {
        final transport = FixtureLudoTransport({
          'GET wallet': jsonResponse({
            ..._envelope('wallet_response'),
            'coin_tables_enabled': raw,
          }),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        return (await gateway.getWallet(gameToken: 'game-token'))
            .coinTablesEnabled;
      }

      expect(await flagFor(true), isTrue);
      expect(await flagFor(false), isFalse);
      expect(await flagFor(null), isFalse);
      expect(await flagFor('true'), isFalse);
      expect(await flagFor(1), isFalse);
    });

    test('getProfile decodes level/xp/xpRequiredForNextLevel', () async {
      final transport = FixtureLudoTransport({
        'GET profile': jsonResponse(_envelope('profile_response')),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final profile = await gateway.getProfile(gameToken: 'game-token');
      expect(profile.level, 3);
      expect(profile.xp, 240);
      expect(profile.xpRequiredForNextLevel, 300);
    });

    test('getInventory decodes owned inventory and the full catalog', () async {
      final transport = FixtureLudoTransport({
        'GET inventory': jsonResponse(_envelope('inventory_response')),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.getInventory(gameToken: 'game-token');
      expect(result.inventory, hasLength(1));
      expect(result.inventory.single.itemId, 'theme_default');
      expect(result.catalog, hasLength(2));
      expect(result.catalog[1].priceCoins, 2000);
      expect(result.catalog[1].priceDiamonds, isNull);
    });

    test(
      'claimXp posts the plausibility payload and decodes the result',
      () async {
        final transport = FixtureLudoTransport({
          'POST xp/claim': jsonResponse(_envelope('xp_claim_response')),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.claimXp(
          xpDelta: 100,
          claimId: 'claim-1',
          elapsedMs: 60000,
          matchesCompleted: 1,
          gameToken: 'game-token',
        );
        expect(result.levelsGained, 1);
        expect(result.level, 2);
        expect(transport.requests.single.$2, {
          'xp_delta': 100,
          'claim_id': 'claim-1',
          'elapsed_ms': 60000,
          'matches_completed': 1,
        });
      },
    );

    test('starterGrant decodes the grant result', () async {
      final transport = FixtureLudoTransport({
        'POST starter-grant': jsonResponse(_envelope('starter_grant_response')),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.starterGrant(gameToken: 'game-token');
      expect(result.granted, isTrue);
      expect(result.coins, 500);
    });

    test('claimDailyReward decodes the streak/reward result', () async {
      final transport = FixtureLudoTransport({
        'POST daily-reward/claim': jsonResponse(
          _envelope('daily_reward_claim_response'),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.claimDailyReward(gameToken: 'game-token');
      expect(result.streakDay, 1);
      expect(result.coinsGranted, 50);
    });
  });

  group('LudoGateway rewards routes (task 26h)', () {
    test('getDailyRewardStatus decodes the calendar read model', () async {
      final transport = FixtureLudoTransport({
        'GET daily-reward': jsonResponse(
          _envelope('daily_reward_status_response'),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final status = await gateway.getDailyRewardStatus(
        gameToken: 'game-token',
      );
      expect(status.claimedToday, isFalse);
      expect(status.streakDay, 2);
      expect(status.nextDay, 3);
      expect(status.calendar, hasLength(7));
      expect(status.calendar.last.diamonds, 5);
      expect(status.passActive, isTrue);
      expect(status.passBonusPercent, 50);
      expect(transport.requests.single.$1, 'GET daily-reward');
    });

    test('claimDailyReward decodes the server-applied pass bonus', () async {
      final transport = FixtureLudoTransport({
        'POST daily-reward/claim': jsonResponse(
          _envelope('daily_reward_claim_pass_response'),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.claimDailyReward(gameToken: 'game-token');
      expect(result.coinsGranted, 450);
      expect(result.bonusCoins, 150);
      expect(result.passBonusApplied, isTrue);
      expect(result.coins, 950);
    });

    test(
      'getRewardedAdsStatus decodes the allowance and SSV user id',
      () async {
        final transport = FixtureLudoTransport({
          'GET ads/rewarded/status': jsonResponse(
            _envelope('rewarded_ads_status_response'),
          ),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final status = await gateway.getRewardedAdsStatus(
          gameToken: 'game-token',
        );
        expect(status.ssvUserId, 'subject-1');
        expect(status.coins.remaining, 3);
        expect(status.coins.rewardAmount, 100);
        expect(status.diamonds.dailyCap, 2);
      },
    );

    test('a status missing a field is a protocol error', () async {
      final transport = FixtureLudoTransport({
        'GET ads/rewarded/status': jsonResponse({'ssvUserId': 'x'}),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.getRewardedAdsStatus(gameToken: 'game-token'),
        throwsA(isA<LudoProtocolException>()),
      );
    });
  });

  group('LudoGateway store routes (task 26g)', () {
    test('getInventory decodes the iap_products list', () async {
      final transport = FixtureLudoTransport({
        'GET inventory': jsonResponse(_envelope('inventory_response')),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.getInventory(gameToken: 'game-token');
      expect(result.iapProducts, hasLength(2));
      expect(result.iapProducts.first.productId, 'ludo_coins_small');
      expect(result.iapProducts.first.grantsCoins, 5500);
      expect(result.iapProducts.first.grantsDiamonds, isNull);
      expect(result.iapProducts.last.isSubscription, isTrue);
    });

    test('getInventory tolerates a server without iap_products', () async {
      final body = Map<String, Object?>.of(_envelope('inventory_response'))
        ..remove('iap_products');
      final transport = FixtureLudoTransport({
        'GET inventory': jsonResponse(body),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.getInventory(gameToken: 'game-token');
      expect(result.iapProducts, isEmpty);
    });

    test('purchaseInventoryItem posts item/currency/key and decodes the '
        'result', () async {
      final transport = FixtureLudoTransport({
        'POST inventory/purchase': jsonResponse(
          _envelope('inventory_purchase_response'),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.purchaseInventoryItem(
        itemId: 'theme_vortex',
        currency: 'coins',
        idempotencyKey: 'buy-1',
        gameToken: 'game-token',
      );
      expect(result.idempotent, isFalse);
      expect(result.item.itemId, 'theme_vortex');
      expect(result.item.acquiredVia, 'store_purchase');
      expect(result.coins, 500);
      expect(result.diamonds, 10);
      expect(transport.requests.single.$2, {
        'item_id': 'theme_vortex',
        'currency': 'coins',
        'idempotency_key': 'buy-1',
      });
    });

    test('an insufficient-balance purchase decodes into a '
        'LudoApiException', () async {
      final transport = FixtureLudoTransport({
        'POST inventory/purchase': jsonResponse(
          ludoFixtureError('ludo_insufficient_balance'),
          statusCode: 422,
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.purchaseInventoryItem(
          itemId: 'theme_vortex',
          currency: 'coins',
          idempotencyKey: 'buy-2',
          gameToken: 'game-token',
        ),
        throwsA(
          isA<LudoApiException>()
              .having((e) => e.statusCode, 'statusCode', 422)
              .having((e) => e.code, 'code', 'ludo_insufficient_balance'),
        ),
      );
    });

    test('a malformed purchase body throws LudoProtocolException', () async {
      final transport = FixtureLudoTransport({
        'POST inventory/purchase': jsonResponse({'idempotent': false}),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.purchaseInventoryItem(
          itemId: 'theme_vortex',
          currency: 'coins',
          idempotencyKey: 'buy-3',
          gameToken: 'game-token',
        ),
        throwsA(isA<LudoProtocolException>()),
      );
    });

    test(
      'syncRevenueCat decodes a synced result with an active pass',
      () async {
        final transport = FixtureLudoTransport({
          'POST revenuecat/sync': jsonResponse(
            _envelope('revenuecat_sync_response'),
          ),
        });
        final gateway = LudoGateway(config: _config(), transport: transport);
        final result = await gateway.syncRevenueCat(gameToken: 'game-token');
        expect(result.synced, isTrue);
        expect(result.grantedPurchases, 1);
        expect(result.passActive, isTrue);
      },
    );

    test('syncRevenueCat decodes the revenuecat-unavailable result', () async {
      final transport = FixtureLudoTransport({
        'POST revenuecat/sync': jsonResponse(
          _envelope('revenuecat_sync_unavailable_response'),
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      final result = await gateway.syncRevenueCat(gameToken: 'game-token');
      expect(result.synced, isFalse);
      expect(result.reason, 'revenuecat_unavailable');
      expect(result.passActive, isFalse);
    });
  });

  group('LudoGateway error decoding', () {
    test('a non-2xx response decodes into a LudoApiException', () async {
      final transport = FixtureLudoTransport({
        'GET matches/missing': jsonResponse(
          ludoFixtureError('ludo_match_not_found'),
          statusCode: 404,
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.getMatchState(matchId: 'missing', gameToken: 'game-token'),
        throwsA(
          isA<LudoApiException>()
              .having((e) => e.statusCode, 'statusCode', 404)
              .having((e) => e.code, 'code', 'ludo_match_not_found'),
        ),
      );
    });

    test('a 401 response is flagged isUnauthorized', () async {
      final transport = FixtureLudoTransport({
        'GET matches/match-1': jsonResponse(
          ludoFixtureError('ludo_authentication_required'),
          statusCode: 401,
        ),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.getMatchState(matchId: 'match-1', gameToken: 'stale-token'),
        throwsA(
          isA<LudoApiException>().having(
            (e) => e.isUnauthorized,
            'isUnauthorized',
            true,
          ),
        ),
      );
    });

    test('a malformed success body throws LudoProtocolException', () async {
      final transport = FixtureLudoTransport({
        'GET matches/match-1': jsonResponse({'unexpected': true}),
      });
      final gateway = LudoGateway(config: _config(), transport: transport);
      await expectLater(
        gateway.getMatchState(matchId: 'match-1', gameToken: 'game-token'),
        throwsA(isA<LudoProtocolException>()),
      );
    });
  });
}
