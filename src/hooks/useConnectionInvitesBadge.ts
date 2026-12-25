import { useState, useEffect, useCallback, useRef } from 'react';
import { AppState, AppStateStatus, DeviceEventEmitter } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { networkService } from '../services/api/networkService';
import { realtimeService } from '../services/realtime/realtimeService';
import { SB_CONNECTION_REQUESTS_CHANGED } from '../lib/connectionEvents';

/**
 * Count of connection invitations waiting on the current user — drives the
 * Connect tab badge. Refreshes on mount, on a realtime connection_requests
 * insert, when the app returns to the foreground, and whenever something
 * elsewhere emits SB_CONNECTION_REQUESTS_CHANGED (accept/decline/withdraw).
 */
export function useConnectionInvitesBadge() {
  const { user, session } = useAuth();
  const [count, setCount] = useState(0);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const refresh = useCallback(async () => {
    if (!user?.id || !session) {
      setCount(0);
      return;
    }
    try {
      const total = await networkService.getPendingRequestsCount();
      setCount(total);
    } catch (error) {
      console.error('Failed to load connection invites count:', error);
    }
  }, [user?.id, session]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user?.id) return;
    const unsubscribe = realtimeService.subscribeToConnectionRequests(user.id, () => {
      refresh();
    });
    return unsubscribe;
  }, [user?.id, refresh]);

  useEffect(() => {
    const onAppStateChange = (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        refresh();
      }
      appState.current = next;
    };
    const sub = AppState.addEventListener('change', onAppStateChange);
    return () => sub.remove();
  }, [refresh]);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(SB_CONNECTION_REQUESTS_CHANGED, refresh);
    return () => sub.remove();
  }, [refresh]);

  return { count };
}
