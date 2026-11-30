import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_service.dart';

enum LoginPhase { ready, submitting, error, success }

class LoginState {
  const LoginState({
    this.phase = LoginPhase.ready,
    this.emailError,
    this.passwordError,
  });

  final LoginPhase phase;
  final String? emailError;
  final String? passwordError;

  LoginState copyWith({
    LoginPhase? phase,
    String? emailError,
    String? passwordError,
    bool clearErrors = false,
  }) {
    return LoginState(
      phase: phase ?? this.phase,
      emailError: clearErrors ? null : (emailError ?? this.emailError),
      passwordError: clearErrors ? null : (passwordError ?? this.passwordError),
    );
  }
}

final loginControllerProvider =
    NotifierProvider<LoginController, LoginState>(LoginController.new);

class LoginController extends Notifier<LoginState> {
  static final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  @override
  LoginState build() => const LoginState();

  void reset() => state = const LoginState();

  void resetFieldErrors() {
    if (state.phase == LoginPhase.ready &&
        (state.emailError != null || state.passwordError != null)) {
      state = state.copyWith(clearErrors: true);
    }
  }

  Future<void> submit({required String email, required String password}) async {
    final emailError = email.trim().isEmpty || !_emailPattern.hasMatch(email.trim())
        ? 'Enter a valid email address.'
        : null;
    final passwordError =
        password.isEmpty ? 'Enter your password.' : null;

    if (emailError != null || passwordError != null) {
      state = state.copyWith(emailError: emailError, passwordError: passwordError);
      return;
    }

    state = const LoginState(phase: LoginPhase.submitting);
    try {
      await ref
          .read(authServiceProvider)
          .signIn(email: email.trim(), password: password);
      state = const LoginState(phase: LoginPhase.success);
    } on AuthException {
      state = const LoginState(phase: LoginPhase.error);
    }
  }
}
