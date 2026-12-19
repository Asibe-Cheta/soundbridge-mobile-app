const NETWORK = /network request failed|failed to fetch|timed? ?out|timeout|abort|connection/i;
const TECHNICAL = /typeerror|referenceerror|syntaxerror|json|undefined|null value|violates|row-level|permission denied|jwt|pgrst|duplicate key|column|relation|function|status code|unexpected token|internal server/i;

export const isNetworkError = (err: any) =>
  NETWORK.test(String(err?.message ?? err ?? ''));

export function friendlyError(err: any, fallback: string): string {
  if (isNetworkError(err))
    return 'Your connection seems weak. Please check your internet and try again.';
  const msg = String(err?.message ?? '').trim();
  if (!msg || msg.length > 160 || TECHNICAL.test(msg)) return fallback;
  return msg; // keeps useful messages, e.g. minimum withdrawal amount
}
