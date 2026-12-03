import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:workspace_auth/app.dart';

void main() {
  testWidgets('Login screen renders ready state', (WidgetTester tester) async {
    await tester.pumpWidget(
      const ProviderScope(child: WorkspaceAuthApp()),
    );
    await tester.pumpAndSettle();

    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Sign in'), findsWidgets);
    expect(find.text('Forgot password?'), findsWidgets);
  });
}
