import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';

enum AppButtonVariant { primary, ghost, outline }

/// Design-system button. Primary is 48px high, radius 8, #245CDA.
/// Ghost and outline are text/quiet variants used for secondary actions.
class AppButton extends StatelessWidget {
  const AppButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.variant = AppButtonVariant.primary,
    this.enabled = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final AppButtonVariant variant;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final height = variant == AppButtonVariant.primary ? 48.0 : 40.0;
    final isPrimary = variant == AppButtonVariant.primary;

    Color background;
    Color foreground;
    BorderSide? side;

    if (!enabled) {
      background = AppColors.neutralSubtle;
      foreground = AppColors.textSecondary;
    } else if (isPrimary) {
      background = AppColors.actionDefault;
      foreground = AppColors.white;
    } else if (variant == AppButtonVariant.outline) {
      background = AppColors.white;
      foreground = AppColors.textPrimary;
      side = const BorderSide(color: AppColors.borderStrong);
    } else {
      background = Colors.transparent;
      foreground = AppColors.actionDefault;
    }

    return SizedBox(
      height: height,
      width: double.infinity,
      child: Material(
        color: background,
        borderRadius: BorderRadius.circular(AppColors.radius),
        child: InkWell(
          onTap: enabled ? onPressed : null,
          borderRadius: BorderRadius.circular(AppColors.radius),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(AppColors.radius),
              border: side != null
                  ? Border.fromBorderSide(side)
                  : null,
            ),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 24),
            child: Text(
              label,
              style: AppTextStyles.label.copyWith(color: foreground),
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ),
      ),
    );
  }
}

/// Compact ghost button used in headers (e.g. "Contact support").
class GhostButton extends StatelessWidget {
  const GhostButton({super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onPressed,
      borderRadius: BorderRadius.circular(AppColors.radius),
      child: Container(
        height: 40,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        alignment: Alignment.center,
        child: Text(
          label,
          style: AppTextStyles.label.copyWith(color: AppColors.actionDefault),
        ),
      ),
    );
  }
}
