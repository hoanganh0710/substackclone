export type UserRole = 'guest' | 'user' | 'blogger' | 'admin';

export interface User {
  id: number | string;
  email: string;
  handle: string;
  display_name: string;
  bio?: string | null;
  avatar_url?: string | null;
  preferred_language?: string;
  role_id?: number;
  role?: UserRole;
}

export interface AuthPayload {
  token: string;
  refreshToken: string;
  user: User | null;
}

export interface NotificationItem {
  id: string | number;
  type: 'follow' | 'reaction' | 'comment' | 'report_handled' | 'moderation_action' | string;
  actor_name?: string;
  actor_handle?: string;
  actor_avatar_url?: string;
  avatar_url?: string;
  message: string;
  target_url?: string;
  is_read?: boolean;
  created_at: string;
}