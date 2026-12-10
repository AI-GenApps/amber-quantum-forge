import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/net/ludo_net_log.dart';

void main() {
  group('ludoServerTimingSuffix', () {
    test('reports the server total from Server-Timing', () {
      expect(
        ludoServerTimingSuffix({
          'server-timing':
              'total;dur=42.6, db;dur=30.1;desc="q=7 tx=1", acquire;dur=1.2',
        }),
        ' srv=43ms',
      );
    });

    test('is empty without a usable header', () {
      expect(ludoServerTimingSuffix(const {}), '');
      expect(ludoServerTimingSuffix({'server-timing': 'db;dur=3'}), '');
      expect(ludoServerTimingSuffix({'server-timing': 'subtotal;dur=3'}), '');
    });
  });
}
