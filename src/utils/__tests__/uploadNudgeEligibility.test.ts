import { isEligibleForUploadNudge, uploadNudgeContentWord } from '../uploadNudgeEligibility';

const base = { is_creator: true, onboarding_user_type: 'music_creator' as const };

describe('isEligibleForUploadNudge', () => {
  it('rejects a non-creator', () => {
    expect(isEligibleForUploadNudge({ is_creator: false, role: 'listener' })).toBe(false);
  });

  it('accepts via role=creator even when is_creator is not set', () => {
    expect(isEligibleForUploadNudge({ role: 'creator', onboarding_user_type: null })).toBe(true);
  });

  it('accepts music_creator and podcast_creator onboarding types', () => {
    expect(isEligibleForUploadNudge({ ...base, onboarding_user_type: 'music_creator' })).toBe(true);
    expect(isEligibleForUploadNudge({ ...base, onboarding_user_type: 'podcast_creator' })).toBe(true);
  });

  it('accepts a null/undefined onboarding_user_type (legacy users)', () => {
    expect(isEligibleForUploadNudge({ is_creator: true, onboarding_user_type: null })).toBe(true);
    expect(isEligibleForUploadNudge({ is_creator: true })).toBe(true);
  });

  it('excludes event_organiser/industry_professional/music_lover without a qualifying creator_type', () => {
    expect(isEligibleForUploadNudge({ is_creator: true, onboarding_user_type: 'event_organiser' })).toBe(false);
    expect(isEligibleForUploadNudge({ is_creator: true, onboarding_user_type: 'industry_professional' })).toBe(false);
    expect(isEligibleForUploadNudge({ is_creator: true, onboarding_user_type: 'music_lover' })).toBe(false);
  });

  it('includes an excluded onboarding type when creator_types qualifies them', () => {
    expect(
      isEligibleForUploadNudge({
        is_creator: true,
        onboarding_user_type: 'event_organiser',
        creator_types: ['dj'],
      })
    ).toBe(true);
    expect(
      isEligibleForUploadNudge({
        is_creator: true,
        onboarding_user_type: 'industry_professional',
        creator_types: ['musician'],
      })
    ).toBe(true);
  });

  it('does not treat a non-qualifying creator_type as qualifying', () => {
    expect(
      isEligibleForUploadNudge({
        is_creator: true,
        onboarding_user_type: 'event_organiser',
        creator_types: ['venue_owner', 'service_provider'],
      })
    ).toBe(false);
  });

  it('excludes internal team members regardless of everything else', () => {
    expect(isEligibleForUploadNudge({ ...base, is_internal_team: true })).toBe(false);
  });

  it('returns false for a missing profile', () => {
    expect(isEligibleForUploadNudge(null)).toBe(false);
    expect(isEligibleForUploadNudge(undefined)).toBe(false);
  });
});

describe('uploadNudgeContentWord', () => {
  it('uses "episode" for podcast_creator onboarding type', () => {
    expect(uploadNudgeContentWord({ onboarding_user_type: 'podcast_creator' })).toBe('episode');
  });

  it('uses "episode" when creator_types includes podcaster, even for a different onboarding type', () => {
    expect(
      uploadNudgeContentWord({ onboarding_user_type: 'music_creator', creator_types: ['podcaster'] })
    ).toBe('episode');
  });

  it('defaults to "track" for everyone else', () => {
    expect(uploadNudgeContentWord({ onboarding_user_type: 'music_creator' })).toBe('track');
    expect(uploadNudgeContentWord({ onboarding_user_type: null })).toBe('track');
    expect(uploadNudgeContentWord(undefined)).toBe('track');
  });
});
