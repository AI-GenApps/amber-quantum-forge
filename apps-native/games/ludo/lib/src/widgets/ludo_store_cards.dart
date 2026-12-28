/// Reusable store building blocks (task 26g): currency price buttons, the
/// theme item card, the real-money offer card and the "store unavailable"
/// panel. Every control is a [Ludo3dButton] (Semantics-labelled, 48dp+).
library;

import 'package:flutter/material.dart';

import '../net/ludo_gateway.dart' show LudoCatalogItem;
import '../state/ludo_iap_state.dart';
import '../state/ludo_inventory_state.dart';
import '../state/ludo_wallet_state.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import 'ludo_3d_button.dart';
import 'ludo_panel.dart';
import 'ludo_store_theme_art.dart';

const _minTapTarget = 48.0;

IconData currencyIcon(LudoCurrency currency) =>
    currency == LudoCurrency.coins ? Icons.monetization_on : Icons.diamond;

Color currencyColor(LudoCurrency currency) => currency == LudoCurrency.coins
    ? LudoThemeTokens.gold
    : LudoThemeTokens.seatBlue;

/// "1500" -> "1,500".
String groupedNumber(int value) {
  final digits = value.toString();
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) buffer.write(',');
    buffer.write(digits[i]);
  }
  return buffer.toString();
}

/// How many more of [currency] the player needs to afford [item], or `null`
/// when they can afford it, the item has no price in that currency, or the
/// wallet has never synced (an unsynced balance is not a known balance, so
/// no affordability is claimed and the server stays the authority).
int? ludoPriceShortfall(
  LudoWalletState wallet,
  LudoCatalogItem item,
  LudoCurrency currency,
) {
  final price = item.priceIn(currency);
  if (price == null || !wallet.hasSynced) return null;
  final balance = currency == LudoCurrency.coins
      ? wallet.coins
      : wallet.diamonds;
  return balance >= price ? null : price - balance;
}

/// A price button for [item] in [currency], e.g. `[coin] 1,500`.
///
/// [secondary] draws the smaller variant used beside the primary price. A
/// non-null [shortfall] means the balance is short: the button is dimmed,
/// reads as "need N more" to screen readers, and [onPressed] must route the
/// player to get more currency rather than buy.
class LudoPriceButton extends StatelessWidget {
  const LudoPriceButton({
    super.key,
    required this.item,
    required this.currency,
    required this.onPressed,
    this.secondary = false,
    this.shortfall,
  });

  final LudoCatalogItem item;
  final LudoCurrency currency;
  final VoidCallback? onPressed;
  final bool secondary;
  final int? shortfall;

  @override
  Widget build(BuildContext context) {
    final price = item.priceIn(currency);
    if (price == null) return const SizedBox.shrink();
    final isCoins = currency == LudoCurrency.coins;
    final foreground = isCoins ? LudoThemeTokens.textOutline : Colors.white;
    final short = shortfall;
    final button = ConstrainedBox(
      constraints: BoxConstraints(
        minHeight: _minTapTarget,
        minWidth: secondary ? _minTapTarget + 8 : 0,
      ),
      child: Ludo3dButton(
        semanticLabel: short == null
            ? 'Buy ${item.displayName} for ${groupedNumber(price)} '
                  '${currency.wire}'
            : 'Not enough ${currency.wire} for ${item.displayName}. '
                  'Need ${groupedNumber(short)} more. Checks your balance.',
        onPressed: onPressed,
        color: currencyColor(currency),
        padding: EdgeInsets.symmetric(
          horizontal: secondary ? LudoThemeTokens.spaceSm : 12,
          vertical: LudoThemeTokens.spaceSm,
        ),
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                currencyIcon(currency),
                size: secondary ? 16 : 18,
                color: foreground,
              ),
              SizedBox(width: secondary ? 3 : 4),
              Text(
                groupedNumber(price),
                style: LudoTextStyles.bodyStrong.copyWith(
                  fontSize: secondary ? 13 : 15,
                  color: foreground,
                ),
              ),
            ],
          ),
        ),
      ),
    );
    return short == null ? button : Opacity(opacity: 0.55, child: button);
  }
}

