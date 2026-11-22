import { summarizeTipRows, formatTipStat, emptyPeriodTipStats, TipRow } from '../tipStats';

const row = (overrides: Partial<TipRow>): TipRow => ({
  amount: 5,
  currency: 'gbp',
  amount_usd_cents: 630,
  tipped_at: '2026-11-22T00:00:00.000Z',
  ...overrides,
});

describe('summarizeTipRows', () => {
  it('sums usd cents and original amount when every row is converted', () => {
    const stats = summarizeTipRows([row({ amount: 5, amount_usd_cents: 630 }), row({ amount: 15, amount_usd_cents: 1890 })]);
    expect(stats.usdAmount).toBeCloseTo(25.2);
    expect(stats.originalAmount).toBe(20);
    expect(stats.currency).toBe('gbp');
    expect(stats.count).toBe(2);
    expect(stats.approxCount).toBe(0);
  });

  it('excludes null amount_usd_cents rows from the USD total instead of treating them as $0', () => {
    const stats = summarizeTipRows([
      row({ amount: 5, amount_usd_cents: 630 }),
      row({ amount: 15, amount_usd_cents: null }),
    ]);
    expect(stats.usdAmount).toBeCloseTo(6.3);
    expect(stats.originalAmount).toBe(20); // original total still includes the unconverted row
    expect(stats.approxCount).toBe(1);
    expect(stats.count).toBe(2);
    expect(Number.isNaN(stats.usdAmount)).toBe(false);
  });

  it('never produces NaN when every row is null', () => {
    const stats = summarizeTipRows([row({ amount: 5, amount_usd_cents: null }), row({ amount: 15, amount_usd_cents: null })]);
    expect(stats.usdAmount).toBe(0);
    expect(Number.isNaN(stats.usdAmount)).toBe(false);
    expect(stats.approxCount).toBe(2);
    expect(stats.originalAmount).toBe(20);
  });

  it('returns a null currency when rows mix currencies', () => {
    const stats = summarizeTipRows([row({ currency: 'gbp' }), row({ currency: 'usd' })]);
    expect(stats.currency).toBeNull();
  });

  it('handles an empty row set without dividing by zero or NaN', () => {
    const stats = summarizeTipRows([]);
    expect(stats).toEqual(emptyPeriodTipStats());
    expect(stats.usdAmount).toBe(0);
    expect(stats.count).toBe(0);
  });
});

describe('formatTipStat', () => {
  it('formats a fully-converted period as USD primary with the original alongside', () => {
    const stats = summarizeTipRows([row({ amount: 5, currency: 'gbp', amount_usd_cents: 630 })]);
    const formatted = formatTipStat(stats);
    expect(formatted.primary).toBe('$6.30');
    expect(formatted.secondary).toBe('£5.00');
    expect(formatted.approx).toBe(false);
  });

  it('flags approx and still renders a clean $0.00 when nothing is converted yet', () => {
    const stats = summarizeTipRows([row({ amount: 5, currency: 'gbp', amount_usd_cents: null })]);
    const formatted = formatTipStat(stats);
    expect(formatted.primary).toBe('$0.00');
    expect(formatted.secondary).toBe('£5.00');
    expect(formatted.approx).toBe(true);
  });

  it('renders $0.00 with no secondary for an empty period', () => {
    const formatted = formatTipStat(emptyPeriodTipStats());
    expect(formatted.primary).toBe('$0.00');
    expect(formatted.secondary).toBeNull();
    expect(formatted.approx).toBe(false);
  });

  it('omits the secondary figure when currencies are mixed', () => {
    const stats = summarizeTipRows([
      row({ amount: 5, currency: 'gbp', amount_usd_cents: 630 }),
      row({ amount: 5, currency: 'usd', amount_usd_cents: 500 }),
    ]);
    const formatted = formatTipStat(stats);
    expect(formatted.secondary).toBeNull();
  });
});
