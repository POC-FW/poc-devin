import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_theme.dart';
import '../presentation/widgets/alert_banner.dart';
import '../presentation/widgets/app_button.dart';
import '../presentation/widgets/app_text_field.dart';
import '../presentation/widgets/auth_scaffold.dart';
import '../presentation/widgets/editorial_panel.dart';
import '../presentation/widgets/indeterminate_progress.dart';
import 'forgot_password_controller.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState
    extends ConsumerState<ForgotPasswordScreen> {
  final _emailController = TextEditingController();

  static const _editorial = EditorialContent(
    headingLines: ['A fresh start.', 'Same workspace.'],
    body:
        'A forgotten password shouldn’t slow you down. We’ll help you get back to your team.',
    overline: 'BACK IN THREE SIMPLE STEPS',
    guidance: [
      'Request a reset link',
      'Check your email',
      'Choose a new password',
    ],
  );

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    await ref
        .read(forgotPasswordControllerProvider.notifier)
        .submit(email: _emailController.text);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(forgotPasswordControllerProvider);
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;
    final gap = isDesktop ? 24.0 : 16.0;

    return AuthScaffold(
      editorial: _editorial,
      form: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: _buildForm(state, gap),
      ),
    );
  }

  List<Widget> _buildForm(ForgotPasswordState state, double gap) {
    switch (state.phase) {
      case ForgotPhase.success:
        return _successForm(state, gap);
      case ForgotPhase.submitting:
        return _submittingForm(gap);
      case ForgotPhase.error:
        return _errorForm(state, gap);
      case ForgotPhase.ready:
        return _readyForm(state, gap);
    }
  }

  Widget _heading({
    required String title,
    required String subtitle,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('ACCOUNT RECOVERY', style: AppTextStyles.overline),
        const SizedBox(height: 8),
        Text(title, style: AppTextStyles.heading1),
        const SizedBox(height: 8),
        Text(
          subtitle,
          style: AppTextStyles.body.copyWith(color: AppColors.textSecondary),
        ),
      ],
    );
  }

  List<Widget> _readyForm(ForgotPasswordState state, double gap) {
    return [
      _heading(
        title: 'Forgot password?',
        subtitle: 'Enter your work email and we’ll send a reset link.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        hint: 'you@company.com',
        helper: 'Use your work email.',
        errorText: state.emailError,
        keyboardType: TextInputType.emailAddress,
        onChanged: (_) => ref
            .read(forgotPasswordControllerProvider.notifier)
            .clearEmailError(),
        onSubmitted: (_) => _submit(),
      ),
      SizedBox(height: gap),
      AppButton(label: 'Send reset link', onPressed: _submit),
      SizedBox(height: gap),
      AppButton(
        label: 'Back to sign in',
        variant: AppButtonVariant.ghost,
        onPressed: () => context.pop(),
      ),
      SizedBox(height: gap),
      Text(
        'For your security, we never confirm whether an email is registered.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _submittingForm(double gap) {
    return [
      _heading(
        title: 'Forgot password?',
        subtitle: 'Enter your work email and we’ll send a reset link.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        helper: 'Use your work email.',
        enabled: false,
      ),
      SizedBox(height: gap),
      const AppButton(label: 'Sending link…', onPressed: null, enabled: false),
      const SizedBox(height: 8),
      const IndeterminateProgress(),
      const SizedBox(height: 8),
      Text(
        'Sending reset instructions. Please wait.',
        style: AppTextStyles.caption,
      ),
      SizedBox(height: gap),
      const AppButton(
        label: 'Back to sign in',
        variant: AppButtonVariant.ghost,
        onPressed: null,
        enabled: false,
      ),
      SizedBox(height: gap),
      Text(
        'For your security, we never confirm whether an email is registered.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _errorForm(ForgotPasswordState state, double gap) {
    return [
      _heading(
        title: 'Forgot password?',
        subtitle: 'Enter your work email and we’ll send a reset link.',
      ),
      SizedBox(height: gap),
      const AlertBanner(
        tone: AlertTone.danger,
        title: 'We couldn’t send the link',
        body: 'Something went wrong. Please try again.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        helper: 'Use your work email.',
        keyboardType: TextInputType.emailAddress,
      ),
      SizedBox(height: gap),
      AppButton(label: 'Try again', onPressed: _submit),
      SizedBox(height: gap),
      AppButton(
        label: 'Back to sign in',
        variant: AppButtonVariant.ghost,
        onPressed: () => context.pop(),
      ),
      SizedBox(height: gap),
      Text(
        'For your security, we never confirm whether an email is registered.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _successForm(ForgotPasswordState state, double gap) {
    final email = state.submittedEmail ?? _emailController.text.trim();
    return [
      _heading(
        title: 'Check your email',
        subtitle:
            'If an account exists for $email, reset instructions are on the way.',
      ),
      SizedBox(height: gap),
      const AlertBanner(
        tone: AlertTone.success,
        title: 'Request received',
        body: 'Open the email and follow the reset instructions.',
      ),
      SizedBox(height: gap),
      Text(
        'Can’t find it? Check your spam folder or try another email address.',
        style: AppTextStyles.body.copyWith(color: AppColors.textSecondary),
      ),
      SizedBox(height: gap),
      AppButton(
        label: 'Resend link',
        variant: AppButtonVariant.outline,
        onPressed: _submit,
      ),
      SizedBox(height: gap),
      AppButton(
        label: 'Back to sign in',
        variant: AppButtonVariant.ghost,
        onPressed: () => context.pop(),
      ),
    ];
  }
}
