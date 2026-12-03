import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';
import 'auth_pane.dart';
import 'editorial_panel.dart';

/// Responsive shell for authentication screens.
///
/// Desktop (>= 840px logical width): dark editorial panel on the left and the
/// authentication pane on the right, matching Figma 1440×960.
/// Mobile: single scrollable column matching Figma 390×844.
class AuthScaffold extends StatelessWidget {
  const AuthScaffold({
    super.key,
    required this.editorial,
    required this.form,
  });

  final EditorialContent editorial;
  final Widget form;

  static const double _desktopBreakpoint = 840;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktop = constraints.maxWidth >= _desktopBreakpoint;
        if (isDesktop) {
          return Scaffold(
            backgroundColor: AppColors.canvas,
            body: Row(
              children: [
                Expanded(
                  flex: 544,
                  child: EditorialPanel(content: editorial),
                ),
                Expanded(
                  flex: 896,
                  child: AuthPane(child: form),
                ),
              ],
            ),
          );
        }
        return Scaffold(
          backgroundColor: AppColors.white,
          body: SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(24, 40, 24, 32),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const _MobileBrand(),
                  const SizedBox(height: 40),
                  form,
                  const SizedBox(height: 40),
                  const _MobileLegalFooter(),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MobileBrand extends StatelessWidget {
  const _MobileBrand();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Text('Workspace', style: AppTextStyles.heading3),
        ),
        Text(
          'ACCOUNT',
          style: AppTextStyles.caption.copyWith(
            color: AppColors.actionDefault,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}

class _MobileLegalFooter extends StatelessWidget {
  const _MobileLegalFooter();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text('Privacy', style: AppTextStyles.caption),
            const SizedBox(width: 24),
            Text('Terms', style: AppTextStyles.caption),
            const SizedBox(width: 24),
            Text('Help', style: AppTextStyles.caption),
          ],
        ),
        const SizedBox(height: 8),
        Text('© Workspace', style: AppTextStyles.caption),
      ],
    );
  }
}
