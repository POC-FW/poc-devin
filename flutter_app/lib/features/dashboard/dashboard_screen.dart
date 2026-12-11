import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_theme.dart';
import '../user_management/data/user.dart';
import '../user_management/presentation/widgets/user_badge.dart';

/// PLACEHOLDER DATA: the dashboard has no backend API yet. Values mirror the
/// Figma "Dashboard · Overview" frame (node 47:634) so the layout is real;
/// wire a repository once the API contract exists.
class _Metric {
  const _Metric({
    required this.label,
    required this.value,
    required this.delta,
    required this.up,
  });

  final String label;
  final String value;
  final String delta;
  final bool up;
}

const _metrics = [
  _Metric(
      label: 'Total users', value: '1,284', delta: '+12.4%', up: true),
  _Metric(
      label: 'Active this week', value: '842', delta: '+8.2%', up: true),
  _Metric(
      label: 'Revenue (MTD)', value: '\$48.2k', delta: '+4.1%', up: true),
  _Metric(
      label: 'Pending invites', value: '36', delta: '-2.6%', up: false),
];

const _weeklyUsers = [520, 580, 640, 740];
const _weeklyLabels = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
const _revenueMonthLabels = [
  'Jun 1', 'Jun 6', 'Jun 11', 'Jun 16', 'Jun 21', 'Jun 26', 'Jun 30'
];
const _revenueYLabels = ['\$60k', '\$45k', '\$30k', '\$15k', '\$0'];

class _Notification {
  const _Notification(this.title, this.body, this.time);
  final String title;
  final String body;
  final String time;
}

const _notifications = [
  _Notification(
    'Your June report is ready',
    'Revenue is up 12.8% from last month.',
    '5 min ago',
  ),
  _Notification(
    'Morgan accepted your invitation',
    'Your Product team now has 8 members.',
    '18 min ago',
  ),
  _Notification(
    'Subscription renewed',
    'Your workspace plan is active until Jul 30.',
    '1 hour ago',
  ),
];

