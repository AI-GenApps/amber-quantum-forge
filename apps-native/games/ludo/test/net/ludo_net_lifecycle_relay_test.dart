// The app-lifecycle hook the relay socket uses (epic 33, milestone 7).
import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_net_lifecycle.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('subscribers hear hide and show until they unsubscribe', () {
    final heard = <String>[];
    final unsubscribe = LudoNetLifecycle.subscribe(
      onHide: () => heard.add('hide'),
      onShow: () => heard.add('show'),
    );

    LudoNetLifecycle.hideForTest();
    LudoNetLifecycle.showForTest();
    expect(heard, ['hide', 'show']);

    unsubscribe();
    LudoNetLifecycle.hideForTest();
    LudoNetLifecycle.showForTest();
    expect(heard, ['hide', 'show']);
  });

  test('a subscriber that unsubscribes while being called does not break '
      'the others', () {
    final heard = <String>[];
    late void Function() unsubscribeFirst;
    unsubscribeFirst = LudoNetLifecycle.subscribe(
      onHide: () {
        heard.add('first');
        unsubscribeFirst();
      },
      onShow: () {},
    );
    final unsubscribeSecond = LudoNetLifecycle.subscribe(
      onHide: () => heard.add('second'),
      onShow: () {},
    );

    LudoNetLifecycle.hideForTest();
    LudoNetLifecycle.hideForTest();
    unsubscribeSecond();

    expect(heard, ['first', 'second', 'second']);
  });
}
