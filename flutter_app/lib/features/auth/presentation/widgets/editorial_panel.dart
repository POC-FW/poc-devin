import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';

/// Content model for the dark editorial panel shown on desktop.
class EditorialContent {
  const EditorialContent({
    required this.headingLines,
    required this.body,
    required this.overline,
    required this.guidance,
  });

  final List<String> headingLines;
  final String body;
  final String overline;
  final List<String> guidance;
}

/// Dark left panel: workspace identity, editorial message, numbered guidance.
class EditorialPanel extends StatelessWidget {
  const EditorialPanel({super.key, required this.content});

  final EditorialContent content;

  static const _accent = Color(0xFFDBEAFE); // blue/100

  @override
  Widget build(BuildContext context) {
    return Container(
      color: AppColors.editorialPanel,
      padding: const EdgeInsets.all(64),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Workspace',
                style: AppTextStyles.heading3.copyWith(
                  color: AppColors.white,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'PEOPLE. PERMISSIONS. POSSIBILITY.',
                style: AppTextStyles.caption.copyWith(color: _accent),
              ),
            ],
          ),
          const Spacer(),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ...content.headingLines.map(
                (line) => Text(
                  line,
                  style: AppTextStyles.display.copyWith(
                    color: AppColors.white,
                    height: 56 / 48,
                  ),
                ),
              ),
              const SizedBox(height: 24),
              Text(
                content.body,
                style: AppTextStyles.body.copyWith(color: _accent),
              ),
            ],
          ),
          const Spacer(),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                content.overline,
                style: AppTextStyles.overline.copyWith(color: _accent),
              ),
              const SizedBox(height: 24),
              for (var i = 0; i < content.guidance.length; i++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SizedBox(
                        width: 24,
                        child: Text(
                          (i + 1).toString().padLeft(2, '0'),
                          style: AppTextStyles.caption.copyWith(color: _accent),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          content.guidance[i],
                          style: AppTextStyles.label.copyWith(
                            color: AppColors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
