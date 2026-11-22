// Pure helpers for summarizing tip_room_tips rows into USD-first stats.
// Kept separate from LiveSessionsScreen so the null/no-FX-rate-yet logic is
// unit-testable without rendering the screen.

export interface TipRow {
  amount: number;
  currency: string;
  amount_usd_cents: number | null;
  tipped_at: string;
}

export interface PeriodTipStats {
  usdAmount: number; // sum of amount_usd_cents (converted rows only), in dollars
  originalAmount: number; // sum of `amount` across ALL rows in the period, in `currency`
  currency: string | null; // shared currency across the period's rows, or null if mixed/empty
  count: number;
  approxCount: number; // rows with no amount_usd_cents yet (not converted, excluded from usdAmount)
}

const EMPTY_PERIOD: PeriodTipStats = {
  usdAmount: 0,
  originalAmount: 0,
  currency: null,
  count: 0,
  approxCount: 0,
};

export function emptyPeriodTipStats(): PeriodTipStats {
  return { ...EMPTY_PERIOD };
}

export function summarizeTipRows(rows: TipRow[]): PeriodTipStats {
  let usdAmount = 0;
  let originalAmount = 0;
  let approxCount = 0;
  let currency: string | null = null;
  let mixedCurrency = false;

  for (const row of rows) {
    originalAmount += Number(row.amount) || 0;

    if (!mixedCurrency) {
      if (currency === null) currency = row.currency;
      else if (currency !== row.currency) mixedCurrency = true;
    }

    // Rows written before the USD columns existed (or before the web backend
    // captures an FX rate for a given charge) have amount_usd_cents = null.
    // They must not be silently treated as $0 — leave them out of usdAmount
    // entirely rather than mixing an unconverted figure into a USD total.
    if (row.amount_usd_cents == null) {
      approxCount += 1;
    } else {
      usdAmount += row.amount_usd_cents / 100;
    }
  }

  return {
    usdAmount,
    originalAmount,
    currency: mixedCurrency ? null : currency,
    count: rows.length,
    approxCount,
  };
}

const CURRENCY_SYMBOLS: Record<string, string> = { gbp: '£', usd: '$', eur: '€' };

export function currencySymbol(code: string | null): string {
  if (!code) return '';
  return CURRENCY_SYMBOLS[code.toLowerCase()] ?? `${code.toUpperCase()} `;
}

export interface FormattedTipStat {
  primary: string; // USD total, e.g. "$6.30"
  secondary: string | null; // original-currency total, e.g. "£5.00" — null when currencies are mixed
  approx: boolean; // true if some rows in the period have no USD conversion yet
}

export function formatTipStat(stats: PeriodTipStats): FormattedTipStat {
  return {
    primary: `$${stats.usdAmount.toFixed(2)}`,
    secondary: stats.currency
      ? `${currencySymbol(stats.currency)}${stats.originalAmount.toFixed(2)}`
      : null,
    approx: stats.approxCount > 0,
  };
}
