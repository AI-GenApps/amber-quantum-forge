/// The single gate for every UI-automation marker the Ludo app exposes to
/// the M2 CLI / `agent-device` (Flutter `Semantics.identifier`, which maps to
/// iOS `accessibilityIdentifier`).
///
/// Contract (M1 implements it, M2's CLI relies on it) — every identifier
/// below exists only while [ludoAutomationEnabled] is `true`, i.e. in debug
/// and profile builds, never in a release build:
///
/// - [ludoRollDiceId] on the `DiceZone` roll control (every board).
/// - [ludoTokenId] per token, a transparent hit target (online boards only).
/// - [ludoMatchIdId] a 1x1 invisible node whose label is the online match id
///   (online boards only).
/// - [ludoLocalSeatId] a 1x1 invisible node whose label is the local seat's
///   color name (online boards only).
/// - [ludoRoomCodeId] on the room code of the room waiting screen.
///
/// Every call site must go through [ludoAutomationIdentifier] (or read
/// [ludoAutomationEnabled]) so release behavior is one flag, and testable.
library;

import 'package:flutter/foundation.dart';

const ludoRollDiceId = 'ludo-roll-dice';
const ludoMatchIdId = 'ludo-match-id';
const ludoLocalSeatId = 'ludo-local-seat';
const ludoRoomCodeId = 'ludo-room-code';

/// `ludo-token-<color>-<tokenId>`; [color] is the `LudoColor` enum `.name`.
String ludoTokenId(String color, int tokenId) => 'ludo-token-$color-$tokenId';

/// Test seam: when non-null, overrides the build-mode default so a test can
/// exercise release behavior (`false`) from a debug test run. Always reset
/// to `null` in a `tearDown`.
@visibleForTesting
bool? ludoAutomationEnabledOverride;

/// Whether automation markers are rendered: `!kReleaseMode` unless a test
/// overrides it.
bool get ludoAutomationEnabled =>
    ludoAutomationEnabledOverride ?? !kReleaseMode;

/// [identifier] when automation is enabled, otherwise `null` (which leaves
/// `Semantics.identifier` unset).
String? ludoAutomationIdentifier(String identifier) =>
    ludoAutomationEnabled ? identifier : null;
