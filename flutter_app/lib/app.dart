import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/theme/app_theme.dart';
import 'features/auth/login/login_screen.dart';
import 'features/auth/forgot_password/forgot_password_screen.dart';
import 'features/dashboard/dashboard_screen.dart';
import 'features/user_management/presentation/user_detail_screen.dart';
import 'features/user_management/presentation/user_form_screen.dart';
import 'features/user_management/presentation/users_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/login',
    routes: [
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(
        path: '/forgot-password',
        builder: (context, state) => const ForgotPasswordScreen(),
      ),
      GoRoute(
        path: '/dashboard',
        builder: (context, state) => const DashboardScreen(),
      ),
      GoRoute(
        path: '/users',
        builder: (context, state) => const UsersScreen(),
      ),
      GoRoute(
        path: '/users/new',
        builder: (context, state) => const UserFormScreen(),
      ),
      GoRoute(
        path: '/users/:id',
        builder: (context, state) =>
            UserDetailScreen(userId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/users/:id/edit',
        builder: (context, state) =>
            UserFormScreen(userId: state.pathParameters['id']),
      ),
    ],
  );
});

class WorkspaceAuthApp extends ConsumerWidget {
  const WorkspaceAuthApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      title: 'Workspace',
      debugShowCheckedModeBanner: false,
      theme: appTheme(),
      routerConfig: router,
    );
  }
}
