import 'package:flutter_test/flutter_test.dart';
import 'package:ludo/src/screens/mode_setup_sheet.dart';

void main() {
  group('normalizeLudoRoomCode', () {
    test('drops words appended by iOS predictive text', () {
      expect(normalizeLudoRoomCode('ZZZZZZ TV'), 'ZZZZZZ');
      expect(normalizeLudoRoomCode('Phonetv'), 'PHONET');
    });

    test('uppercases and strips spaces and punctuation', () {
      expect(normalizeLudoRoomCode(' ab-12 c3 '), 'AB12C3');
    });

    test('keeps a valid code unchanged', () {
      expect(normalizeLudoRoomCode('GF03PI'), 'GF03PI');
    });

    test('empty input stays empty', () {
      expect(normalizeLudoRoomCode('   '), '');
    });
  });
}
