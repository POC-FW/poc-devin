import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:workspace_auth/app.dart';

void main() {
  Future<void> pumpDashboard(WidgetTester tester, Size size) async {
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

    container.read(routerProvider).go('/dashboard');
    await tester.pumpAndSettle();
  }

  testWidgets('dashboard renders overview (desktop)', (tester) async {
    await pumpDashboard(tester, const Size(1440, 960));
    expect(tester.takeException(), isNull);
    expect(find.text('Overview'), findsWidgets);

    await tester.scrollUntilVisible(
      find.text('Revenue overview'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Revenue overview'), findsOneWidget);
    expect(find.text('Active users'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Recent activity'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Recent activity'), findsOneWidget);
    expect(find.text('User management'), findsWidgets);
  });

  testWidgets('dashboard renders overview (mobile)', (tester) async {
    await pumpDashboard(tester, const Size(390, 844));
    expect(tester.takeException(), isNull);
    expect(find.text('Overview'), findsWidgets);

    for (var i = 0; i < 4 && find.text('Revenue overview').evaluate().isEmpty; i++) {
      await tester.drag(
          find.byType(ListView).first, const Offset(0, -300));
      await tester.pumpAndSettle();
    }
    expect(find.text('Revenue overview'), findsOneWidget);
  });

  testWidgets('notification and profile menus toggle', (tester) async {
    await pumpDashboard(tester, const Size(1440, 960));

    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Your June report is ready'), findsOneWidget);
    expect(find.text('Mark all as read'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pumpAndSettle();
    expect(find.text('Your June report is ready'), findsNothing);

    await tester.tap(find.byKey(const Key('profile-menu-button')));
    await tester.pumpAndSettle();
    expect(find.text('Workspace administrator'), findsWidgets);
    expect(find.text('Sign out'), findsOneWidget);
    expect(find.text('My profile'), findsOneWidget);
  });

  testWidgets('sidebar navigates to user management', (tester) async {
    await pumpDashboard(tester, const Size(1440, 960));
    await tester.tap(find.text('User management').first);
    await tester.pumpAndSettle();
    expect(find.text('Manage workspace members, roles and access.'),
        findsOneWidget);
  });
}