/// The owned/equipped/purchasable action area shared by the card and the
/// preview sheet.
///
/// An unowned item shows one primary price button (coins when the item has a
/// coin price, otherwise diamonds) and, when it has both prices, a smaller
/// diamond secondary. Once the wallet has synced, a price the player cannot
/// afford is dimmed with a "Need N more" hint under the primary; tapping a
/// dimmed price never buys directly, it calls [onNeedMore] instead (null
/// leaves it inert); the caller re-checks the balance before routing. With an unsynced wallet every price behaves as a plain buy button.
///
/// [compact] lays the secondary beside the primary (cards); otherwise the
/// buttons stack at full width (the preview sheet).
class LudoThemeActions extends StatelessWidget {
  const LudoThemeActions({
    super.key,
    required this.item,
    required this.inventory,
    required this.onBuy,
    required this.onEquip,
    this.onNeedMore,
    this.compact = false,
  });

  final LudoCatalogItem item;
  final LudoInventoryState inventory;
  final void Function(LudoCurrency currency) onBuy;
  final VoidCallback onEquip;
  final void Function(LudoCurrency currency)? onNeedMore;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: Listenable.merge([inventory, inventory.walletState]),
      builder: (context, _) => _build(context),
    );
  }

  Widget _build(BuildContext context) {
    final busy = inventory.purchasingItemId != null;
    if (inventory.isEquipped(item)) {
      return Semantics(
        label: '${item.displayName} equipped',
        excludeSemantics: true,
        child: Container(
          key: Key('store-item-${item.itemId}-equipped'),
          constraints: const BoxConstraints(minHeight: _minTapTarget - 8),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: LudoThemeTokens.seatGreen.withValues(alpha: 0.25),
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            border: Border.all(color: LudoThemeTokens.seatGreen, width: 2),
          ),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.check_circle,
                  size: 18,
                  color: LudoThemeTokens.seatGreen,
                ),
                const SizedBox(width: 6),
                Text(
                  'Equipped',
                  style: LudoTextStyles.bodyStrong.copyWith(fontSize: 14),
                ),
              ],
            ),
          ),
        ),
      );
    }
    if (inventory.isOwned(item)) {
      return ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _minTapTarget),
        child: Ludo3dButton(
          key: Key('store-item-${item.itemId}-equip'),
          semanticLabel: 'Equip ${item.displayName}',
          onPressed: onEquip,
          color: LudoThemeTokens.seatGreen,
          padding: const EdgeInsets.symmetric(
            horizontal: LudoThemeTokens.spaceMd,
            vertical: LudoThemeTokens.spaceSm,
          ),
          child: Center(
            child: Text(
              'Equip',
              style: LudoTextStyles.bodyStrong.copyWith(color: Colors.white),
            ),
          ),
        ),
      );
    }
    final currencies = [
      for (final currency in LudoCurrency.values)
        if (item.priceIn(currency) != null) currency,
    ];
    if (currencies.isEmpty) return const SizedBox.shrink();
    Widget button(LudoCurrency currency, {required bool secondary}) {
      final shortfall = ludoPriceShortfall(
        inventory.walletState,
        item,
        currency,
      );
      final route = onNeedMore;
      return LudoPriceButton(
        key: Key('store-item-${item.itemId}-buy-${currency.wire}'),
        item: item,
        currency: currency,
        secondary: secondary,
        shortfall: shortfall,
        onPressed: busy
            ? null
            : shortfall == null
            ? () => onBuy(currency)
            : route == null
            ? null
            : () => route(currency),
      );
    }

    final primaryCurrency = currencies.first;
    final primaryShortfall = ludoPriceShortfall(
      inventory.walletState,
      item,
      primaryCurrency,
    );
    final primary = button(primaryCurrency, secondary: false);
    final secondary = currencies.length > 1
        ? button(currencies[1], secondary: true)
        : null;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (primaryShortfall != null)
          _NeedMoreHint(
            key: Key('store-item-${item.itemId}-need'),
            currency: primaryCurrency,
            amount: primaryShortfall,
          ),
        if (secondary == null)
          primary
        else if (compact)
          Row(
            children: [
              Expanded(child: primary),
              const SizedBox(width: 6),
              secondary,
            ],
          )
        else ...[
          primary,
          const SizedBox(height: LudoThemeTokens.spaceSm),
          secondary,
        ],
      ],
    );
  }
}

