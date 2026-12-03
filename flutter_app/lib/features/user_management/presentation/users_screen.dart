import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_theme.dart';
import '../data/user.dart';
import '../users_controller.dart';
import 'widgets/user_badge.dart';

const _roles = ['All', 'Admin', 'Manager', 'Member', 'Viewer'];
const _statuses = ['All', 'active', 'invited', 'suspended'];
const _departments = [
  'All',
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

class UsersScreen extends ConsumerStatefulWidget {
  const UsersScreen({super.key});

  @override
  ConsumerState<UsersScreen> createState() => _UsersScreenState();
}

class _UsersScreenState extends ConsumerState<UsersScreen> {
  final _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(usersControllerProvider.notifier).load();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(usersControllerProvider);
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;

    return Scaffold(
      backgroundColor: AppColors.canvas,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1100),
            child: ListView(
              padding: const EdgeInsets.all(24),
              children: [
                _PageHeader(isDesktop: isDesktop),
                const SizedBox(height: 24),
                _Toolbar(searchController: _searchController),
                const SizedBox(height: 16),
                _buildBody(state, isDesktop),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBody(UsersState state, bool isDesktop) {
    switch (state.phase) {
      case UsersPhase.loading:
        return const _LoadingCard();
      case UsersPhase.error:
        return _StatusCard(
          icon: Icons.error_outline,
          title: 'Could not load users',
          message: 'Something went wrong. Please try again.',
          actionLabel: 'Retry',
          onAction: () =>
              ref.read(usersControllerProvider.notifier).load(),
        );
      case UsersPhase.empty:
        return const _StatusCard(
          icon: Icons.group_outlined,
          title: 'No users yet',
          message: 'Invite your first team member to get started.',
        );
      case UsersPhase.ready:
        if (state.filtered.isEmpty) {
          return const _StatusCard(
            icon: Icons.search_off,
            title: 'No matching users',
            message: 'Try adjusting your search or filters.',
          );
        }
        return Column(
          children: [
            _UserTable(users: state.pageUsers, isDesktop: isDesktop),
            const SizedBox(height: 16),
            _PaginationBar(),
          ],
        );
    }
  }
}

class _PageHeader extends StatelessWidget {
  const _PageHeader({required this.isDesktop});

  final bool isDesktop;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('User management', style: AppTextStyles.heading1),
              const SizedBox(height: 4),
              Text(
                'Manage workspace members, roles and access.',
                style: AppTextStyles.body.copyWith(
                  color: AppColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
        FilledButton.icon(
          onPressed: () => context.push('/users/new'),
          icon: const Icon(Icons.person_add_alt, size: 18),
          label: const Text('Add user'),
          style: FilledButton.styleFrom(
            backgroundColor: AppColors.actionDefault,
            foregroundColor: AppColors.white,
            padding: const EdgeInsets.symmetric(
                horizontal: 20, vertical: 14),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(AppColors.radius),
            ),
          ),
        ),
      ],
    );
  }
}

class _Toolbar extends ConsumerWidget {
  const _Toolbar({required this.searchController});

  final TextEditingController searchController;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(usersControllerProvider);
    final notifier = ref.read(usersControllerProvider.notifier);
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: isDesktop ? _desktopToolbar(state, notifier) : _mobileToolbar(state, notifier),
    );
  }

  Widget _desktopToolbar(UsersState state, UsersController notifier) {
    return Row(
      children: [
        Expanded(
          flex: 3,
          child: _SearchField(controller: searchController),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _FilterDropdown(
            value: state.roleFilter,
            items: _roles,
            onChanged: notifier.setRoleFilter,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _FilterDropdown(
            value: state.statusFilter,
            items: _statuses,
            onChanged: notifier.setStatusFilter,
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _FilterDropdown(
            value: state.departmentFilter,
            items: _departments,
            onChanged: notifier.setDepartmentFilter,
          ),
        ),
        const SizedBox(width: 12),
        IconButton(
          tooltip: state.sortNameAsc ? 'Sort Z–A' : 'Sort A–Z',
          onPressed: notifier.toggleSort,
          icon: Icon(
            state.sortNameAsc
                ? Icons.arrow_downward
                : Icons.arrow_upward,
            size: 20,
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }

  Widget _mobileToolbar(UsersState state, UsersController notifier) {
    return Column(
      children: [
        _SearchField(controller: searchController),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _FilterDropdown(
                value: state.roleFilter,
                items: _roles,
                onChanged: notifier.setRoleFilter,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _FilterDropdown(
                value: state.statusFilter,
                items: _statuses,
                onChanged: notifier.setStatusFilter,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _FilterDropdown(
                value: state.departmentFilter,
                items: _departments,
                onChanged: notifier.setDepartmentFilter,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

class _SearchField extends ConsumerWidget {
  const _SearchField({required this.controller});

  final TextEditingController controller;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return TextField(
      controller: controller,
      onChanged: (value) =>
          ref.read(usersControllerProvider.notifier).setQuery(value),
      decoration: InputDecoration(
        hintText: 'Search by name or email',
        hintStyle: AppTextStyles.body.copyWith(
          color: AppColors.textSecondary,
        ),
        prefixIcon: const Icon(Icons.search, size: 20),
        filled: true,
        fillColor: AppColors.white,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppColors.radius),
          borderSide: const BorderSide(color: AppColors.borderDefault),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppColors.radius),
          borderSide: const BorderSide(color: AppColors.borderDefault),
        ),
      ),
      style: AppTextStyles.body,
    );
  }
}

class _FilterDropdown extends StatelessWidget {
  const _FilterDropdown({
    required this.value,
    required this.items,
    required this.onChanged,
  });

  final String value;
  final List<String> items;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 48,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value,
          isExpanded: true,
          icon: const Icon(Icons.expand_more, size: 20),
          style: AppTextStyles.label,
          items: items
              .map((e) => DropdownMenuItem(value: e, child: Text(e)))
              .toList(),
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ),
    );
  }
}

class _UserTable extends ConsumerWidget {
  const _UserTable({required this.users, required this.isDesktop});

  final List<User> users;
  final bool isDesktop;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!isDesktop) {
      return Column(
        children: [
          for (final user in users) ...[
            _UserCard(user: user),
            const SizedBox(height: 8),
          ],
        ],
      );
    }
    return Container(
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        children: [
          _headerRow(),
          for (final user in users)
            _UserRow(user: user, onTap: () => context.push('/users/${user.id}')),
        ],
      ),
    );
  }

  Widget _headerRow() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: AppColors.borderDefault)),
      ),
      child: Row(
        children: [
          _headCell('User', flex: 3),
          _headCell('Role', flex: 2),
          _headCell('Department', flex: 2),
          _headCell('Status', flex: 2),
          _headCell('Last active', flex: 2),
          const SizedBox(width: 40),
        ],
      ),
    );
  }

  Widget _headCell(String text, {required int flex}) {
    return Expanded(
      flex: flex,
      child: Text(
        text,
        style: AppTextStyles.caption.copyWith(
          color: AppColors.textSecondary,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _UserRow extends StatelessWidget {
  const _UserRow({required this.user, required this.onTap});

  final User user;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: const BoxDecoration(
          border: Border(bottom: BorderSide(color: AppColors.borderDefault)),
        ),
        child: Row(
          children: [
            Expanded(
              flex: 3,
              child: Row(
                children: [
                  UserAvatar(user: user, radius: 18),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user.name, style: AppTextStyles.label),
                        Text(
                          user.email,
                          style: AppTextStyles.caption,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(flex: 2, child: Text(user.role, style: AppTextStyles.label)),
            Expanded(
              flex: 2,
              child: Text(user.department ?? '—', style: AppTextStyles.label),
            ),
            Expanded(flex: 2, child: StatusBadge(status: user.status)),
            Expanded(
              flex: 2,
              child: Text(user.lastActive ?? '—', style: AppTextStyles.caption),
            ),
            const SizedBox(
              width: 40,
              child: Icon(Icons.chevron_right,
                  size: 20, color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}

class _UserCard extends StatelessWidget {
  const _UserCard({required this.user});

  final User user;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => context.push('/users/${user.id}'),
      borderRadius: BorderRadius.circular(AppColors.radius),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.white,
          borderRadius: BorderRadius.circular(AppColors.radius),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: Row(
          children: [
            UserAvatar(user: user),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(user.name, style: AppTextStyles.label),
                  Text(user.email, style: AppTextStyles.caption),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      StatusBadge(status: user.status),
                      const SizedBox(width: 8),
                      Flexible(
                        child: Text(
                          '${user.role} · ${user.department ?? '—'}',
                          style: AppTextStyles.caption,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right,
                size: 20, color: AppColors.textSecondary),
          ],
        ),
      ),
    );
  }
}

class _PaginationBar extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(usersControllerProvider);
    final notifier = ref.read(usersControllerProvider.notifier);
    final page = state.page + 1;
    final total = state.totalPages;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Row(
        children: [
          Flexible(
            child: Text(
              'Page $page of $total · ${state.pageCount} users',
              style: AppTextStyles.caption,
              overflow: TextOverflow.ellipsis,
            ),
          ),
          const Spacer(),
          _PageButton(
            label: 'Previous',
            onPressed: state.page > 0 ? notifier.previousPage : null,
          ),
          const SizedBox(width: 8),
          _PageButton(
            label: 'Next',
            onPressed: state.page < state.totalPages - 1
                ? notifier.nextPage
                : null,
          ),
        ],
      ),
    );
  }
}

class _PageButton extends StatelessWidget {
  const _PageButton({required this.label, required this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    return InkWell(
      onTap: onPressed,
      borderRadius: BorderRadius.circular(AppColors.radius),
      child: Container(
        height: 36,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(AppColors.radius),
          border: Border.all(
            color: enabled
                ? AppColors.borderStrong
                : AppColors.borderDefault,
          ),
        ),
        child: Text(
          label,
          style: AppTextStyles.label.copyWith(
            color: enabled
                ? AppColors.actionDefault
                : AppColors.textSecondary,
          ),
        ),
      ),
    );
  }
}

class _LoadingCard extends StatelessWidget {
  const _LoadingCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 320,
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: const Center(child: CircularProgressIndicator()),
    );
  }
}

class _StatusCard extends StatelessWidget {
  const _StatusCard({
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(48),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(AppColors.radius),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        children: [
          Icon(icon, size: 40, color: AppColors.textSecondary),
          const SizedBox(height: 16),
          Text(title, style: AppTextStyles.heading3),
          const SizedBox(height: 8),
          Text(
            message,
            style: AppTextStyles.body.copyWith(
              color: AppColors.textSecondary,
            ),
            textAlign: TextAlign.center,
          ),
          if (actionLabel != null) ...[
            const SizedBox(height: 24),
            FilledButton(
              onPressed: onAction,
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.actionDefault,
                foregroundColor: AppColors.white,
              ),
              child: Text(actionLabel!),
            ),
          ],
        ],
      ),
    );
  }
}
