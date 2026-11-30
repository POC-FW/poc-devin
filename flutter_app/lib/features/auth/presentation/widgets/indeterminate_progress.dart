import 'package:flutter/material.dart';

import '../../../../core/theme/app_theme.dart';

/// 8px indeterminate progress bar shown under the disabled submit button
/// while a request is in flight.
class IndeterminateProgress extends StatefulWidget {
  const IndeterminateProgress({super.key});

  @override
  State<IndeterminateProgress> createState() => _IndeterminateProgressState();
}

class _IndeterminateProgressState extends State<IndeterminateProgress>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  )..repeat();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 8,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(AppColors.radius),
        child: Container(
          color: AppColors.neutralSubtle,
          alignment: Alignment.centerLeft,
          child: AnimatedBuilder(
            animation: _controller,
            builder: (context, _) {
              // Segment width 96px equivalent; slide across the track.
              return FractionallySizedBox(
                widthFactor: 0.28,
                child: FractionalTranslation(
                  translation: Offset(_controller.value * 3.5 - 0.75, 0),
                  child: Container(color: AppColors.actionDefault),
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}
