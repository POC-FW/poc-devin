/** Domain model for workspace user management. */
export interface User {
  id: string;
  name: string;
  email: string;
  /** 'Admin' | 'Manager' | 'Member' | 'Viewer' */
  role: string;
  /** 'active' | 'invited' | 'suspended' */
  status: string;
  department?: string;
  lastActive?: string;
}

export function userInitials(user: User): string {
  const parts = user.name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
