export interface AuthUser {
  id: number | string;
  handle: string;
  display_name?: string;
  email?: string;
  avatar_url?: string | null;
  bio?: string | null;
  role_id?: number;
  role?: string;
}

export interface AuthSessionInput {
  token?: string | null;
  refreshToken?: string | null;
  user?: AuthUser | null;
}

export interface AuthPayloadEnvelope {
  token?: string;
  accessToken?: string;
  access_token?: string;
  refreshToken?: string;
  refresh_token?: string;
  user?: AuthUser | null;
  data?: {
    token?: string;
    accessToken?: string;
    access_token?: string;
    refreshToken?: string;
    refresh_token?: string;
    user?: AuthUser | null;
  } | null;
}
