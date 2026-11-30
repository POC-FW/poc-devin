import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Backend boundary for authentication.
///
/// PLACEHOLDER: no workspace auth API exists yet (the Java backend exposes no
/// auth endpoints). [SimulatedAuthService] reproduces the Figma state machine
/// deterministically so every designed state is reachable. Replace it with a
/// Dio-backed implementation once the API contract is defined.
abstract class AuthService {
  /// Returns normally on success, throws [AuthException] on failure.
  Future<void> signIn({required String email, required String password});

  /// Returns normally when the reset request is accepted (the API never
  /// confirms whether the email is registered).
  Future<void> requestPasswordReset({required String email});
}

class AuthException implements Exception {
  const AuthException(this.message);
  final String message;
  @override
  String toString() => message;
}

/// Swap this provider for a Dio-backed implementation once the workspace auth
/// API contract is defined.
final authServiceProvider = Provider<AuthService>((ref) => SimulatedAuthService());

class SimulatedAuthService implements AuthService {
  /// Any credentials succeed except password `wrong`, which exercises the
  /// designed error state.
  @override
  Future<void> signIn({required String email, required String password}) async {
    await Future<void>.delayed(const Duration(milliseconds: 1400));
    if (password == 'wrong') {
      throw const AuthException('invalid-credentials');
    }
  }

  @override
  Future<void> requestPasswordReset({required String email}) async {
    await Future<void>.delayed(const Duration(milliseconds: 1400));
    if (email.contains('fail')) {
      throw const AuthException('send-failed');
    }
  }
}
