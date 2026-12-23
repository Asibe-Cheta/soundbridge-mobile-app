/**
 * Admin API Service
 *
 * Routes admin-only actions (curated opportunities, distribution "mark live",
 * ending a live session as admin) through the web admin API instead of writing
 * to Supabase tables directly, so the web team can require an authenticator
 * code on these actions without the mobile app bypassing it via table RLS.
 */

import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/apiClient';

export type AdminMfaReason = 'mfa_required' | 'mfa_step_up_required' | 'mfa_enrolment_required';

const MFA_REASONS: AdminMfaReason[] = ['mfa_required', 'mfa_step_up_required', 'mfa_enrolment_required'];

export class AdminMfaRequiredError extends Error {
  reason: AdminMfaReason;
  action?: string;

  constructor(reason: AdminMfaReason, action?: string) {
    super('Admin authenticator code required');
    this.name = 'AdminMfaRequiredError';
    this.reason = reason;
    this.action = action;
  }
}

async function adminApiFetch<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('You need to be signed in as an admin to do this.');
  }

  try {
    return await apiFetch<T>(path, {
      method: options.method || 'GET',
      session,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (error: any) {
    if (error?.status === 403) {
      const reason = error.body?.error as string | undefined;
      if (reason && MFA_REASONS.includes(reason as AdminMfaReason)) {
        throw new AdminMfaRequiredError(reason as AdminMfaReason, error.body?.action);
      }
    }
    throw error;
  }
}

/**
 * Verifies a 6-digit authenticator code and swaps in the stepped-up session
 * the server returns, so the retried admin call carries a token the server
 * already knows passed the code check.
 */
export async function verifyAdminMfaCode(code: string, action?: string): Promise<void> {
  const result = await adminApiFetch<{ session?: { access_token?: string; refresh_token?: string } }>(
    '/api/admin/mfa/verify',
    {
      method: 'POST',
      body: { code, ...(action ? { action } : {}) },
    }
  );

  const accessToken = result?.session?.access_token;
  const refreshToken = result?.session?.refresh_token;
  if (!accessToken || !refreshToken) {
    throw new Error('Verification failed. Please try again.');
  }

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error) throw error;
}

export interface CreateCuratedOpportunityParams {
  title: string;
  description: string;
  opportunity_type: string;
  genre_tags: string[];
  location_city: string | null;
  source_url: string | null;
  expires_at: string | null;
}

export const AdminApiService = {
  createCuratedOpportunity(params: CreateCuratedOpportunityParams) {
    return adminApiFetch<{ success: boolean; opportunity: any }>('/api/admin/curated-opportunities', {
      method: 'POST',
      body: params,
    });
  },

  deleteCuratedOpportunity(id: string) {
    return adminApiFetch<{ success: boolean }>(`/api/admin/curated-opportunities?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  markDistributionRequestLive(requestId: string) {
    return adminApiFetch<{ success: boolean; alreadyLive?: boolean }>(
      `/api/admin/distribution-requests/${encodeURIComponent(requestId)}/mark-live`,
      { method: 'POST' }
    );
  },

  endLiveSessionAsAdmin(sessionId: string) {
    return adminApiFetch<{ success: boolean; alreadyEnded?: boolean }>(
      `/api/admin/live-sessions/${encodeURIComponent(sessionId)}/end`,
      { method: 'POST' }
    );
  },
};

export default AdminApiService;
