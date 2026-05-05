import api from './client';
import type { AuthTokens, UserProfile } from './types';

export interface RegisterPayload {
  username: string;
  display_name: string;
  password: string;
  public_key: string;
  wrapped_private_key: string;
  pbkdf2_salt: string;
}

export async function register(
  payload: RegisterPayload,
): Promise<AuthTokens & { user: UserProfile }> {
  const { data } = await api.post('/auth/register', payload);
  return data;
}

export async function login(
  username: string,
  password: string,
): Promise<AuthTokens & { user: UserProfile }> {
  const { data } = await api.post('/auth/login', { username, password });
  return data;
}

export async function getMe(): Promise<UserProfile> {
  const { data } = await api.get('/auth/me');
  return data;
}

export async function refreshToken(
  refresh_token: string,
): Promise<{ access_token: string; expires_in: number }> {
  const { data } = await api.post('/auth/refresh', { refresh_token });
  return data;
}

export async function logout(refresh_token: string): Promise<void> {
  await api.post('/auth/logout', { refresh_token });
}
