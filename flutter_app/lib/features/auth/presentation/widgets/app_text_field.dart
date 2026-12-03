import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';

/// Text field matching the design-system "Entry area": 48px, radius 8,
/// #D8E0EB border, helper caption; error state uses #B52A36 border + caption.
class AppTextField extends StatelessWidget {
  const AppTextField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.helper,
    this.errorText,
    this.obscureText = false,
    this.enabled = true,
    this.keyboardType,
    this.onChanged,
    this.onSubmitted,
    this.textInputAction,
  });

  final String label;
  final TextEditingController controller;
  final String? hint;
  final String? helper;
  final String? errorText;
  final bool obscureText;
  final bool enabled;
  final TextInputType? keyboardType;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final TextInputAction? textInputAction;

  @override
  Widget build(BuildContext context) {
    final hasError = errorText != null;
    final borderColor = hasError
        ? AppColors.danger
        : enabled
            ? AppColors.borderDefault
            : AppColors.borderDefault;
    final fillColor = enabled ? AppColors.white : AppColors.neutralSubtle;
    final captionColor = hasError ? AppColors.danger : AppColors.textSecondary;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.label),
        const SizedBox(height: 8),
        Container(
          height: 48,
          decoration: BoxDecoration(
            color: fillColor,
            borderRadius: BorderRadius.circular(AppColors.radius),
            border: Border.all(color: borderColor),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Align(
            alignment: Alignment.centerLeft,
            child: TextField(
              controller: controller,
              obscureText: obscureText,
              enabled: enabled,
              keyboardType: keyboardType,
              onChanged: onChanged,
              onSubmitted: onSubmitted,
              textInputAction: textInputAction,
              style: AppTextStyles.body.copyWith(
                color: enabled
                    ? AppColors.textPrimary
                    : AppColors.textSecondary,
              ),
              decoration: InputDecoration(
                isCollapsed: true,
                border: InputBorder.none,
                hintText: hint,
                hintStyle: AppTextStyles.body.copyWith(
                  color: AppColors.textSecondary,
                ),
              ),
            ),
          ),
        ),
        if (hasError || helper != null) ...[
          const SizedBox(height: 8),
          Text(
            errorText ?? helper!,
            style: AppTextStyles.caption.copyWith(color: captionColor),
          ),
        ],
      ],
    );
  }
}
