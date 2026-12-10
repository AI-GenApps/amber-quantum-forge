import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/state/ludo_board_layout_setting.dart';

void main() {
  test('has the four layouts in order with Corner Pods first', () {
    expect(LudoBoardLayout.values, [
      LudoBoardLayout.cornerPods,
      LudoBoardLayout.orbitArena,
      LudoBoardLayout.vortexTabletop,
      LudoBoardLayout.astralDiamond,
    ]);
  });

  test('display names and descriptions', () {
    expect(LudoBoardLayout.cornerPods.displayName, 'Corner Pods');
    expect(LudoBoardLayout.orbitArena.displayName, 'Orbit Arena');
    expect(LudoBoardLayout.vortexTabletop.displayName, 'Vortex Tabletop');
    expect(LudoBoardLayout.astralDiamond.displayName, 'Astral Diamond');
    for (final layout in LudoBoardLayout.values) {
      expect(layout.description, isNotEmpty);
      expect(layout.description.contains('\n'), isFalse);
    }
  });

  test('fromName round-trips and falls back to cornerPods', () {
    for (final layout in LudoBoardLayout.values) {
      expect(LudoBoardLayout.fromName(layout.name), layout);
    }
    expect(LudoBoardLayout.fromName(null), LudoBoardLayout.cornerPods);
    expect(LudoBoardLayout.fromName('nope'), LudoBoardLayout.cornerPods);
    expect(LudoBoardLayout.fromName(''), LudoBoardLayout.cornerPods);
  });

  test('setting defaults to cornerPods and notifies on change', () {
    final setting = LudoBoardLayoutSetting();
    expect(setting.value, LudoBoardLayout.cornerPods);
    var notified = 0;
    setting.addListener(() => notified++);
    setting.value = LudoBoardLayout.astralDiamond;
    expect(notified, 1);
    expect(setting.value, LudoBoardLayout.astralDiamond);
  });
}
