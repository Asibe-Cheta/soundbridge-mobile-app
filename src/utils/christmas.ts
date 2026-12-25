/**
 * Christmas touch (CHRISTMAS.md) — single source of truth for the date
 * window, the greeting card copy, and which routes snow must never render
 * on. Snow and the greeting card are JS-only so they can ship over EAS
 * Update; don't add anything here that needs a native module.
 */

// Inclusive on both ends, local-device date.
export const CHRISTMAS_START = '2026-12-24';
export const CHRISTMAS_END = '2027-01-02';

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isChristmasWindowActive(now: Date = new Date()): boolean {
  const todayKey = toDateKey(now);
  return todayKey >= CHRISTMAS_START && todayKey <= CHRISTMAS_END;
}

export const CHRISTMAS_GREETING = {
  title: 'The bells are ringing',
  body: "The choirs are singing. Merry Christmas! In 2027 we're on the road to 100,000 users, and you're on it. Justice",
};

// Routes where snow (and anything else festive) must stay off: sign-in,
// settings, and anywhere money moves — tipping and ticket purchase happen as
// in-screen modals rather than their own route, so those are covered
// separately by RN's Modal always rendering above this screen-level overlay.
const SNOW_EXCLUDED_ROUTES = new Set([
  'Auth',
  'SoundAcademySignup',
  'AbbeyRoadSignup',
  'NotificationSettings',
  'TwoFactorSettings',
  'ThemeSettings',
  'PrivacySecurity',
  'PaymentMethods',
  'RequestPayout',
  'Upgrade',
  'Billing',
  'Wallet',
  'PayoutInfo',
  'DemoWallet',
  'CreatorUpgrade',
  'PurchasedContent',
  'TicketWallet',
]);

export function isSnowAllowedOnRoute(routeName: string | undefined | null): boolean {
  if (!routeName) return true;
  return !SNOW_EXCLUDED_ROUTES.has(routeName);
}
