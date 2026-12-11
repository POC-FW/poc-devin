import { User } from '../../core/models/user.model';

/** PLACEHOLDER DATA: the dashboard has no backend API yet. Values mirror the
 * Figma "Dashboard · Overview" frame (node 47:634) so the layout is real;
 * wire a repository once the API contract exists. */

export interface Metric {
  label: string;
  value: string;
  delta: string;
  up: boolean;
}

export const METRICS: Metric[] = [
  { label: 'Total users', value: '1,284', delta: '+12.4%', up: true },
  { label: 'Active this week', value: '842', delta: '+8.2%', up: true },
  { label: 'Revenue (MTD)', value: '$48.2k', delta: '+4.1%', up: true },
  { label: 'Pending invites', value: '36', delta: '-2.6%', up: false },
];

export const WEEKLY_USERS = [520, 580, 640, 740];
export const WEEKLY_LABELS = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];

export const REVENUE_MONTH_LABELS = [
  'Jun 1', 'Jun 6', 'Jun 11', 'Jun 16', 'Jun 21', 'Jun 26', 'Jun 30',
];
export const REVENUE_Y_LABELS = ['$60k', '$45k', '$30k', '$15k', '$0'];

export interface Notification {
  title: string;
  body: string;
  time: string;
}

export const NOTIFICATIONS: Notification[] = [
  {
    title: 'Your June report is ready',
    body: 'Revenue is up 12.8% from last month.',
    time: '5 min ago',
  },
  {
    title: 'Morgan accepted your invitation',
    body: 'Your Product team now has 8 members.',
    time: '18 min ago',
  },
  {
    title: 'Subscription renewed',
    body: 'Your workspace plan is active until Jul 30.',
    time: '1 hour ago',
  },
];

export const RECENT_USERS: User[] = [
  {
    id: '1',
    name: 'Jordan Lee',
    email: 'jordan.lee@company.com',
    role: 'Admin',
    status: 'active',
    department: 'Engineering',
    lastActive: '2 min ago',
  },
  {
    id: '2',
    name: 'Morgan Chen',
    email: 'morgan.chen@company.com',
    role: 'Manager',
    status: 'active',
    department: 'Product',
    lastActive: '14 min ago',
  },
  {
    id: '3',
    name: 'Alex Rivera',
    email: 'alex.rivera@company.com',
    role: 'Member',
    status: 'invited',
    department: 'Design',
    lastActive: 'Never',
  },
  {
    id: '4',
    name: 'Taylor Brooks',
    email: 'taylor.brooks@company.com',
    role: 'Viewer',
    status: 'active',
    department: 'Sales',
    lastActive: '1 hour ago',
  },
];
