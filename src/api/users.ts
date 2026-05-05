import api from './client';
import type { UserPublicInfo } from './types';

export async function searchUsers(q: string): Promise<UserPublicInfo[]> {
  const { data } = await api.get('/users/search', { params: { q } });
  return data;
}

export async function getUserPublicKey(userId: string): Promise<string> {
  const { data } = await api.get(`/users/${userId}/public-key`);
  return data.public_key;
}
