-- Adds profiles.onboarding_step: the furthest onboarding step (React state
-- `currentStep` in OnboardingScreen.tsx, e.g. 'musicCreator_genres') a user
-- has reached, written fire-and-forget on every forward step transition
-- (src/screens/OnboardingScreen.tsx's animateStepTransition). Lets product
-- metrics see onboarding funnel drop-off per step, which was previously
-- invisible server-side.
--
-- NOTE for Stage B (the planned profiles column allow-list): onboarding_step
-- must be included in that allow-list once it exists, since it's a column
-- the client writes directly from an authenticated session.

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS onboarding_step text;
