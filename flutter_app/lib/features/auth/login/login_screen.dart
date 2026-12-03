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
import 'login_controller.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;
  bool _keepSignedIn = false;

  static const _editorial = EditorialContent(
    headingLines: ['Your team.', 'One workspace.'],
    body:
        'The people, permissions and everyday work that move your team forward. All in one place.',
    overline: 'MAKE ROOM FOR BETTER WORK',
    guidance: [
      'Bring your team together',
      'See what matters',
      'Keep work moving',
    ],
  );

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    await ref.read(loginControllerProvider.notifier).submit(
          email: _emailController.text,
          password: _passwordController.text,
        );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(loginControllerProvider);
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

  List<Widget> _buildForm(LoginState state, double gap) {
    switch (state.phase) {
      case LoginPhase.success:
        return _successForm(state, gap);
      case LoginPhase.submitting:
        return _submittingForm(gap);
      case LoginPhase.error:
        return _errorForm(state, gap);
      case LoginPhase.ready:
        return _readyForm(state, gap);
    }
  }

  List<Widget> _readyForm(LoginState state, double gap) {
    return [
      _heading(
        overline: 'WORKSPACE ACCOUNT',
        title: 'Welcome back',
        subtitle: 'Sign in to your workspace.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        hint: 'you@company.com',
        helper: 'Use your work email.',
        errorText: state.emailError,
        keyboardType: TextInputType.emailAddress,
        onChanged: (_) => _clearFieldErrors(),
        onSubmitted: (_) => _submit(),
      ),
      SizedBox(height: gap),
      _passwordField(state.passwordError, enabled: true),
      SizedBox(height: gap),
      _signInOptions(enabled: true),
      SizedBox(height: gap),
      AppButton(label: 'Sign in', onPressed: _submit),
      SizedBox(height: gap),
      AppButton(
        label: 'Forgot password?',
        variant: AppButtonVariant.ghost,
        onPressed: () => context.push('/forgot-password'),
      ),
      SizedBox(height: gap),
      Text(
        'Need access? Contact your administrator.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _submittingForm(double gap) {
    return [
      _heading(
        overline: 'WORKSPACE ACCOUNT',
        title: 'Welcome back',
        subtitle: 'Sign in to your workspace.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        helper: 'Use your work email.',
        enabled: false,
      ),
      SizedBox(height: gap),
      _passwordField(null, enabled: false),
      SizedBox(height: gap),
      _signInOptions(enabled: false),
      SizedBox(height: gap),
      const AppButton(label: 'Signing in…', onPressed: null, enabled: false),
      const SizedBox(height: 8),
      const IndeterminateProgress(),
      const SizedBox(height: 8),
      Text('Signing in securely. Please wait.', style: AppTextStyles.caption),
      SizedBox(height: gap),
      Text(
        'Need access? Contact your administrator.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _errorForm(LoginState state, double gap) {
    return [
      _heading(
        overline: 'WORKSPACE ACCOUNT',
        title: 'Welcome back',
        subtitle: 'Sign in to your workspace.',
      ),
      SizedBox(height: gap),
      const AlertBanner(
        tone: AlertTone.danger,
        title: 'We couldn’t sign you in',
        body: 'Check your email and password, then try again.',
      ),
      SizedBox(height: gap),
      AppTextField(
        label: 'Email address',
        controller: _emailController,
        helper: 'Use your work email.',
        keyboardType: TextInputType.emailAddress,
      ),
      SizedBox(height: gap),
      _passwordField(null, enabled: true),
      SizedBox(height: gap),
      _signInOptions(enabled: true),
      SizedBox(height: gap),
      AppButton(label: 'Try again', onPressed: _submit),
      SizedBox(height: gap),
      AppButton(
        label: 'Forgot password?',
        variant: AppButtonVariant.ghost,
        onPressed: () => context.push('/forgot-password'),
      ),
      SizedBox(height: gap),
      Text(
        'Need access? Contact your administrator.',
        style: AppTextStyles.caption,
      ),
    ];
  }

  List<Widget> _successForm(LoginState state, double gap) {
    return [
      _heading(
        overline: 'WORKSPACE ACCOUNT',
        title: 'You’re signed in.',
        subtitle: 'Your workspace is ready when you are.',
      ),
      SizedBox(height: gap),
      AlertBanner(
        tone: AlertTone.success,
        title: 'Sign-in complete',
        body: 'You’re signed in as ${_emailController.text.trim()}.',
      ),
      SizedBox(height: gap),
      AppButton(
        label: 'Continue to dashboard',
        onPressed: () => context.go('/dashboard'),
      ),
      SizedBox(height: gap),
      AppButton(
        label: 'Use a different account',
        variant: AppButtonVariant.ghost,
        onPressed: () {
          ref.read(loginControllerProvider.notifier).reset();
        },
      ),
    ];
  }

  Widget _heading({
    required String overline,
    required String title,
    required String subtitle,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(overline, style: AppTextStyles.overline),
        const SizedBox(height: 8),
        Text(title, style: AppTextStyles.heading1),
        const SizedBox(height: 8),
        Text(subtitle, style: AppTextStyles.body.copyWith(
          color: AppColors.textSecondary,
        )),
      ],
    );
  }

  Widget _passwordField(String? errorText, {required bool enabled}) {
    return AppTextField(
      label: 'Password',
      controller: _passwordController,
      hint: 'Enter your password',
      errorText: errorText,
      obscureText: _obscurePassword,
      enabled: enabled,
      onChanged: (_) => _clearFieldErrors(),
      onSubmitted: (_) => _submit(),
      textInputAction: TextInputAction.done,
    );
  }

  Widget _signInOptions({required bool enabled}) {
    return Row(
      children: [
        Expanded(
          child: InkWell(
            onTap: enabled
                ? () => setState(() => _keepSignedIn = !_keepSignedIn)
                : null,
            borderRadius: BorderRadius.circular(AppColors.radius),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
              children: [
                Container(
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    color: enabled && _keepSignedIn
                        ? AppColors.actionDefault
                        : enabled
                            ? AppColors.white
                            : AppColors.neutralSubtle,
                    borderRadius: BorderRadius.circular(AppColors.radius),
                    border: Border.all(
                      color: enabled
                          ? AppColors.borderStrong
                          : AppColors.borderDefault,
                    ),
                  ),
                  child: enabled && _keepSignedIn
                      ? const Icon(Icons.check, size: 16, color: AppColors.white)
                      : null,
                ),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    'Keep me signed in',
                    style: AppTextStyles.label.copyWith(
                      color: enabled
                          ? AppColors.textPrimary
                          : AppColors.textSecondary,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
              ),
            ),
          ),
        ),
        InkWell(
          onTap: enabled
              ? () => setState(() => _obscurePassword = !_obscurePassword)
              : null,
          borderRadius: BorderRadius.circular(AppColors.radius),
          child: Container(
            height: 40,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            alignment: Alignment.center,
            child: Text(
              _obscurePassword ? 'Show' : 'Hide',
              style: AppTextStyles.label.copyWith(
                color: enabled
                    ? AppColors.actionDefault
                    : AppColors.textSecondary,
              ),
            ),
          ),
        ),
      ],
    );
  }

  void _clearFieldErrors() {
    final state = ref.read(loginControllerProvider);
    if (state.emailError != null || state.passwordError != null) {
      ref.read(loginControllerProvider.notifier).resetFieldErrors();
    }
  }
}
