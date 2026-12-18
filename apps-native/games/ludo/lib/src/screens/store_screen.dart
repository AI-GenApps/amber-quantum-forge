/// The store screen (task 26g): Dice / Tokens / Boards theme tabs bought
/// with coins or diamonds through the server, plus Packs (coin and diamond
/// bundles) and Pass tabs bought with real money through RevenueCat.
///
/// Header: wallet chips and a small gift pill live in the app bar, the five
/// tabs share the width evenly with owned counts, and the theme tabs add an
/// "Equipped: NAME" strip above a dense two-column grid.
///
/// The real-money tabs degrade to a "Store unavailable" state when
/// RevenueCat is not configured; the theme tabs never depend on it. Theme
/// art reads the manifest `store_<itemId>` slot first and falls back to
/// code-drawn art (see `ludo_store_theme_art.dart`).
library;

import 'dart:async';

import 'package:flutter/material.dart';

import '../assets/ludo_art_manifest.dart';
import '../net/ludo_gateway.dart' show LudoCatalogItem;
import '../state/ludo_iap_state.dart';
import '../state/ludo_inventory_state.dart';
import '../state/ludo_wallet_state.dart';
import '../state/reduced_motion_setting.dart';
import '../theme/ludo_background_painter.dart';
import '../theme/ludo_text_styles.dart';
import '../theme/ludo_theme_tokens.dart';
import '../widgets/ludo_3d_button.dart';
import '../widgets/ludo_dialog_frame.dart';
import '../widgets/ludo_panel.dart';
import '../widgets/ludo_store_cards.dart';
import '../widgets/ludo_theme_preview_sheet.dart';
import '../widgets/ludo_wallet_hud.dart';
import 'daily_reward_launcher.dart' show resolveRewardsAdsService;

const _minTapTarget = 48.0;

/// Side inset shared by the Equipped strip and the card grid.
const _gridInset = 12.0;

const _passPerks = [
  '+50% daily reward coins',
  '1 free theme every month',
  'Exclusive Vortex dice theme',
];

/// "Packs" rather than "Coins": the tab sells diamond packs too, and a
/// player hunting for diamonds must not have to guess they live under Coins.
const storeTabLabels = ['Dice', 'Tokens', 'Boards', 'Packs', 'Pass'];

const _themeCategories = [
  LudoThemeCategory.dice,
  LudoThemeCategory.token,
  LudoThemeCategory.board,
];

/// Index of the Packs tab in [storeTabLabels].
const _packsTabIndex = 3;

class StoreScreen extends StatefulWidget {
  const StoreScreen({
    super.key,
    this.walletState,
    this.inventory,
    this.iap,
    this.reducedMotion,
    this.autoLoad = true,
    this.onOpenRewards,
    this.offersRewardedAds,
  });

  /// The wallet whose balances the HUD row shows; `null` hides the row.
  final LudoWalletState? walletState;

  /// `null` when no online client exists (no API URL or Firebase): the
  /// whole store then shows its unavailable state.
  final LudoInventoryState? inventory;

  /// `null` behaves like a RevenueCat-absent build.
  final LudoIapState? iap;

  final ReducedMotionSetting? reducedMotion;

  /// Test seam: skip the initial `load()` calls on pre-loaded states.
  final bool autoLoad;

  /// Task 26h: opens the daily rewards / watch-an-ad screen. `null` hides
  /// the "Free coins" button.
  final VoidCallback? onOpenRewards;

  /// Whether rewarded ads are configured; without them the button offers
  /// only the daily rewards. `null` (the default) asks the ads service.
  final bool? offersRewardedAds;

  @override
  State<StoreScreen> createState() => _StoreScreenState();
}

