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

// A request I sent (GET /api/connections/requests?type=sent). The server does
// not yet include recipient_id on each item — it's an additive field coming
// from the web team — so treat it as optional until then.
export interface SentConnectionRequest {
  id: string;
  recipient_id?: string;
  status: ConnectionStatus;
  created_at: string;
}

