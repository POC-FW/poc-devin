import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import '../../data/user.dart';

/// Delete confirmation dialog. Returns true when confirmed.
Future<bool> showDeleteUserDialog(BuildContext context, User user) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      backgroundColor: AppColors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppColors.radius),
      ),
      title: Text('Delete user?', style: AppTextStyles.heading3),
      content: Text(
        'This will permanently remove ${user.name} (${user.email}) from the '
        'workspace. This action cannot be undone.',
        style: AppTextStyles.body.copyWith(color: AppColors.textSecondary),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(
            'Cancel',
            style: AppTextStyles.label.copyWith(color: AppColors.textSecondary),
          ),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(
            'Delete',
            style: AppTextStyles.label.copyWith(color: AppColors.danger),
          ),
        ),
      ],
    ),
  );
  return result ?? false;
}

/// Reusable delete confirmation for any named entity.
Future<bool> showConfirmDeleteDialog(
  BuildContext context, {
  required String title,
  required String message,
  String confirmLabel = 'Delete',
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      backgroundColor: AppColors.white,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppColors.radius),
      ),
      title: Text(title, style: AppTextStyles.heading3),
      content: Text(
        message,
        style: AppTextStyles.body.copyWith(color: AppColors.textSecondary),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(
            'Cancel',
            style: AppTextStyles.label.copyWith(color: AppColors.textSecondary),
          ),
        ),
        TextButton(
          onPressed: () => Navigator.of(context).pop(true),
          child: Text(
            confirmLabel,
            style: AppTextStyles.label.copyWith(color: AppColors.danger),
          ),
        ),
      ],
    ),
  );
  return result ?? false;
}
