import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'data/user.dart';
import 'data/user_repository.dart';

enum UsersPhase { loading, ready, empty, error }

class UsersState {
  const UsersState({
    this.phase = UsersPhase.loading,
    this.users = const [],
    this.query = '',
    this.roleFilter = 'All',
    this.statusFilter = 'All',
    this.departmentFilter = 'All',
    this.page = 0,
    this.pageSize = 8,
    this.sortNameAsc = true,
  });

  final UsersPhase phase;
  final List<User> users;
  final String query;
  final String roleFilter;
  final String statusFilter;
  final String departmentFilter;
  final int page;
  final int pageSize;
  final bool sortNameAsc;

  List<User> get filtered {
    final q = query.trim().toLowerCase();
    return users.where((u) {
      if (q.isNotEmpty &&
          !u.name.toLowerCase().contains(q) &&
          !u.email.toLowerCase().contains(q)) {
        return false;
      }
      if (roleFilter != 'All' && u.role != roleFilter) return false;
      if (statusFilter != 'All' && u.status != statusFilter) return false;
      if (departmentFilter != 'All' && u.department != departmentFilter) {
        return false;
      }
      return true;
    }).toList()
      ..sort((a, b) => sortNameAsc
          ? a.name.compareTo(b.name)
          : b.name.compareTo(a.name));
  }

  int get totalPages =>
      filtered.isEmpty ? 1 : (filtered.length / pageSize).ceil();

  int get pageCount => filtered.length;

  List<User> get pageUsers {
    final all = filtered;
    final start = page * pageSize;
    if (start >= all.length) return const [];
    return all.sublist(
        start, start + pageSize > all.length ? all.length : start + pageSize);
  }

  UsersState copyWith({
    UsersPhase? phase,
    List<User>? users,
    String? query,
    String? roleFilter,
    String? statusFilter,
    String? departmentFilter,
    int? page,
    int? pageSize,
    bool? sortNameAsc,
  }) {
    return UsersState(
      phase: phase ?? this.phase,
      users: users ?? this.users,
      query: query ?? this.query,
      roleFilter: roleFilter ?? this.roleFilter,
      statusFilter: statusFilter ?? this.statusFilter,
      departmentFilter: departmentFilter ?? this.departmentFilter,
      page: page ?? this.page,
      pageSize: pageSize ?? this.pageSize,
      sortNameAsc: sortNameAsc ?? this.sortNameAsc,
    );
  }
}

final usersControllerProvider =
    NotifierProvider<UsersController, UsersState>(UsersController.new);

class UsersController extends Notifier<UsersState> {
  @override
  UsersState build() => const UsersState();

  Future<void> load() async {
    state = state.copyWith(phase: UsersPhase.loading);
    try {
      final users = await ref.read(userRepositoryProvider).listUsers();
      state = UsersState(
        phase: users.isEmpty ? UsersPhase.empty : UsersPhase.ready,
        users: users,
      );
    } catch (_) {
      state = state.copyWith(phase: UsersPhase.error);
    }
  }

  void setQuery(String query) =>
      state = state.copyWith(query: query, page: 0);

  void setRoleFilter(String role) =>
      state = state.copyWith(roleFilter: role, page: 0);

  void setStatusFilter(String status) =>
      state = state.copyWith(statusFilter: status, page: 0);

  void setDepartmentFilter(String department) =>
      state = state.copyWith(departmentFilter: department, page: 0);

  void nextPage() {
    if (state.page < state.totalPages - 1) {
      state = state.copyWith(page: state.page + 1);
    }
  }

  void previousPage() {
    if (state.page > 0) state = state.copyWith(page: state.page - 1);
  }

  void toggleSort() => state = state.copyWith(sortNameAsc: !state.sortNameAsc);

  /// Remove a user optimistically; used after a confirmed delete.
  void removeUser(String id) {
    final remaining = state.users.where((u) => u.id != id).toList();
    var next = state.copyWith(
      users: remaining,
      phase: remaining.isEmpty ? UsersPhase.empty : UsersPhase.ready,
    );
    final maxPage = next.totalPages - 1;
    if (next.page > maxPage) {
      next = next.copyWith(page: maxPage < 0 ? 0 : maxPage);
    }
    state = next;
  }
}
