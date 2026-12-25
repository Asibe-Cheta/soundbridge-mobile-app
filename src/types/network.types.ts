export type ConnectionStatus = 'pending' | 'accepted' | 'rejected';

export interface ConnectionRequest {
  id: string;
  from_user_id: string;
  to_user_id: string;
  message?: string;
  status: ConnectionStatus;
  created_at: string;
  from_user: {
    id: string;
    username: string;
    display_name: string;
    avatar_url?: string;
    headline?: string;
  };
}

export interface Connection {
  id: string;
  user_id: string;
  connected_user_id: string;
  connected_at: string;
  user: {
    id: string;
    username: string;
    display_name: string;
    avatar_url?: string;
    headline?: string;
    is_verified?: boolean;
  };
}

export interface ConnectionSuggestion {
  id: string;
  username: string;
  display_name: string;
  avatar_url?: string;
  headline?: string;
  mutual_connections: number;
  reason: string; // e.g., "Works in Gospel Music"
}

// A request I sent (GET /api/connections/requests?type=sent). The `requester`
// object on each item is the current user, not the recipient — use recipient_id.
export interface SentConnectionRequest {
  id: string;
  recipient_id: string;
  status: ConnectionStatus;
  created_at: string;
}

// Where I stand with another user (GET /api/connections/status/{userId}).
export type ConnectWithState = 'none' | 'pending_sent' | 'pending_received' | 'connected' | 'self';

export interface ConnectionStatusResult {
  state: ConnectWithState;
  requestId?: string;
}

