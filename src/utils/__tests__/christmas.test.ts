import { isChristmasWindowActive, isSnowAllowedOnRoute } from '../christmas';

describe('isChristmasWindowActive', () => {
  it('is false the day before the window opens', () => {
    expect(isChristmasWindowActive(new Date(2026, 11, 23))).toBe(false);
  });

  it('is true on the first day of the window', () => {
    expect(isChristmasWindowActive(new Date(2026, 11, 24))).toBe(true);
  });

  it('is true across the new year, inside the window', () => {
    expect(isChristmasWindowActive(new Date(2026, 11, 31))).toBe(true);
    expect(isChristmasWindowActive(new Date(2027, 0, 1))).toBe(true);
  });

  it('is true on the last day of the window', () => {
    expect(isChristmasWindowActive(new Date(2027, 0, 2))).toBe(true);
  });

  it('is false the day after the window closes', () => {
    expect(isChristmasWindowActive(new Date(2027, 0, 3))).toBe(false);
  });

  it('is false well outside the window', () => {
    expect(isChristmasWindowActive(new Date(2026, 6, 15))).toBe(false);
  });
});

describe('isSnowAllowedOnRoute', () => {
  it('allows the main tabs', () => {
    expect(isSnowAllowedOnRoute('Feed')).toBe(true);
    expect(isSnowAllowedOnRoute('Discover')).toBe(true);
    expect(isSnowAllowedOnRoute('Network')).toBe(true);
    expect(isSnowAllowedOnRoute('Profile')).toBe(true);
  });

  it('allows an unknown/undefined route rather than hiding snow by accident', () => {
    expect(isSnowAllowedOnRoute(undefined)).toBe(true);
    expect(isSnowAllowedOnRoute('SomeScreenNotInTheList')).toBe(true);
  });

  it('blocks sign-in screens', () => {
    expect(isSnowAllowedOnRoute('Auth')).toBe(false);
    expect(isSnowAllowedOnRoute('SoundAcademySignup')).toBe(false);
    expect(isSnowAllowedOnRoute('AbbeyRoadSignup')).toBe(false);
  });

  it('blocks settings screens', () => {
    expect(isSnowAllowedOnRoute('NotificationSettings')).toBe(false);
    expect(isSnowAllowedOnRoute('TwoFactorSettings')).toBe(false);
    expect(isSnowAllowedOnRoute('ThemeSettings')).toBe(false);
    expect(isSnowAllowedOnRoute('PrivacySecurity')).toBe(false);
  });

  it('blocks payment, payout, and subscription screens', () => {
    expect(isSnowAllowedOnRoute('PaymentMethods')).toBe(false);
    expect(isSnowAllowedOnRoute('RequestPayout')).toBe(false);
    expect(isSnowAllowedOnRoute('Upgrade')).toBe(false);
    expect(isSnowAllowedOnRoute('Billing')).toBe(false);
    expect(isSnowAllowedOnRoute('Wallet')).toBe(false);
    expect(isSnowAllowedOnRoute('PayoutInfo')).toBe(false);
    expect(isSnowAllowedOnRoute('DemoWallet')).toBe(false);
    expect(isSnowAllowedOnRoute('CreatorUpgrade')).toBe(false);
    expect(isSnowAllowedOnRoute('PurchasedContent')).toBe(false);
    expect(isSnowAllowedOnRoute('TicketWallet')).toBe(false);
  });
});
