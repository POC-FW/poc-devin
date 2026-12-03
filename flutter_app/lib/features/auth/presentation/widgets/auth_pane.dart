import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import 'app_button.dart';

/// Right-hand authentication pane: support header, centered form stage,
/// legal footer — desktop only (mobile uses the scaffold's own chrome).
class AuthPane extends StatelessWidget {
  const AuthPane({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 80,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 64),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    'WORKSPACE ACCESS',
                    style: AppTextStyles.overline.copyWith(
                      color: AppColors.textSecondary,
                    ),
                  ),
                ),
                GhostButton(label: 'Contact support', onPressed: () {}),
              ],
            ),
          ),
        ),
        Expanded(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 208 / 2),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 480),
                child: child,
              ),
            ),
          ),
        ),
        SizedBox(
          height: 80,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 64),
            child: Row(
              children: [
                Expanded(
                  child: Text('© Workspace', style: AppTextStyles.caption),
                ),
                Text('Privacy', style: AppTextStyles.caption),
                const SizedBox(width: 24),
                Text('Terms', style: AppTextStyles.caption),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
