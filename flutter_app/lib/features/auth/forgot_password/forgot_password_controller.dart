import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_service.dart';

enum ForgotPhase { ready, submitting, error, success }

class ForgotPasswordState {
  const ForgotPasswordState({
    this.phase = ForgotPhase.ready,
    this.emailError,
    this.submittedEmail,
  });

  final ForgotPhase phase;
  final String? emailError;
  final String? submittedEmail;

  ForgotPasswordState copyWith({
    ForgotPhase? phase,
    String? emailError,
    String? submittedEmail,
    bool clearEmailError = false,
  }) {
    return ForgotPasswordState(
      phase: phase ?? this.phase,
      emailError: clearEmailError ? null : (emailError ?? this.emailError),
      submittedEmail: submittedEmail ?? this.submittedEmail,
    );
  }
}

final forgotPasswordControllerProvider =
    NotifierProvider<ForgotPasswordController, ForgotPasswordState>(
        ForgotPasswordController.new);

class ForgotPasswordController extends Notifier<ForgotPasswordState> {
  static final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  @override
  ForgotPasswordState build() => const ForgotPasswordState();

  void reset() => state = const ForgotPasswordState();

  void clearEmailError() {
    if (state.phase == ForgotPhase.ready && state.emailError != null) {
      state = state.copyWith(clearEmailError: true);
    }
  }

  Future<void> submit({required String email}) async {
    final trimmed = email.trim();
    if (trimmed.isEmpty || !_emailPattern.hasMatch(trimmed)) {
      state = state.copyWith(emailError: 'Enter a valid email address.');
      return;
    }

    state = const ForgotPasswordState(phase: ForgotPhase.submitting);
    try {
      await ref.read(authServiceProvider).requestPasswordReset(email: trimmed);
      state = ForgotPasswordState(
        phase: ForgotPhase.success,
        submittedEmail: trimmed,
      );
    } on AuthException {
      state = ForgotPasswordState(
        phase: ForgotPhase.error,
        submittedEmail: trimmed,
      );
    }
  }
}
