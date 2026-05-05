import { useEffect, useRef } from 'react';
import { getAccessToken } from '../api/client';
import type { MessageResponse, WsIncomingFrame } from '../api/types';

const WS_URL = 'wss://whisperbox.koyeb.app/ws';
const RECONNECT_DELAY_MS = 3000;

export function useWebSocket(onMessage: (msg: MessageResponse) => void) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);
  // Keep latest callback in a ref so the WebSocket effect never re-runs when it changes
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    isMounted.current = true;

    function connect() {
      const token = getAccessToken();
      if (!token) return;

      const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;

      ws.onopen = () => console.log('[WS] connected');

      ws.onmessage = (event) => {
        console.log('[WS] raw frame:', event.data);
        try {
          const frame: WsIncomingFrame = JSON.parse(event.data);
          console.log('[WS] parsed frame type:', frame.type);
          if (frame.type === 'message.receive') {
            onMessageRef.current(frame.data);
          }
        } catch {
          console.warn('[WS] malformed frame, ignoring');
        }
      };

      ws.onclose = (e) => {
        console.log('[WS] closed, code:', e.code);
        if (isMounted.current) {
          reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
        }
      };

      ws.onerror = (e) => {
        console.error('[WS] error:', e);
        ws.close();
      };
    }

    connect();

    return () => {
      isMounted.current = false;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, []); // no dependency — connection is stable for the lifetime of the component

  return wsRef;
}
