import api from './client';
import type { ConversationSummary, EncryptedPayload, MessageResponse } from './types';

export async function getConversations(): Promise<ConversationSummary[]> {
  const { data } = await api.get('/conversations');
  return data;
}

export async function getMessages(
  userId: string,
  limit = 50,
  before?: string,
): Promise<MessageResponse[]> {
  const { data } = await api.get(`/conversations/${userId}/messages`, {
    params: { limit, ...(before ? { before } : {}) },
  });
  return data;
}

export async function sendMessage(
  to: string,
  payload: EncryptedPayload,
): Promise<MessageResponse> {
  const { data } = await api.post('/messages', { to, payload });
  return data;
}
