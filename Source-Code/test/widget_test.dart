import 'package:flutter_test/flutter_test.dart';

import 'package:rainwater_calculator/app.dart';

void main() {
  testWidgets('LeafCare warm UI renders nav, safety notice, and request tabs', (
    tester,
  ) async {
    await tester.pumpWidget(const RainWaterApp());

    // Sticky top cream nav with leaf logo and brand
    expect(find.text('LeafCare'), findsOneWidget);
    expect(find.byTooltip(''), findsNothing);

    // Bottom navigation tabs
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Requests'), findsOneWidget);
    expect(find.text('History'), findsOneWidget);
    expect(find.text('Safety'), findsOneWidget);

    // Soft cream safety notice reminder is visible on the home screen
    expect(
      find.textContaining('does not equal a background check'),
      findsWidgets,
    );

    // Switch to Requests tab and verify all four status strip groups appear
    await tester.tap(find.text('Requests'));
    await tester.pumpAndSettle();

    expect(find.text('All requests'), findsOneWidget);
    expect(find.text('Pending'), findsWidgets);
    expect(find.text('Active'), findsWidgets);
    expect(find.text('Completed'), findsWidgets);
  });
}
