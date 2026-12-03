import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/user.dart';

/// Circular avatar with user initials.
class UserAvatar extends StatelessWidget {
  const UserAvatar({super.key, required this.user, this.radius = 20});

  final User user;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return CircleAvatar(
      radius: radius,
      backgroundColor: AppColors.actionSubtle,
      child: Text(
        user.initials,
        style: AppTextStyles.label.copyWith(color: AppColors.actionDefault),
      ),
    );
  }
}

/// Status pill: active (success), invited (neutral), suspended (danger).
class StatusBadge extends StatelessWidget {
  const StatusBadge({super.key, required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (status) {
      'active' => (AppColors.successSubtle, AppColors.success),
      'suspended' => (AppColors.dangerSubtle, AppColors.danger),
      _ => (AppColors.neutralSubtle, AppColors.textSecondary),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        status[0].toUpperCase() + status.substring(1),
        style: AppTextStyles.caption.copyWith(
          color: fg,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}
