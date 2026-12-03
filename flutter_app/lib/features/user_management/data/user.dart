/// Domain model for workspace user management.
class User {
  const User({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    required this.status,
    this.department,
    this.lastActive,
  });

  final String id;
  final String name;
  final String email;
  final String role;
  final String status; // 'active' | 'invited' | 'suspended'
  final String? department;
  final String? lastActive;

  String get initials {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts.first.isEmpty) return '?';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return (parts.first[0] + parts.last[0]).toUpperCase();
  }
}
