import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'user.dart';

/// Backend boundary for user management.
///
/// PLACEHOLDER: no user-management API exists yet. [SimulatedUserRepository]
/// serves deterministic in-memory data so every designed state (list, search,
/// filters, pagination, empty, detail, add/edit, delete) is reachable.
/// Replace with a Dio-backed implementation once the API contract exists.
abstract class UserRepository {
  Future<List<User>> listUsers();
  Future<User?> getUser(String id);
  Future<User> createUser({
    required String name,
    required String email,
    required String role,
    required String department,
  });
  Future<User> updateUser(
    String id, {
    required String name,
    required String email,
    required String role,
    required String department,
  });
  Future<void> deleteUser(String id);
}

class SimulatedUserRepository implements UserRepository {
  final List<User> _users = List.of(_seedUsers);
  int _nextId = 100;

  @override
  Future<List<User>> listUsers() async {
    await Future<void>.delayed(const Duration(milliseconds: 400));
    return List.unmodifiable(_users);
  }

  @override
  Future<User?> getUser(String id) async {
    await Future<void>.delayed(const Duration(milliseconds: 200));
    for (final u in _users) {
      if (u.id == id) return u;
    }
    return null;
  }

  @override
  Future<User> createUser({
    required String name,
    required String email,
    required String role,
    required String department,
  }) async {
    await Future<void>.delayed(const Duration(milliseconds: 400));
    final user = User(
      id: '${_nextId++}',
      name: name,
      email: email,
      role: role,
      department: department,
      status: 'invited',
      lastActive: 'Never',
    );
    _users.add(user);
    return user;
  }

  @override
  Future<User> updateUser(
    String id, {
    required String name,
    required String email,
    required String role,
    required String department,
  }) async {
    await Future<void>.delayed(const Duration(milliseconds: 400));
    final index = _users.indexWhere((u) => u.id == id);
    if (index == -1) throw StateError('User not found: $id');
    final updated = User(
      id: id,
      name: name,
      email: email,
      role: role,
      department: department,
      status: _users[index].status,
      lastActive: _users[index].lastActive,
    );
    _users[index] = updated;
    return updated;
  }

  @override
  Future<void> deleteUser(String id) async {
    await Future<void>.delayed(const Duration(milliseconds: 300));
    _users.removeWhere((u) => u.id == id);
  }
}

final userRepositoryProvider =
    Provider<UserRepository>((ref) => SimulatedUserRepository());

const _roles = ['Admin', 'Manager', 'Member', 'Viewer'];
const _statuses = ['active', 'invited', 'suspended'];
const _departments = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

final List<User> _seedUsers = List.generate(24, (i) {
  final role = _roles[i % _roles.length];
  final status = _statuses[i % _statuses.length];
  final dept = _departments[i % _departments.length];
  return User(
    id: '${i + 1}',
    name: 'User ${i + 1} Example',
    email: 'user${i + 1}@company.com',
    role: role,
    status: status,
    department: dept,
    lastActive: status == 'invited' ? 'Never' : '${(i % 28) + 1} days ago',
  );
});
