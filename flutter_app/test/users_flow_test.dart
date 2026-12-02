import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:workspace_auth/app.dart';

void main() {
  Future<void> pumpApp(WidgetTester tester, Size size) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final container = ProviderContainer();
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const WorkspaceAuthApp(),
      ),
    );
    await tester.pumpAndSettle();

    container.read(routerProvider).go('/users');
    await tester.pumpAndSettle();
  }

  testWidgets('users list loads and rows render (desktop)',
      (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    expect(find.text('User management'), findsWidgets);
    expect(find.text('User 1 Example'), findsOneWidget);
  });

  testWidgets('users list loads and rows render (mobile)',
      (tester) async {
    await pumpApp(tester, const Size(390, 844));
    expect(find.text('User management'), findsWidgets);
    expect(find.text('User 1 Example'), findsOneWidget);
  });

  testWidgets('open user detail from row tap', (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    await tester.tap(find.text('User 1 Example'));
    await tester.pumpAndSettle();
    expect(find.text('User detail'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);
  });

  testWidgets('add user form renders and submits', (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    await tester.tap(find.text('Add user'));
    await tester.pumpAndSettle();
    expect(find.text('Add user'), findsWidgets);

    final fields = find.byType(TextFormField);
    await tester.enterText(fields.at(0), 'Test User');
    await tester.enterText(fields.at(1), 'test@example.com');
    await tester.tap(find.widgetWithText(FilledButton, 'Add user'));
    await tester.pumpAndSettle();
    expect(find.text('User management'), findsWidgets);
  });

  testWidgets('filters and pagination do not throw', (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Previous'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'zzzz-no-match');
    await tester.pumpAndSettle();
    expect(find.text('No matching users'), findsOneWidget);
  });

  testWidgets('delete user flow', (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    await tester.tap(find.text('User 1 Example'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Delete'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Delete').last);
    await tester.pumpAndSettle();
    expect(find.text('User management'), findsWidgets);
    expect(find.text('User 1 Example'), findsNothing);
  });

  testWidgets('edit user flow', (tester) async {
    await pumpApp(tester, const Size(1440, 960));
    await tester.tap(find.text('User 10 Example'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Edit user'));
    await tester.pumpAndSettle();
    expect(find.text('Edit user'), findsWidgets);
    await tester.tap(find.text('Save changes'));
    await tester.pumpAndSettle();
  });

  testWidgets('deep link to unknown user shows not found',
      (tester) async {
    tester.view.physicalSize = const Size(1440, 960);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    final container = ProviderContainer();
    addTearDown(container.dispose);
    final router = container.read(routerProvider);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const WorkspaceAuthApp(),
      ),
    );
    await tester.pumpAndSettle();

    router.go('/users/999');
    await tester.pumpAndSettle();
    expect(find.text('User not found.'), findsOneWidget);
  });
}