/// "Need 600 more" under a dimmed price, tinted by the currency's icon.
class _NeedMoreHint extends StatelessWidget {
  const _NeedMoreHint({
    super.key,
    required this.currency,
    required this.amount,
  });

  final LudoCurrency currency;
  final int amount;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 2),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              currencyIcon(currency),
              size: 13,
              color: currencyColor(currency),
            ),
            const SizedBox(width: 3),
            Text(
              'Need ${groupedNumber(amount)} more',
              maxLines: 1,
              style: LudoTextStyles.caption,
            ),
          ],
        ),
      ),
    );
  }
}

/// The grid's pixel height for one theme card at the ambient text scale:
/// art, name and a 48dp action row stay readable without clipping when the
/// player's system font is larger.
double ludoThemeCardExtent(BuildContext context) {
  final scale = MediaQuery.textScalerOf(context).scale(14) / 14;
  return 150 + 50 * scale.clamp(1.0, 2.0);
}

/// One theme item: art, name, ownership state and actions. Tapping the art
/// or name opens the preview. Owned items carry a check badge; the equipped
/// item gets a green frame and an "Equipped" label.
class LudoThemeCard extends StatelessWidget {
  const LudoThemeCard({
    super.key,
    required this.item,
    required this.inventory,
    required this.onPreview,
    required this.onBuy,
    required this.onEquip,
    this.onNeedMore,
  });

  final LudoCatalogItem item;
  final LudoInventoryState inventory;
  final VoidCallback onPreview;
  final void Function(LudoCurrency currency) onBuy;
  final VoidCallback onEquip;
  final void Function(LudoCurrency currency)? onNeedMore;

