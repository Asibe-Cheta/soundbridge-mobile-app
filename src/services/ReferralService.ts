import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/apiClient';

const REFERRAL_KEY = 'soundbridge_referral_code';
const LEGACY_REFERRAL_KEY = 'referral_code_data';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

interface StoredReferral {
  code: string;
  storedAt: number;
}

class ReferralService {
  // ===== REFERRAL CODE STORAGE =====

  async storeReferralCode(code: string): Promise<void> {
    try {
      const normalized = code.toLowerCase().trim();
      await AsyncStorage.setItem(REFERRAL_KEY, normalized);
      const payload: StoredReferral = { code: normalized, storedAt: Date.now() };
      await AsyncStorage.setItem(LEGACY_REFERRAL_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  async getStoredReferralCode(): Promise<string | null> {
    try {
      const plain = await AsyncStorage.getItem(REFERRAL_KEY);
      if (plain) {
        return plain.toLowerCase().trim();
      }

      const legacyRaw = await AsyncStorage.getItem(LEGACY_REFERRAL_KEY);
      if (!legacyRaw) return null;
      const data: StoredReferral = JSON.parse(legacyRaw);
      if (Date.now() - data.storedAt > THIRTY_DAYS_MS) {
        await AsyncStorage.removeItem(LEGACY_REFERRAL_KEY);
        return null;
      }
      return data.code;
    } catch (_) {
      return null;
    }
  }

  async clearReferralCode(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([REFERRAL_KEY, LEGACY_REFERRAL_KEY]);
    } catch (_) {}
  }

  // ===== SUPABASE RPC CALLS =====

  /**
   * `referralCode` — explicit ?ref= code, if present.
   * `fanPageCreatorId` — last profile page visited before signup, if any. The RPC resolves
   * whether that creator is an actual Partner, applies explicit-code-always-wins priority,
   * and avoids double-crediting — no client-side partners lookup needed or possible (RLS).
   */
  async recordReferralSignup(
    referredUserId: string,
    referralCode?: string | null,
    fanPageCreatorId?: string | null,
  ): Promise<void> {
    try {
      await supabase.rpc('record_referral_signup', {
        p_referred_user_id: referredUserId,
        p_referral_code: referralCode ?? null,
        p_fan_page_creator_id: fanPageCreatorId ?? null,
      });
    } catch (err) {
      console.error('[ReferralService] recordReferralSignup error:', err);
    }
  }

  async grantInstitutionalAccess(userId: string, institution: string, accessTier = 'premium'): Promise<void> {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        console.warn('[ReferralService] grantInstitutionalAccess — no auth session, skipping');
        return;
      }

      await apiFetch('/api/user/ensure-partner-benefits', {
        method: 'POST',
        accessToken,
        body: JSON.stringify({ userId, institution, accessTier }),
      });
    } catch (err) {
      console.error('[ReferralService] grantInstitutionalAccess error:', err);
    }
  }
}

export const referralService = new ReferralService();
