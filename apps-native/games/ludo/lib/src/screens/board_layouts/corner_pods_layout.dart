/// Corner Pods (the default layout): a seat pod at each screen corner of
/// the board (top pods in a row above it, bottom pods below it, each hugging
/// its own side), a one-line feed and a dock with the big gold roll pad
/// under the board, and the pause button top-left. A 2-player match keeps
/// the identical layout: the two unused seats are dashed "Empty seat" pods.
///
/// Source of truth for the look: the Corner Pods mockup in
/// `.agents/resources/2026-12-11/board-layouts/template.html`.
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../game/ludo_board_view.dart' show LudoScreenCorner;
import '../../theme/ludo_background_painter.dart';
import '../../theme/ludo_text_styles.dart';
import '../../theme/ludo_theme_tokens.dart';
import '../../widgets/dice_zone.dart';
import '../../widgets/ludo_centre_dice_overlay.dart' show LudoDiceAnchors;
import 'board_layout_chrome.dart';
import 'corner_pods_pod.dart';

/// Builds the Corner Pods layout.
Widget buildCornerPodsLayout(LudoBoardChromeData data) =>
    CornerPodsLayout(data: data);

/// Gap (dp) between the two pods of a row.
const _podGap = 8.0;

/// Vertical room (dp) the pod notch needs between a pod and the board.
const _notchRoom = 10.0;

const _barHeight = 44.0;
const _feedHeight = 30.0;
const _minPad = 72.0;
const _maxPad = 132.0;

/// The Corner Pods layout widget.
class CornerPodsLayout extends StatelessWidget {
  const CornerPodsLayout({super.key, required this.data});

  final LudoBoardChromeData data;

  @override
  Widget build(BuildContext context) {
    return LudoBackground(
      child: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final width = constraints.maxWidth;
            final height = constraints.maxHeight;
            // Everything but the board and the pad, so the board takes the
            // full width when the screen is tall enough and shrinks (never
            // overflows) when it is not.
            final fixed =
                _barHeight +
                2 * (ludoPodHeight + _notchRoom) +
                (data.tableDockHeight ??
                    (_feedHeight + _minPad + 2 * LudoThemeTokens.spaceSm));
            final side = math
                .max(120.0, math.min(width - 2 * 10, height - fixed))
                .toDouble();
            final rest =
                height - _barHeight - 2 * (ludoPodHeight + _notchRoom) - side;
            final pad = (rest - _feedHeight - 2 * LudoThemeTokens.spaceSm)
                .clamp(_minPad, _maxPad)
                .toDouble();
            return Stack(
              clipBehavior: Clip.none,
              children: [
                Align(
                  alignment: Alignment.topCenter,
                  child: SizedBox(
                    width: data.tableDockHeight == null ? side : width - 20,
                    child: Column(
                      children: [
                        const SizedBox(height: _barHeight),
                        _PodRow(
                          left: data.podAt(LudoScreenCorner.topLeft),
                          right: data.podAt(LudoScreenCorner.topRight),
                          anchors: data.diceAnchors,
                          notchBelow: true,
                        ),
                        SizedBox(
                          key: const Key('corner-pods-board'),
                          width: side,
                          height: side,
                          child: data.board,
                        ),
                        _PodRow(
                          left: data.podAt(LudoScreenCorner.bottomLeft),
                          right: data.podAt(LudoScreenCorner.bottomRight),
                          anchors: data.diceAnchors,
                          notchBelow: false,
                        ),
                        // The dock sits centred in whatever height the board
                        // and pods leave, so no band is left empty.
                        if (data.tableDock == null)
                          Expanded(
                            child: Center(
                              child: _Dock(data: data, padSize: pad),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                if (data.tableDock != null)
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: rest,
                    child: data.paused
                        ? Center(child: data.tableDock)
                        : Column(
                            children: [
                              Expanded(
                                child: LayoutBuilder(
                                  builder: (context, space) => Center(
                                    child: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: SizedBox(
                                        width: width,
                                        child: _Dock(
                                          data: data,
                                          padSize: math.min(
                                            pad,
                                            math.max(
                                              64,
                                              space.maxHeight -
                                                  _feedHeight -
                                                  16,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              ConstrainedBox(
                                constraints: BoxConstraints(
                                  maxHeight: math.max(0, rest - 84),
                                ),
                                child: data.tableDock,
                              ),
                            ],
                          ),
                  ),
                Positioned(
                  top: LudoThemeTokens.spaceXs,
                  left: LudoThemeTokens.spaceXs,
                  child: LudoPauseButton(onPressed: data.onPause),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

/// A row of two pods, the left one hugging the left edge and the right one
/// the right edge, with room for the notches that stick out toward the board.
class _PodRow extends StatelessWidget {
  const _PodRow({
    required this.left,
    required this.right,
    required this.notchBelow,
    this.anchors,
  });

  final LudoSeatPodData left;
  final LudoSeatPodData right;
  final bool notchBelow;
  final LudoDiceAnchors? anchors;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(
        top: notchBelow ? 0 : _notchRoom,
        bottom: notchBelow ? _notchRoom : 0,
      ),
      child: Row(
        children: [
          Expanded(
            child: KeyedSubtree(
              key: anchors?.seat(left.color),
              child: SeatPod(
                key: ValueKey('seat-pod-${left.corner.name}'),
                data: left,
              ),
            ),
          ),
          const SizedBox(width: _podGap),
          Expanded(
            child: KeyedSubtree(
              key: anchors?.seat(right.color),
              child: SeatPod(
                key: ValueKey('seat-pod-${right.corner.name}'),
                data: right,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The feed line and the roll pad, centered under the board.
class _Dock extends StatelessWidget {
  const _Dock({required this.data, required this.padSize});

  final LudoBoardChromeData data;
  final double padSize;

  @override
  Widget build(BuildContext context) {
    final message = data.feedMessage;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: _feedHeight,
          child: Center(
            child: message == null
                ? null
                : Container(
                    key: const Key('board-feed'),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 13,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0x12FFFFFF),
                      borderRadius: BorderRadius.circular(
                        LudoThemeTokens.radiusPill,
                      ),
                      border: Border.all(color: const Color(0x22FFFFFF)),
                    ),
                    child: Text(
                      message,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: LudoTextStyles.caption.copyWith(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: const Color(0xFFDFE5FF),
                      ),
                    ),
                  ),
          ),
        ),
        KeyedSubtree(
          key: data.diceAnchors?.pad,
          child: DiceZone(
            padSize: padSize,
            enabled: data.canRoll,
            lastRoll: data.currentRoll ?? data.activePod?.lastRoll,
            rollSerial: data.rollSerial,
            onRoll: data.onRoll,
          ),
        ),
      ],
    );
  }
}