class _StoreScreenState extends State<StoreScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  int _lastTabIndex = 0;
  String? _message;
  bool _messageIsError = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: storeTabLabels.length, vsync: this)
      ..addListener(_onTabChanged);
    if (widget.autoLoad) unawaited(_load());
  }

  @override
  void dispose() {
    _tabController
      ..removeListener(_onTabChanged)
      ..dispose();
    super.dispose();
  }

  /// The status banner describes the last action on the tab it happened on,
  /// so it must not follow the player to another tab (a stale "Not enough
  /// coins" or "Purchase cancelled" would otherwise read as that tab's
  /// result). Covers taps and swipes: the controller index changes in both.
  void _onTabChanged() {
    final index = _tabController.index;
    if (index == _lastTabIndex) return;
    _lastTabIndex = index;
    if (_message == null) return;
    setState(() {
      _message = null;
      _messageIsError = false;
    });
  }

  Future<void> _load() async {
    // Refresh the wallet in the background: the cached balance may predate
    // coins the server granted since (a pack whose sync was pending). It
    // never blocks the catalog and only repaints if a number changed.
    unawaited(_wallet?.refresh());
    await widget.inventory?.load();
    await widget.iap?.load();
  }

  LudoWalletState? get _wallet =>
      widget.inventory?.walletState ?? widget.walletState;

  void _say(String message, {bool error = false}) {
    if (!mounted) return;
    setState(() {
      _message = message;
      _messageIsError = error;
    });
  }

  Future<void> _confirmAndBuy(
    LudoCatalogItem item,
    LudoCurrency currency,
  ) async {
    final inventory = widget.inventory;
    final price = item.priceIn(currency);
    if (inventory == null || price == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => LudoFramedDialog(
        child: LudoDialogFrame(
          title: 'Confirm purchase',
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'Buy ${item.displayName} for ${groupedNumber(price)} '
                '${currency.wire}?',
                textAlign: TextAlign.center,
                style: LudoTextStyles.body,
              ),
              const SizedBox(height: LudoThemeTokens.spaceMd),
              Row(
                children: [
                  Expanded(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(
                        minHeight: _minTapTarget,
                      ),
                      child: Ludo3dButton(
                        key: const Key('store-confirm-cancel'),
                        semanticLabel: 'Cancel',
                        color: LudoThemeTokens.backgroundMidBlue,
                        onPressed: () => Navigator.of(context).pop(false),
                        child: Center(
                          child: Text(
                            'Cancel',
                            style: LudoTextStyles.bodyStrong,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: LudoThemeTokens.spaceSm),
                  Expanded(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(
                        minHeight: _minTapTarget,
                      ),
                      child: Ludo3dButton(
                        key: const Key('store-confirm-buy'),
                        semanticLabel: 'Confirm purchase',
                        onPressed: () => Navigator.of(context).pop(true),
                        child: Center(
                          child: Text(
                            'Buy',
                            style: LudoTextStyles.bodyStrong.copyWith(
                              color: LudoThemeTokens.textOutline,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
    if (confirmed != true || !mounted) return;
    final outcome = await inventory.purchase(item, currency);
    switch (outcome) {
      case LudoPurchaseOutcome.success:
        _say('Purchased ${item.displayName}! Tap Equip to use it.');
      case LudoPurchaseOutcome.insufficientBalance:
        _say(
          'Not enough ${currency.wire} for ${item.displayName}.',
          error: true,
        );
      case LudoPurchaseOutcome.alreadyOwned:
        _say('You already own ${item.displayName}.');
      case LudoPurchaseOutcome.offline:
        _say('Can\'t reach the store. Check your connection.', error: true);
      case LudoPurchaseOutcome.busy:
        break;
      case LudoPurchaseOutcome.itemUnavailable:
      case LudoPurchaseOutcome.failed:
        _say('Purchase failed. Nothing was charged.', error: true);
    }
  }

  Future<void> _equip(LudoCatalogItem item) async {
    final inventory = widget.inventory;
    if (inventory == null) return;
    if (await inventory.equip(item)) _say('${item.displayName} equipped.');
  }

  void _preview(LudoCatalogItem item) {
    final inventory = widget.inventory;
    if (inventory == null) return;
    unawaited(
      showLudoThemePreviewSheet(
        context,
        item: item,
        inventory: inventory,
        reducedMotion: widget.reducedMotion,
        onBuy: (currency) => unawaited(_confirmAndBuy(item, currency)),
        onEquip: () => _equip(item),
        onNeedMore: (currency) =>
            unawaited(_onShortPriceTapped(item, currency)),
      ),
    );
  }

  /// True while a tapped short price is re-checking the balance; repeat
  /// taps are ignored meanwhile.
  bool _checkingBalance = false;

  /// A price that looked short was tapped. The cached balance may be stale,
  /// so before sending the player to buy a pack:
  /// - a known-pending purchase sync is retried first, and if it is still
  ///   pending we only say the balance is updating (never route to Packs,
  ///   which would invite a second real-money purchase);
  /// - the wallet is refreshed; if the price is now affordable, or the
  ///   refresh failed (the cached number is not trusted), the normal
  ///   confirm dialog opens and the server decides;
  /// - only a freshly confirmed shortfall goes to the Packs tab.
  Future<void> _onShortPriceTapped(
    LudoCatalogItem item,
    LudoCurrency currency,
  ) async {
    final wallet = _wallet;
    if (_checkingBalance || wallet == null) return;
    setState(() => _checkingBalance = true);
    try {
      final iap = widget.iap;
      if (iap != null && iap.syncPending) await iap.load();
      if (iap != null && iap.syncPending) {
        _say('Your balance is still updating. Try again in a moment.');
        return;
      }
      await wallet.refresh();
    } finally {
      if (mounted) setState(() => _checkingBalance = false);
    }
    if (!mounted) return;
    if (wallet.isOffline ||
        ludoPriceShortfall(wallet, item, currency) == null) {
      await _confirmAndBuy(item, currency);
      return;
    }
    _goToPacks();
  }

  /// Sends the player to the Packs tab, where coins and diamonds are sold.
  void _goToPacks() {
    if (!mounted) return;
    _tabController.animateTo(_packsTabIndex);
  }

  Future<void> _buyOffer(LudoIapOffer offer) async {
    final outcome = await widget.iap?.buy(offer) ?? LudoIapOutcome.unavailable;
    _sayIap(outcome, 'Purchase');
  }

  Future<void> _restore() async {
    final outcome = await widget.iap?.restore() ?? LudoIapOutcome.unavailable;
    _sayIap(outcome, 'Restore');
  }

  void _sayIap(LudoIapOutcome outcome, String what) {
    switch (outcome) {
      case LudoIapOutcome.success:
        _say('$what complete. Your balance is up to date.');
      case LudoIapOutcome.cancelled:
        _say('$what cancelled. Nothing was charged.');
      case LudoIapOutcome.syncPending:
        _say(
          '$what went through. Your balance will update once we confirm it.',
        );
      case LudoIapOutcome.busy:
        break;
      case LudoIapOutcome.unavailable:
      case LudoIapOutcome.failed:
        _say('$what failed. Try again later.', error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final inventory = widget.inventory;
    final wallet = widget.walletState;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 48,
        title: const Text('Store'),
        actions: [
          if (inventory != null &&
              (wallet != null || widget.onOpenRewards != null))
            Padding(
              padding: const EdgeInsets.only(right: LudoThemeTokens.spaceSm),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: MediaQuery.sizeOf(context).width * 0.64,
                ),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (wallet != null)
                        LudoWalletHud(
                          wallet: wallet,
                          reducedMotion: widget.reducedMotion,
                          showLevel: false,
                        ),
                      if (wallet != null && widget.onOpenRewards != null)
                        const SizedBox(width: LudoThemeTokens.spaceSm),
                      if (widget.onOpenRewards != null) _freeCoinsPill(),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
      body: LudoBackground(
        child: SafeArea(
          child: inventory == null
              ? const LudoStoreNotice(
                  title: 'Store unavailable',
                  message:
                      'The store needs an online connection, which is not '
                      'available in this build.',
                )
              : Stack(
                  children: [
                    Column(
                      children: [
                        AnimatedBuilder(
                          animation: inventory,
                          builder: (context, _) => _tabBar(inventory),
                        ),
                        if (_message != null) _messageBanner(),
                        Expanded(
                          child: AnimatedBuilder(
                            animation: Listenable.merge([
                              inventory,
                              ?widget.iap,
                            ]),
                            builder: (context, _) => TabBarView(
                              controller: _tabController,
                              children: [
                                _themeTab(inventory, LudoThemeCategory.dice),
                                _themeTab(inventory, LudoThemeCategory.token),
                                _themeTab(inventory, LudoThemeCategory.board),
                                _packsTab(),
                                _passTab(),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_checkingBalance)
                      Positioned(
                        top: 0,
                        left: 0,
                        right: 0,
                        child: Semantics(
                          liveRegion: true,
                          label: 'Checking your balance',
                          child: LinearProgressIndicator(
                            key: const Key('store-checking-balance'),
                            minHeight: 3,
                            // A still half-filled bar under reduced motion.
                            value: (widget.reducedMotion?.value ?? false)
                                ? 0.5
                                : null,
                            color: LudoThemeTokens.gold,
                            backgroundColor: Colors.transparent,
                          ),
                        ),
                      ),
                  ],
                ),
        ),
      ),
    );
  }

  /// Five tabs sharing the width evenly. A theme tab adds "owned/total" under
  /// its name once the catalog is loaded; Packs and Pass have nothing to
  /// count, so they stay a single line.
  Widget _tabBar(LudoInventoryState inventory) {
    final scaler = MediaQuery.textScalerOf(context);
    final tabHeight = (scaler.scale(13) * 1.3 + scaler.scale(11) * 1.3 + 8)
        .clamp(40.0, 96.0);
    String? count(int index) {
      if (index >= _themeCategories.length || inventory.catalog.isEmpty) {
        return null;
      }
      final items = inventory.itemsIn(_themeCategories[index]);
      if (items.isEmpty) return null;
      final owned = items.where(inventory.isOwned).length;
      return '$owned/${items.length}';
    }

    return TabBar(
      controller: _tabController,
      indicatorColor: LudoThemeTokens.gold,
      labelColor: LudoThemeTokens.gold,
      unselectedLabelColor: LudoThemeTokens.textOnDark,
      labelPadding: EdgeInsets.zero,
      labelStyle: LudoTextStyles.bodyStrong.copyWith(fontSize: 13),
      unselectedLabelStyle: LudoTextStyles.bodyStrong.copyWith(fontSize: 13),
      tabs: [
        for (var i = 0; i < storeTabLabels.length; i++)
          Tab(
            key: Key('store-tab-${storeTabLabels[i].toLowerCase()}'),
            height: tabHeight,
            child: Semantics(
              label: count(i) == null
                  ? storeTabLabels[i]
                  : '${storeTabLabels[i]}, ${count(i)!.replaceFirst('/', ' of ')} owned',
              excludeSemantics: true,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(storeTabLabels[i], maxLines: 1),
                  if (count(i) case final c?)
                    Text(
                      c,
                      key: Key(
                        'store-tab-count-${storeTabLabels[i].toLowerCase()}',
                      ),
                      maxLines: 1,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  /// A small gold gift pill in the app bar. Opens the daily rewards / watch
  /// an ad screen, exactly what the old full-width "Free coins" bar opened,
  /// and is shown under the same condition (a rewards opener was supplied).
  /// No badge dot: this screen does not know whether a reward is waiting.
  Widget _freeCoinsPill() {
    final ads =
        widget.offersRewardedAds ?? resolveRewardsAdsService().isAvailable;
    return Semantics(
      button: true,
      label: ads ? 'Free coins and daily rewards' : 'Daily rewards',
      excludeSemantics: true,
      child: GestureDetector(
        key: const Key('store-free-coins'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          unawaited(LudoArtManifest.sfxButton());
          widget.onOpenRewards?.call();
        },
        child: SizedBox(
          width: _minTapTarget,
          height: _minTapTarget,
          child: Center(
            child: Container(
              width: 44,
              height: 34,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(LudoThemeTokens.radiusPill),
                gradient: const LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [LudoThemeTokens.gold, LudoThemeTokens.goldDeep],
                ),
                border: Border.all(
                  color: LudoThemeTokens.textOutline,
                  width: 1.5,
                ),
              ),
              child: const Icon(
                Icons.card_giftcard,
                size: 20,
                color: LudoThemeTokens.textOutline,
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _messageBanner() {
    return Padding(
      padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
      child: Semantics(
        liveRegion: true,
        label: _message,
        excludeSemantics: true,
        child: Container(
          key: const Key('store-message'),
          width: double.infinity,
          padding: const EdgeInsets.all(LudoThemeTokens.spaceSm),
          decoration: BoxDecoration(
            color:
                (_messageIsError
                        ? LudoThemeTokens.seatRed
                        : LudoThemeTokens.seatGreen)
                    .withValues(alpha: 0.3),
            borderRadius: BorderRadius.circular(LudoThemeTokens.radiusMd),
            border: Border.all(
              color: _messageIsError
                  ? LudoThemeTokens.seatRed
                  : LudoThemeTokens.seatGreen,
              width: 2,
            ),
          ),
          child: Text(
            _message!,
            textAlign: TextAlign.center,
            style: LudoTextStyles.body,
          ),
        ),
      ),
    );
  }

  Widget _themeTab(LudoInventoryState inventory, LudoThemeCategory category) {
    final items = inventory.itemsIn(category);
    if (inventory.catalog.isEmpty) {
      if (inventory.status == LudoInventoryLoadStatus.failed) {
        return LudoStoreNotice(
          title: 'Can\'t load the store',
          message: 'Check your connection and try again.',
          onRetry: () => unawaited(inventory.refresh()),
        );
      }
      return Center(
        child: Text(
          'Loading store...',
          key: const Key('store-loading'),
          style: LudoTextStyles.body,
        ),
      );
    }
    LudoCatalogItem? equippedItem;
    final equippedId = inventory.equippedId(category);
    for (final item in items) {
      if (item.itemId == equippedId) equippedItem = item;
    }
    return Column(
      children: [
        if (equippedItem != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(_gridInset, 6, _gridInset, 0),
            child: LudoEquippedStrip(
              key: const Key('store-equipped-strip'),
              item: equippedItem,
              boardItemId: inventory.equippedId(LudoThemeCategory.board),
            ),
          ),
        Expanded(
          child: GridView.builder(
            key: Key('store-grid-${category.wire}'),
            padding: const EdgeInsets.fromLTRB(
              _gridInset,
              6,
              _gridInset,
              LudoThemeTokens.spaceMd,
            ),
            gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 2,
              mainAxisSpacing: LudoThemeTokens.spaceSm,
              crossAxisSpacing: LudoThemeTokens.spaceSm,
              mainAxisExtent: ludoThemeCardExtent(context),
            ),
            itemCount: items.length,
            itemBuilder: (context, index) {
              final item = items[index];
              return LudoThemeCard(
                item: item,
                inventory: inventory,
                onPreview: () => _preview(item),
                onBuy: (currency) => unawaited(_confirmAndBuy(item, currency)),
                onEquip: () => unawaited(_equip(item)),
                onNeedMore: (currency) =>
                    unawaited(_onShortPriceTapped(item, currency)),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget? _iapGate() {
    final iap = widget.iap;
    if (iap == null || iap.availability == LudoIapAvailability.unavailable) {
      return const LudoStoreNotice(
        key: Key('store-unavailable'),
        title: 'Store unavailable',
        message:
            'Real-money purchases are not available in this build. Coin '
            'and diamond items still work.',
      );
    }
    if (iap.availability == LudoIapAvailability.loading) {
      return Center(
        child: Text(
          'Loading offers...',
          key: const Key('store-offers-loading'),
          style: LudoTextStyles.body,
        ),
      );
    }
    if (iap.availability == LudoIapAvailability.error) {
      return LudoStoreNotice(
        title: 'Can\'t load offers',
        message: 'Check your connection and try again.',
        onRetry: () => unawaited(iap.load()),
      );
    }
    return null;
  }

  Widget _packsTab() {
    final gate = _iapGate();
    if (gate != null) return gate;
    final iap = widget.iap!;
    final order = {
      for (var i = 0; i < iap.inventoryState.iapProducts.length; i++)
        iap.inventoryState.iapProducts[i].productId: i,
    };
    final offers = [...iap.currencyOffers]
      ..sort(
        (a, b) =>
            (order[a.productId] ?? 999).compareTo(order[b.productId] ?? 999),
      );
    return _offerList(iap, offers, empty: 'No offers available right now.');
  }

  Widget _passTab() {
    final gate = _iapGate();
    if (gate != null) return gate;
    final iap = widget.iap!;
    return _offerList(
      iap,
      iap.passOffers,
      empty: 'The Vortex Pass is not available right now.',
      perks: _passPerks,
      owned: iap.passActive,
    );
  }

  Widget _offerList(
    LudoIapState iap,
    List<LudoIapOffer> offers, {
    required String empty,
    List<String> perks = const [],
    bool owned = false,
  }) {
    return ListView(
      padding: const EdgeInsets.all(LudoThemeTokens.spaceMd),
      children: [
        if (offers.isEmpty)
          LudoPanel(child: Text(empty, style: LudoTextStyles.body)),
        for (final offer in offers) ...[
          LudoOfferCard(
            offer: offer,
            busy: iap.busy,
            perks: perks,
            owned: owned,
            onBuy: () => unawaited(_buyOffer(offer)),
          ),
          const SizedBox(height: LudoThemeTokens.spaceSm),
        ],
        const SizedBox(height: LudoThemeTokens.spaceSm),
        ConstrainedBox(
          constraints: const BoxConstraints(minHeight: _minTapTarget),
          child: Ludo3dButton(
            key: const Key('store-restore'),
            semanticLabel: 'Restore purchases',
            onPressed: iap.busy ? null : () => unawaited(_restore()),
            color: LudoThemeTokens.backgroundMidBlue,
            child: Center(
              child: Text(
                'Restore purchases',
                style: LudoTextStyles.bodyStrong,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
