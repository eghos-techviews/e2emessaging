export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  encryptedKey: string;
  encryptedKeyForSelf: string;
}

export interface UserProfile {
  id: string;
  username: string;
  display_name: string;
  public_key: string;
  wrapped_private_key: string;
  pbkdf2_salt: string;
  created_at: string;
}

export interface UserPublicInfo {
  id: string;
  username: string;
  display_name: string;
}

export interface AuthTokens {
  access_token: string;
  refresh_token: string;
}

export interface MessageResponse {
  id: string;
  from_user_id: string;
  to_user_id: string;
  payload: EncryptedPayload;
  delivered: boolean;
  created_at: string;
}

export interface ConversationSummary {
  user_id: string;
  display_name: string;
  username: string;
  last_message_at: string;
}

export interface DecryptedMessage extends MessageResponse {
  plaintext: string | null;
  decryptFailed: boolean;
}

export type WsIncomingFrame =
  | { type: 'message.receive'; data: MessageResponse };
