import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_theme.dart';

/// Placeholder destination after sign-in. Dashboard/user-management screens
/// are later phases of the migration and are not part of this design section.
class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Workspace', style: AppTextStyles.heading1),
            const SizedBox(height: 16),
            Text(
              'Dashboard is not part of Phase 02 (Authentication).',
              style: AppTextStyles.body.copyWith(
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 24),
            AppButtonLabel(
              label: 'User management',
              onPressed: () => context.push('/users'),
            ),
            const SizedBox(height: 8),
            AppButtonLabel(
              label: 'Back to sign in',
              onPressed: () => context.go('/login'),
            ),
          ],
        ),
      ),
    );
  }
}

class AppButtonLabel extends StatelessWidget {
  const AppButtonLabel({
    super.key,
    required this.label,
    required this.onPressed,
  });

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return TextButton(
      onPressed: onPressed,
      child: Text(
        label,
        style: AppTextStyles.label.copyWith(color: AppColors.actionDefault),
      ),
    );
  }
}
