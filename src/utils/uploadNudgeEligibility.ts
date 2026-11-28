/**
 * Upload nudge eligibility — shared by OnboardingScreen's skippable upload
 * step, ProfileScreen's "Add your first track" card, and mirrored (not
 * imported — Deno edge functions can't import app code) in
 * supabase/functions/send-upload-nudges/index.ts via the
 * get_upload_nudge_candidates() SQL function. Keep the three in sync by
 * hand if this logic ever changes.
 *
 * Eligibility (spec, confirmed 2026-11-28):
 *   is_creator = true
 *   AND NOT is_internal_team
 *   AND (
 *     onboarding_user_type IN ('music_creator', 'podcast_creator')
 *     OR onboarding_user_type IS NULL
 *     OR creator_types CONTAINS ANY OF ('musician', 'podcaster', 'dj')
 *   )
 *
 * event_organiser / industry_professional / music_lover are excluded
 * UNLESS creator_types (the separate, CreatorUpgradeScreen-populated
 * multi-select) independently qualifies them.
 *
 * NOTE: "exclude banned and deleted users" from the original spec is NOT
 * implemented here — no column for either concept was found anywhere in
 * this repo or its edge functions (see the audit this was built from).
 * Flagged in the implementation report; add the real column name here and
 * in the SQL function once confirmed.
 */

export type OnboardingUserType =
  | 'music_creator'
  | 'podcast_creator'
  | 'industry_professional'
  | 'music_lover'
  | 'event_organiser'
  | null
  | undefined;

export interface UploadNudgeProfile {
  is_creator?: boolean | null;
  role?: string | null;
  is_internal_team?: boolean | null;
  onboarding_user_type?: OnboardingUserType;
  creator_types?: string[] | null;
}

const QUALIFYING_CREATOR_TYPES = new Set(['musician', 'podcaster', 'dj']);

export function isEligibleForUploadNudge(profile?: UploadNudgeProfile | null): boolean {
  if (!profile) return false;
  const isCreator = profile.is_creator === true || profile.role === 'creator';
  if (!isCreator) return false;
  if (profile.is_internal_team === true) return false;

  const onboardingType = profile.onboarding_user_type;
  if (onboardingType == null || onboardingType === 'music_creator' || onboardingType === 'podcast_creator') {
    return true;
  }
  return (profile.creator_types ?? []).some((t) => QUALIFYING_CREATOR_TYPES.has(t));
}

/** "track" for everyone except podcast creators, who see "episode". */
export function uploadNudgeContentWord(profile?: UploadNudgeProfile | null): 'track' | 'episode' {
  const isPodcaster =
    profile?.onboarding_user_type === 'podcast_creator' ||
    (profile?.creator_types ?? []).includes('podcaster');
  return isPodcaster ? 'episode' : 'track';
}
