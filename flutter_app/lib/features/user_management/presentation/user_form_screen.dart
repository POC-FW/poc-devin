import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_theme.dart';
import '../data/user.dart';
import '../data/user_repository.dart';
import '../users_controller.dart';
import 'user_detail_screen.dart';

const _roles = ['Admin', 'Manager', 'Member', 'Viewer'];
const _departments = [
  'Engineering',
  'Design',
  'Product',
  'Sales',
  'Marketing',
  'Operations',
];

class UserFormScreen extends ConsumerStatefulWidget {
  const UserFormScreen({super.key, this.userId});

  /// Null → add mode; otherwise edit mode.
  final String? userId;

  @override
  ConsumerState<UserFormScreen> createState() => _UserFormScreenState();
}

class _UserFormScreenState extends ConsumerState<UserFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  String _role = 'Member';
  String _department = 'Engineering';
  bool _submitting = false;
  bool _loaded = false;

  bool get _isEdit => widget.userId != null;

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    super.dispose();
  }

  void _hydrate(User user) {
    _nameController.text = user.name;
    _emailController.text = user.email;
    _role = user.role;
    _department = user.department ?? 'Engineering';
    _loaded = true;
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _submitting = true);
    try {
      final repo = ref.read(userRepositoryProvider);
      if (_isEdit) {
        await repo.updateUser(
          widget.userId!,
          name: _nameController.text.trim(),
          email: _emailController.text.trim(),
          role: _role,
          department: _department,
        );
      } else {
        await repo.createUser(
          name: _nameController.text.trim(),
          email: _emailController.text.trim(),
          role: _role,
          department: _department,
        );
      }
      ref.invalidate(userDetailProvider);
      await ref.read(usersControllerProvider.notifier).load();
      if (mounted) context.pop();
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isEdit) {
      final userAsync = ref.watch(userDetailProvider(widget.userId!));
      userAsync.whenData((user) {
        if (!_loaded && user != null) {
          WidgetsBinding.instance
              .addPostFrameCallback((_) => _hydrate(user));
        }
      });
      if (userAsync.isLoading) {
        return const Scaffold(
          body: Center(child: CircularProgressIndicator()),
        );
      }
      if (userAsync.value == null) {
        return Scaffold(
          appBar: AppBar(title: const Text('User not found')),
          body: const Center(child: Text('User not found.')),
        );
      }
    }

    return Scaffold(
      backgroundColor: AppColors.canvas,
      appBar: AppBar(
        backgroundColor: AppColors.white,
        surfaceTintColor: Colors.transparent,
        title: Text(
          _isEdit ? 'Edit user' : 'Add user',
          style: AppTextStyles.heading3,
        ),
      ),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(24),
            children: [
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppColors.white,
                  borderRadius:
                      BorderRadius.circular(AppColors.radius),
                  border:
                      Border.all(color: AppColors.borderDefault),
                ),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _field(
                        controller: _nameController,
                        label: 'Full name',
                        hint: 'e.g. Jordan Lee',
                        validator: (v) => (v == null || v.trim().isEmpty)
                            ? 'Enter the user’s name.'
                            : null,
                      ),
                      const SizedBox(height: 16),
                      _field(
                        controller: _emailController,
                        label: 'Email address',
                        hint: 'you@company.com',
                        keyboardType: TextInputType.emailAddress,
                        validator: (v) {
                          final value = v?.trim() ?? '';
                          if (value.isEmpty) {
                            return 'Enter an email address.';
                          }
                          if (!RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
                              .hasMatch(value)) {
                            return 'Enter a valid email address.';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 16),
                      _dropdown(
                        label: 'Role',
                        value: _role,
                        items: _roles,
                        onChanged: (v) =>
                            setState(() => _role = v!),
                      ),
                      const SizedBox(height: 16),
                      _dropdown(
                        label: 'Department',
                        value: _department,
                        items: _departments,
                        onChanged: (v) =>
                            setState(() => _department = v!),
                      ),
                      const SizedBox(height: 24),
                      FilledButton(
                        onPressed: _submitting ? null : _submit,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.actionDefault,
                          foregroundColor: AppColors.white,
                          padding:
                              const EdgeInsets.symmetric(vertical: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(
                                AppColors.radius),
                          ),
                        ),
                        child: Text(
                          _submitting
                              ? (_isEdit ? 'Saving…' : 'Adding…')
                              : (_isEdit ? 'Save changes' : 'Add user'),
                          style: AppTextStyles.label.copyWith(
                            color: AppColors.white,
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed:
                            _submitting ? null : () => context.pop(),
                        child: Text(
                          'Cancel',
                          style: AppTextStyles.label.copyWith(
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _field({
    required TextEditingController controller,
    required String label,
    required String hint,
    required FormFieldValidator<String> validator,
    TextInputType? keyboardType,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.label),
        const SizedBox(height: 8),
        TextFormField(
          controller: controller,
          keyboardType: keyboardType,
          validator: validator,
          style: AppTextStyles.body,
          decoration: InputDecoration(
            hintText: hint,
            hintStyle: AppTextStyles.body.copyWith(
              color: AppColors.textSecondary,
            ),
            filled: true,
            fillColor: AppColors.white,
            contentPadding: const EdgeInsets.symmetric(
                horizontal: 16, vertical: 14),
            border: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.borderDefault),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.borderDefault),
            ),
            errorBorder: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.danger),
            ),
            focusedErrorBorder: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.danger),
            ),
          ),
        ),
      ],
    );
  }

  Widget _dropdown({
    required String label,
    required String value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTextStyles.label),
        const SizedBox(height: 8),
        DropdownButtonFormField<String>(
          initialValue: value,
          items: items
              .map((e) =>
                  DropdownMenuItem(value: e, child: Text(e)))
              .toList(),
          onChanged: onChanged,
          style: AppTextStyles.body,
          decoration: InputDecoration(
            filled: true,
            fillColor: AppColors.white,
            contentPadding: const EdgeInsets.symmetric(
                horizontal: 16, vertical: 14),
            border: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.borderDefault),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius:
                  BorderRadius.circular(AppColors.radius),
              borderSide:
                  const BorderSide(color: AppColors.borderDefault),
            ),
          ),
        ),
      ],
    );
  }
}