const _recentUsers = [
  User(
    id: '1',
    name: 'Jordan Lee',
    email: 'jordan.lee@company.com',
    role: 'Admin',
    status: 'active',
    department: 'Engineering',
    lastActive: '2 min ago',
  ),
  User(
    id: '2',
    name: 'Morgan Chen',
    email: 'morgan.chen@company.com',
    role: 'Manager',
    status: 'active',
    department: 'Product',
    lastActive: '14 min ago',
  ),
  User(
    id: '3',
    name: 'Alex Rivera',
    email: 'alex.rivera@company.com',
    role: 'Member',
    status: 'invited',
    department: 'Design',
    lastActive: 'Never',
  ),
  User(
    id: '4',
    name: 'Taylor Brooks',
    email: 'taylor.brooks@company.com',
    role: 'Viewer',
    status: 'active',
    department: 'Sales',
    lastActive: '1 hour ago',
  ),
];

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _scaffoldKey = GlobalKey<ScaffoldState>();
  String? _openMenu; // 'notifications' | 'profile' | null

  void _toggleMenu(String which) {
    setState(() => _openMenu = _openMenu == which ? null : which);
  }

  void _closeMenus() {
    if (_openMenu != null) setState(() => _openMenu = null);
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isDesktop = width >= 840;

    final body = Stack(
      children: [
        Row(
          children: [
            if (isDesktop) const _Sidebar(),
            Expanded(
              child: Column(
                children: [
                  _TopBar(
                    openMenu: _openMenu,
                    onToggleMenu: _toggleMenu,
                  ),
                  Expanded(
                    child: GestureDetector(
                      behavior: HitTestBehavior.translucent,
                      onTap: _closeMenus,
                      child: _OverviewContent(isDesktop: isDesktop),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        if (_openMenu == 'notifications')
          const Positioned(
            top: 96,
            right: 24,
            child: _NotificationsMenu(),
          ),
        if (_openMenu == 'profile')
          const Positioned(
            top: 96,
            right: 24,
            child: _ProfileMenu(),
          ),
      ],
    );

    if (isDesktop) {
      return Scaffold(
        key: _scaffoldKey,
        backgroundColor: AppColors.canvas,
        body: body,
      );
    }

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.canvas,
      drawer: const Drawer(child: _Sidebar()),
      body: body,
    );
  }
}

// ---------------------------------------------------------------------------
// Sidebar (Figma: Navigation/Sidebar, 320 wide)
// ---------------------------------------------------------------------------

class _Sidebar extends StatelessWidget {
  const _Sidebar();

  static const _items = [
    (icon: Icons.dashboard_outlined, label: 'Overview', route: '/dashboard'),
    (icon: Icons.group_outlined, label: 'User management', route: '/users'),
    (icon: Icons.description_outlined, label: 'Reports', route: null),
    (icon: Icons.settings_outlined, label: 'Settings', route: null),
  ];

  @override
  Widget build(BuildContext context) {
    final location = GoRouterState.of(context).uri.path;

    return Container(
      width: 320,
      color: AppColors.white,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 24, 24, 16),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: AppColors.actionDefault,
                      borderRadius:
                          BorderRadius.circular(AppColors.radius),
                    ),
                    alignment: Alignment.center,
                    child: const Text(
                      'W',
                      style: TextStyle(
                        color: AppColors.white,
                        fontWeight: FontWeight.w700,
                        fontSize: 16,
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Text('Workspace', style: AppTextStyles.heading3),
                ],
              ),
            ),
            const Divider(height: 1, color: AppColors.borderDefault),
            const SizedBox(height: 16),
            for (final item in _items)
              _NavItem(
                icon: item.icon,
                label: item.label,
                active: location == item.route ||
                    (item.route == '/dashboard' &&
                        location == '/dashboard') ||
                    (item.route == '/users' && location.startsWith('/users')),
                onTap: item.route == null
                    ? null
                    : () => context.go(item.route!),
              ),
            const Spacer(),
            const Divider(height: 1, color: AppColors.borderDefault),
            ListTile(
              leading: const UserAvatar(
                user: User(
                  id: 'me',
                  name: 'Jordan Lee',
                  email: 'jordan.lee@company.com',
                  role: 'Admin',
                  status: 'active',
                ),
                radius: 18,
              ),
              title: Text('Jordan Lee', style: AppTextStyles.label),
              subtitle: Text('Workspace administrator',
                  style: AppTextStyles.caption),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final color = active ? AppColors.actionDefault : AppColors.textSecondary;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
      child: Material(
        color: active ? AppColors.actionSubtle : Colors.transparent,
        borderRadius: BorderRadius.circular(AppColors.radius),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(AppColors.radius),
          child: Padding(
            padding: const EdgeInsets.symmetric(
                horizontal: 12, vertical: 12),
            child: Row(
              children: [
                Icon(icon, size: 20, color: color),
                const SizedBox(width: 12),
                Text(
                  label,
                  style: AppTextStyles.label.copyWith(
                    color: active
                        ? AppColors.actionDefault
                        : AppColors.textPrimary,
                    fontWeight:
                        active ? FontWeight.w600 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Top navigation (Figma: Navigation/Top bar, 80 high)
// ---------------------------------------------------------------------------

class _TopBar extends StatelessWidget {
  const _TopBar({required this.openMenu, required this.onToggleMenu});

  final String? openMenu;
  final ValueChanged<String> onToggleMenu;

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;

    return Container(
      height: 80,
      padding: EdgeInsets.symmetric(horizontal: isDesktop ? 32 : 16),
      decoration: const BoxDecoration(
        color: AppColors.white,
        border: Border(bottom: BorderSide(color: AppColors.borderDefault)),
      ),
      child: Row(
        children: [
          if (!isDesktop)
            IconButton(
              icon: const Icon(Icons.menu, color: AppColors.textPrimary),
              onPressed: () => Scaffold.of(context).openDrawer(),
            ),
          Expanded(
            child: Align(
              alignment: Alignment.centerLeft,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 420),
                child: TextField(
                  decoration: InputDecoration(
                    hintText: 'Search…',
                    hintStyle: AppTextStyles.body.copyWith(
                      color: AppColors.textSecondary,
                    ),
                    prefixIcon:
                        const Icon(Icons.search, size: 20),
                    filled: true,
                    fillColor: AppColors.canvas,
                    contentPadding: const EdgeInsets.symmetric(
                        horizontal: 16, vertical: 12),
                    border: OutlineInputBorder(
                      borderRadius:
                          BorderRadius.circular(AppColors.radius),
                      borderSide: const BorderSide(
                          color: AppColors.borderDefault),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius:
                          BorderRadius.circular(AppColors.radius),
                      borderSide: const BorderSide(
                          color: AppColors.borderDefault),
                    ),
                  ),
                  style: AppTextStyles.body,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          _MenuButton(
            icon: Icons.notifications_outlined,
            badge: '3',
            open: openMenu == 'notifications',
            onTap: () => onToggleMenu('notifications'),
          ),
          const SizedBox(width: 8),
          KeyedSubtree(
            key: const Key('profile-menu-button'),
            child: _MenuButton(
              icon: null,
              open: openMenu == 'profile',
              onTap: () => onToggleMenu('profile'),
              child: const UserAvatar(
                user: User(
                  id: 'me',
                  name: 'Jordan Lee',
                  email: 'jordan.lee@company.com',
                  role: 'Admin',
                  status: 'active',
                ),
                radius: 18,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MenuButton extends StatelessWidget {
  const _MenuButton({
    required this.icon,
    required this.open,
    required this.onTap,
    this.badge,
    this.child,
  });

  final IconData? icon;
  final String? badge;
  final bool open;
  final VoidCallback onTap;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: open ? AppColors.actionSubtle : Colors.transparent,
      borderRadius: BorderRadius.circular(AppColors.radius),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(AppColors.radius),
        child: Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppColors.radius),
            border: Border.all(
              color: open ? AppColors.actionDefault : Colors.transparent,
            ),
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Center(
                child: child ??
                    Icon(icon, size: 22, color: AppColors.textPrimary),
              ),
              if (badge != null)
                Positioned(
                  top: 6,
                  right: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                        horizontal: 5, vertical: 1),
                    decoration: BoxDecoration(
                      color: AppColors.danger,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      badge!,
                      style: AppTextStyles.caption.copyWith(
                        color: AppColors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        height: 1.2,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Dropdown menus (Figma: 47:800 notifications, 47:816 profile)
// ---------------------------------------------------------------------------

class _MenuCard extends StatelessWidget {
  const _MenuCard({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Material(
      elevation: 8,
      borderRadius: BorderRadius.circular(12),
      color: AppColors.white,
      child: Container(
        width: 360,
        constraints: const BoxConstraints(maxHeight: 480),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.borderDefault),
        ),
        child: child,
      ),
    );
  }
}

class _NotificationsMenu extends StatelessWidget {
  const _NotificationsMenu();

  @override
  Widget build(BuildContext context) {
    return _MenuCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
            child: Row(
              children: [
                Flexible(
                  child: Text('Notifications',
                      style: AppTextStyles.heading3,
                      overflow: TextOverflow.ellipsis),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                      horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.actionSubtle,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    '3 new',
                    style: AppTextStyles.caption.copyWith(
                      color: AppColors.actionDefault,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 24, color: AppColors.borderDefault),
          Flexible(
            child: ListView.separated(
              shrinkWrap: true,
              padding: const EdgeInsets.symmetric(horizontal: 24),
              itemCount: _notifications.length,
              separatorBuilder: (_, _) => const SizedBox(height: 24),
              itemBuilder: (context, i) {
                final n = _notifications[i];
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(n.title, style: AppTextStyles.label),
                    const SizedBox(height: 4),
                    Text(
                      n.body,
                      style: AppTextStyles.caption,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      n.time,
                      style: AppTextStyles.caption.copyWith(
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
          const Divider(height: 24, color: AppColors.borderDefault),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 16),
            child: Row(
              children: [
                Flexible(
                  child: InkWell(
                    onTap: () {},
                    child: Text(
                      'Mark all as read',
                      style: AppTextStyles.label.copyWith(
                        color: AppColors.actionDefault,
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Flexible(
                  child: InkWell(
                    onTap: () {},
                    child: Text(
                      'View all notifications →',
                      style: AppTextStyles.label.copyWith(
                        color: AppColors.actionDefault,
                      ),
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.right,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileMenu extends StatelessWidget {
  const _ProfileMenu();

  static const _items = [
    'My profile',
    'Account settings',
    'Workspace settings',
    'Help & support',
  ];

  @override
  Widget build(BuildContext context) {
    return _MenuCard(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Jordan Lee', style: AppTextStyles.heading3),
                const SizedBox(height: 4),
                Text(
                  'jordan.lee@company.com',
                  style: AppTextStyles.body.copyWith(
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Workspace administrator',
                  style: AppTextStyles.caption,
                ),
              ],
            ),
          ),
          const Divider(height: 32, color: AppColors.borderDefault),
          for (final label in _items)
            InkWell(
              onTap: () {},
              child: Padding(
                padding: const EdgeInsets.symmetric(
                    horizontal: 24, vertical: 12),
                child: Row(
                  children: [
                    Expanded(child: Text(label, style: AppTextStyles.label)),
                    const Text('›',
                        style: TextStyle(
                            color: AppColors.textSecondary, fontSize: 18)),
                  ],
                ),
              ),
            ),
          const Divider(height: 24, color: AppColors.borderDefault),
          InkWell(
            onTap: () => context.go('/login'),
            child: const Padding(
              padding: EdgeInsets.fromLTRB(24, 12, 24, 16),
              child: Text('Sign out', style: TextStyle(color: AppColors.danger)),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Overview content
// ---------------------------------------------------------------------------

class _OverviewContent extends StatelessWidget {
  const _OverviewContent({required this.isDesktop});

  final bool isDesktop;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1536),
        child: ListView(
          padding: EdgeInsets.fromLTRB(
              isDesktop ? 32 : 16, isDesktop ? 32 : 16, isDesktop ? 32 : 16, 32),
          children: const [
            _OverviewHeader(),
            SizedBox(height: 24),
            _CounterButton(),
            SizedBox(height: 24),
            _SummaryCards(),
            SizedBox(height: 24),
            _AnalyticsRow(),
            SizedBox(height: 24),
            _RecentActivity(),
          ],
        ),
      ),
    );
  }
}

class _OverviewHeader extends StatelessWidget {
  const _OverviewHeader();

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Overview', style: AppTextStyles.heading1),
        const SizedBox(height: 8),
        Text(
          'Welcome back, Jordan. Here’s what’s happening in your workspace.',
          style: AppTextStyles.body.copyWith(
            color: AppColors.textSecondary,
          ),
        ),
        const SizedBox(height: 16),
        if (isDesktop)
          Row(
            children: [
              _HeaderButton(
                label: 'Export report',
                primary: false,
                width: 240,
                onPressed: () {},
              ),
              const SizedBox(width: 16),
              _HeaderButton(
                label: 'Invite member',
                primary: true,
                width: 160,
                onPressed: () => context.push('/users/new'),
              ),
            ],
          )
        else
          Row(
            children: [
              Expanded(
                child: _HeaderButton(
                  label: 'Export report',
                  primary: false,
                  onPressed: () {},
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _HeaderButton(
                  label: 'Invite member',
                  primary: true,
                  onPressed: () => context.push('/users/new'),
                ),
              ),
            ],
          ),
      ],
    );
  }
}

class _HeaderButton extends StatelessWidget {
  const _HeaderButton({
    required this.label,
    required this.primary,
    required this.onPressed,
    this.width,
  });

  final String label;
  final bool primary;
  final VoidCallback onPressed;
  final double? width;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      height: 40,
      child: FilledButton(
        onPressed: onPressed,
        style: FilledButton.styleFrom(
          backgroundColor:
              primary ? AppColors.actionDefault : AppColors.white,
          foregroundColor:
              primary ? AppColors.white : AppColors.textPrimary,
          side: primary
              ? null
              : const BorderSide(color: AppColors.borderStrong),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppColors.radius),
          ),
          textStyle: AppTextStyles.label,
        ),
        child: Text(label),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Feature counter button (count starts at 0, tap to increment)
// ---------------------------------------------------------------------------

class _CounterButton extends StatefulWidget {
  const _CounterButton();

  @override
  State<_CounterButton> createState() => _CounterButtonState();
}

class _CounterButtonState extends State<_CounterButton> {
  int _count = 0;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.white,
      borderRadius: BorderRadius.circular(AppColors.radius),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppColors.radius),
        onTap: () => setState(() => _count++),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(AppColors.radius),
            border: Border.all(color: AppColors.borderStrong),
          ),
          child: Row(
            children: [
              Text('Feature button', style: AppTextStyles.label),
              const Spacer(),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.actionDefault,
                  borderRadius:
                      BorderRadius.circular(AppColors.radius),
                ),
                child: Text(
                  '$_count',
                  style: AppTextStyles.label.copyWith(
                    color: AppColors.white,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Summary metric cards (Figma: Card/Metric, 366×186)
// ---------------------------------------------------------------------------

class _SummaryCards extends StatelessWidget {
  const _SummaryCards();

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;

    final cards = [
      for (final m in _metrics)
        _MetricCard(metric: m, height: isDesktop ? 186 : null),
    ];

    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (var i = 0; i < cards.length; i++) ...[
            if (i > 0) const SizedBox(width: 24),
            Expanded(child: cards[i]),
          ],
        ],
      );
    }
    return Column(
      children: [
        for (var i = 0; i < cards.length; i++) ...[
          if (i > 0) const SizedBox(height: 12),
          cards[i],
        ],
      ],
    );
  }
}

class _MetricCard extends StatelessWidget {
  const _MetricCard({required this.metric, this.height});

  final _Metric metric;
  final double? height;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            metric.label,
            style: AppTextStyles.caption.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 16),
          Text(metric.value, style: AppTextStyles.display.copyWith(fontSize: 32, height: 40 / 32)),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(
                horizontal: 8, vertical: 2),
            decoration: BoxDecoration(
              color: metric.up
                  ? AppColors.successSubtle
                  : AppColors.dangerSubtle,
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              '${metric.up ? '↑' : '↓'} ${metric.delta}',
              style: AppTextStyles.caption.copyWith(
                color:
                    metric.up ? AppColors.success : AppColors.danger,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Analytics (Figma: 47:699 revenue chart + 47:700 active users bars)
// ---------------------------------------------------------------------------

class _AnalyticsRow extends StatelessWidget {
  const _AnalyticsRow();

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.sizeOf(context).width >= 1100;

    final revenue = _ChartCard(
      title: 'Revenue overview',
      subtitle: 'Cumulative revenue · June 2025',
      height: isDesktop ? 380 : 320,
      child: const _RevenueChart(),
    );
    final users = _ChartCard(
      title: 'Active users',
      subtitle: '2,480  ·  +8.2% vs. previous month',
      height: isDesktop ? 380 : 300,
      child: const _UsersBarChart(),
    );

    if (isDesktop) {
      return Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(flex: 2, child: revenue),
          const SizedBox(width: 24),
          Expanded(child: users),
        ],
      );
    }
    return Column(
      children: [revenue, const SizedBox(height: 12), users],
    );
  }
}

class _ChartCard extends StatelessWidget {
  const _ChartCard({
    required this.title,
    required this.subtitle,
    required this.height,
    required this.child,
  });

  final String title;
  final String subtitle;
  final double height;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: height,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppTextStyles.heading3),
          const SizedBox(height: 8),
          Text(
            subtitle,
            style: AppTextStyles.caption.copyWith(
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 24),
          Expanded(child: child),
        ],
      ),
    );
  }
}

/// Line/area chart approximating Figma vectors 47:724–47:727.
class _RevenueChart extends StatelessWidget {
  const _RevenueChart();

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final w = constraints.maxWidth;
        final h = constraints.maxHeight;
        return CustomPaint(
          size: Size(w, h),
          painter: _RevenuePainter(),
          child: Stack(
            children: [
              // Y-axis labels
              for (var i = 0; i < _revenueYLabels.length; i++)
                Positioned(
                  left: 0,
                  top: h * (i / (_revenueYLabels.length - 1)) - 8,
                  width: 48,
                  child: Text(
                    _revenueYLabels[i],
                    style: AppTextStyles.caption.copyWith(fontSize: 11),
                    textAlign: TextAlign.right,
                  ),
                ),
              // X-axis labels
              for (var i = 0; i < _revenueMonthLabels.length; i++)
                Positioned(
                  left: 48 + (w - 60) * (i / (_revenueMonthLabels.length - 1)) - 16,
                  bottom: 0,
                  width: 64,
                  child: Text(
                    _revenueMonthLabels[i],
                    style: AppTextStyles.caption.copyWith(fontSize: 11),
                    textAlign: TextAlign.center,
                  ),
                ),
              // Legend
              Positioned(
                top: 0,
                right: 0,
                child: Row(
                  children: [
                    _LegendSwatch(color: AppColors.actionDefault, filled: true),
                    const SizedBox(width: 4),
                    Text('June', style: AppTextStyles.caption.copyWith(fontSize: 11)),
                    const SizedBox(width: 16),
                    _LegendSwatch(color: AppColors.borderStrong, filled: false),
                    const SizedBox(width: 4),
                    Text('May', style: AppTextStyles.caption.copyWith(fontSize: 11)),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _LegendSwatch extends StatelessWidget {
  const _LegendSwatch({required this.color, required this.filled});
  final Color color;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 20,
      height: filled ? 3 : 2,
      margin: const EdgeInsets.only(bottom: 6),
      color: color,
    );
  }
}

class _RevenuePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const left = 56.0;
    const top = 8.0;
    const bottom = 28.0;
    final plotW = size.width - left - 8;
    final plotH = size.height - top - bottom;

    // Grid lines
    final gridPaint = Paint()
      ..color = AppColors.borderDefault
      ..strokeWidth = 1;
    for (var i = 0; i < 5; i++) {
      final y = top + plotH * (i / 4);
      canvas.drawLine(Offset(left, y), Offset(left + plotW, y), gridPaint);
    }

    // June cumulative revenue (area + line)
    final junePath = Path()
      ..moveTo(left, top + plotH * 0.16)
      ..cubicTo(
          left + plotW * 0.25, top + plotH * 0.20,
          left + plotW * 0.5, top + plotH * 0.34,
          left + plotW * 0.75, top + plotH * 0.52)
      ..cubicTo(
          left + plotW * 0.9, top + plotH * 0.62,
          left + plotW * 0.98, top + plotH * 0.66,
          left + plotW, top + plotH * 0.68)
      ..lineTo(left + plotW, top + plotH)
      ..lineTo(left, top + plotH)
      ..close();
    canvas.drawPath(
      junePath,
      Paint()
        ..color = AppColors.actionDefault.withValues(alpha: 0.12),
    );

    final juneLine = Path()
      ..moveTo(left, top + plotH * 0.16)
      ..cubicTo(
          left + plotW * 0.25, top + plotH * 0.20,
          left + plotW * 0.5, top + plotH * 0.34,
          left + plotW * 0.75, top + plotH * 0.52)
      ..cubicTo(
          left + plotW * 0.9, top + plotH * 0.62,
          left + plotW * 0.98, top + plotH * 0.66,
          left + plotW, top + plotH * 0.68);
    canvas.drawPath(
      juneLine,
      Paint()
        ..color = AppColors.actionDefault
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.5
        ..strokeCap = StrokeCap.round,
    );

    // May cumulative revenue (dashed-looking thin line)
    final mayLine = Path()
      ..moveTo(left, top + plotH * 0.28)
      ..cubicTo(
          left + plotW * 0.3, top + plotH * 0.34,
          left + plotW * 0.6, top + plotH * 0.46,
          left + plotW, top + plotH * 0.60);
    canvas.drawPath(
      mayLine,
      Paint()
        ..color = AppColors.borderStrong
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..strokeCap = StrokeCap.round,
    );

    // Latest revenue point
    canvas.drawCircle(
      Offset(left + plotW, top + plotH * 0.68),
      4,
      Paint()..color = AppColors.actionDefault,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _UsersBarChart extends StatelessWidget {
  const _UsersBarChart();

  @override
  Widget build(BuildContext context) {
    const maxValue = 800.0;
    return LayoutBuilder(
      builder: (context, constraints) {
        final chartHeight = constraints.maxHeight - 40;
        return Column(
          children: [
            Expanded(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  for (var i = 0; i < _weeklyUsers.length; i++)
                    Expanded(
                      child: Padding(
                        padding:
                            const EdgeInsets.symmetric(horizontal: 10),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.end,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              '${_weeklyUsers[i]}',
                              style: AppTextStyles.caption
                                  .copyWith(fontSize: 11),
                            ),
                            const SizedBox(height: 4),
                            Container(
                              height: math.max(
                                  8,
                                  chartHeight *
                                      (_weeklyUsers[i] / maxValue)),
                              decoration: BoxDecoration(
                                color: AppColors.actionDefault,
                                borderRadius:
                                    const BorderRadius.vertical(
                                        top: Radius.circular(4)),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                for (final label in _weeklyLabels)
                  Expanded(
                    child: Text(
                      label,
                      textAlign: TextAlign.center,
                      style:
                          AppTextStyles.caption.copyWith(fontSize: 11),
                    ),
                  ),
              ],
            ),
          ],
        );
      },
    );
  }
}

// ---------------------------------------------------------------------------
// Recent activity table (Figma: Table/Users, 1536×474)
// ---------------------------------------------------------------------------

class _RecentActivity extends StatelessWidget {
  const _RecentActivity();

  static const _heads = ['User', 'Role', 'Department', 'Status', 'Last active'];
  static const _flex = [3, 2, 2, 2, 2];

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.sizeOf(context).width >= 840;

    return Container(
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 0),
            child: Text('Recent activity', style: AppTextStyles.heading3),
          ),
          const SizedBox(height: 16),
          if (isDesktop) _buildTable() else _buildCards(),
        ],
      ),
    );
  }

  Widget _buildTable() {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Row(
            children: [
              for (var i = 0; i < _heads.length; i++)
                Expanded(
                  flex: _flex[i],
                  child: Text(
                    _heads[i],
                    style: AppTextStyles.caption.copyWith(
                      color: AppColors.textSecondary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
            ],
          ),
        ),
        const Divider(height: 24, color: AppColors.borderDefault),
        for (final user in _recentUsers)
          _ActivityRow(user: user),
        const SizedBox(height: 8),
      ],
    );
  }

  Widget _buildCards() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      child: Column(
        children: [
          for (final user in _recentUsers)
            _ActivityCard(user: user),
        ],
      ),
    );
  }
}

class _ActivityRow extends StatelessWidget {
  const _ActivityRow({required this.user});

  final User user;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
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
            child: Text(
              user.lastActive ?? '—',
              style: AppTextStyles.caption,
            ),
          ),
        ],
      ),
    );
  }
}

class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.user});

  final User user;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.canvas,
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
          Text(user.lastActive ?? '—', style: AppTextStyles.caption),
        ],
      ),
    );
  }
}