  @override
  Widget build(BuildContext context) {
    final category = item.category ?? LudoThemeCategory.dice;
    final owned = inventory.isOwned(item);
    final equipped = inventory.isEquipped(item);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
        border: Border.all(
          color: equipped ? LudoThemeTokens.seatGreen : LudoThemeTokens.gold,
          width: 3,
        ),
        boxShadow: LudoThemeTokens.shadowPanel,
        gradient: const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            LudoThemeTokens.backgroundMidBlue,
            LudoThemeTokens.backgroundDeepBlue,
          ],
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
        child: Stack(
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Semantics(
                  button: true,
                  label: 'Preview ${item.displayName}',
                  excludeSemantics: true,
                  child: InkWell(
                    key: Key('store-item-${item.itemId}-preview'),
                    onTap: onPreview,
                    borderRadius: BorderRadius.circular(
                      LudoThemeTokens.radiusSm,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SizedBox(
                          height: 92,
                          child: Center(
                            child: LudoStoreThemeArt(
                              itemId: item.itemId,
                              category: category,
                              size: const Size.square(84),
                              boardItemId: inventory.equippedId(
                                LudoThemeCategory.board,
                              ),
                            ),
                          ),
                        ),
                        Text(
                          item.displayName,
                          textAlign: TextAlign.center,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: LudoTextStyles.bodyStrong.copyWith(
                            fontSize: 14,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Spacer(),
                LudoThemeActions(
                  item: item,
                  inventory: inventory,
                  onBuy: onBuy,
                  onEquip: onEquip,
                  onNeedMore: onNeedMore,
                  compact: true,
                ),
              ],
            ),
            if (owned)
              Positioned(
                top: 0,
                left: 0,
                child: _OwnedBadge(
                  key: Key('store-item-${item.itemId}-state'),
                  itemName: item.displayName,
                ),
              ),
            const Positioned(
              top: 0,
              right: 0,
              child: ExcludeSemantics(
                child: Icon(Icons.zoom_in, size: 20, color: Colors.white70),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The green check that marks an owned item on its card.
class _OwnedBadge extends StatelessWidget {
  const _OwnedBadge({super.key, required this.itemName});

  final String itemName;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: '$itemName owned',
      excludeSemantics: true,
      child: Container(
        width: 22,
        height: 22,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: LudoThemeTokens.seatGreen,
          border: Border.all(color: LudoThemeTokens.textOutline, width: 1.5),
        ),
        child: const Icon(Icons.check, size: 14, color: Colors.white),
      ),
    );
  }
}

/// A slim "Equipped: NAME" strip shown above a theme grid.
class LudoEquippedStrip extends StatelessWidget {
  const LudoEquippedStrip({
    super.key,
    required this.item,
    required this.boardItemId,
  });

  final LudoCatalogItem item;
  final String boardItemId;

  @override
  Widget build(BuildContext context) {
    final category = item.category ?? LudoThemeCategory.dice;
    return Semantics(
      container: true,
      label: 'Equipped: ${item.displayName}',
      excludeSemantics: true,
      child: Container(
        constraints: const BoxConstraints(minHeight: 36),
        padding: const EdgeInsets.symmetric(
          horizontal: LudoThemeTokens.spaceSm,
          vertical: 3,
        ),
        decoration: BoxDecoration(
          color: LudoThemeTokens.seatGreen.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
          border: Border.all(color: LudoThemeTokens.seatGreen, width: 2),
        ),
        child: Row(
          children: [
            LudoStoreThemeArt(
              itemId: item.itemId,
              category: category,
              size: const Size.square(26),
              boardItemId: boardItemId,
            ),
            const SizedBox(width: LudoThemeTokens.spaceSm),
            Expanded(
              child: Text(
                'Equipped: ${item.displayName}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: LudoTextStyles.bodyStrong.copyWith(fontSize: 14),
              ),
            ),
            const Icon(
              Icons.check_circle,
              size: 20,
              color: LudoThemeTokens.seatGreen,
            ),
          ],
        ),
      ),
    );
  }
}

/// A real-money offer (currency pack or Vortex Pass).
class LudoOfferCard extends StatelessWidget {
  const LudoOfferCard({
    super.key,
    required this.offer,
    required this.onBuy,
    required this.busy,
    this.perks = const [],
    this.owned = false,
  });

  final LudoIapOffer offer;
  final VoidCallback onBuy;
  final bool busy;
  final List<String> perks;
  final bool owned;

  @override
  Widget build(BuildContext context) {
    final grants = <String>[
      if (offer.grantsCoins != null)
        '+${groupedNumber(offer.grantsCoins!)} coins',
      if (offer.grantsDiamonds != null)
        '+${groupedNumber(offer.grantsDiamonds!)} diamonds',
    ];
    return LudoPanel(
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(offer.title, style: LudoTextStyles.bodyStrong),
                for (final line in [...grants, ...perks])
                  Text(line, style: LudoTextStyles.caption),
              ],
            ),
          ),
          const SizedBox(width: LudoThemeTokens.spaceSm),
          if (owned)
            Text('Active', style: LudoTextStyles.bodyStrong)
          else
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: _minTapTarget),
              child: Ludo3dButton(
                key: Key('store-offer-${offer.productId}-buy'),
                semanticLabel: 'Buy ${offer.title} for ${offer.priceString}',
                onPressed: busy ? null : onBuy,
                padding: const EdgeInsets.symmetric(
                  horizontal: LudoThemeTokens.spaceMd,
                  vertical: LudoThemeTokens.spaceSm,
                ),
                child: Text(
                  offer.priceString,
                  style: LudoTextStyles.bodyStrong.copyWith(
                    color: LudoThemeTokens.textOutline,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The shared "store unavailable" state: a titled panel with an
/// explanation and an optional retry action.
class LudoStoreNotice extends StatelessWidget {
  const LudoStoreNotice({
    super.key,
    required this.title,
    required this.message,
    this.onRetry,
  });

  final String title;
  final String message;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(LudoThemeTokens.spaceMd),
      child: Align(
        alignment: Alignment.topCenter,
        child: Semantics(
          container: true,
          label: '$title. $message',
          child: LudoPanel(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.storefront,
                  size: 40,
                  color: LudoThemeTokens.gold,
                ),
                const SizedBox(height: LudoThemeTokens.spaceSm),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  style: LudoTextStyles.displaySmall,
                ),
                const SizedBox(height: LudoThemeTokens.spaceSm),
                Text(
                  message,
                  textAlign: TextAlign.center,
                  style: LudoTextStyles.body,
                ),
                if (onRetry != null) ...[
                  const SizedBox(height: LudoThemeTokens.spaceMd),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minHeight: _minTapTarget),
                    child: Ludo3dButton(
                      semanticLabel: 'Retry',
                      onPressed: onRetry,
                      child: Text(
                        'Retry',
                        style: LudoTextStyles.bodyStrong.copyWith(
                          color: LudoThemeTokens.textOutline,
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
