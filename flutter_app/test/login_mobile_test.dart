import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:workspace_auth/app.dart';

void main() {
  testWidgets('login screen at mobile width', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      const ProviderScope(child: WorkspaceAuthApp()),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
  });
}
