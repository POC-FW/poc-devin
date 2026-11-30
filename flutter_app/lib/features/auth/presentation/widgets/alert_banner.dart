import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';

enum AlertTone { danger, success }

/// Inline alert banner from the design system ("We couldn't sign you in",
/// "Sign-in complete", "Request received", ...).
class AlertBanner extends StatelessWidget {
  const AlertBanner({
    super.key,
    required this.title,
    required this.body,
    required this.tone,
  });

  final String title;
  final String body;
  final AlertTone tone;

  @override
  Widget build(BuildContext context) {
    final color =
        tone == AlertTone.danger ? AppColors.danger : AppColors.success;
    final background = tone == AlertTone.danger
        ? AppColors.dangerSubtle
        : AppColors.successSubtle;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(AppColors.radius),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: AppTextStyles.bodyStrong.copyWith(color: color),
          ),
          const SizedBox(height: 8),
          Text(
            body,
            style: AppTextStyles.body.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}
