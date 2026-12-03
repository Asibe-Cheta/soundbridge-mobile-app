jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

jest.mock('../../config/environment', () => ({
  config: {
    apiUrl: 'https://example.test/api',
  },
}));

import { walletService } from '../WalletService';

const mockSession: any = { access_token: 'test-token', user: { id: 'u1' } };

describe('WalletService.makeRequest — error-body parsing', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('throws the server\'s plain-language message and attaches the machine code on a 400 with a JSON body', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => JSON.stringify({
        error: 'We don’t have a country on file for your account yet.',
        code: 'COUNTRY_NOT_SET',
      }),
    });

    await expect(walletService.createStripeConnectAccount(mockSession, 'GB')).rejects.toMatchObject({
      message: 'We don’t have a country on file for your account yet.',
      code: 'COUNTRY_NOT_SET',
    });
  });

  it('falls back to the generic HTTP-status message when the error body is not JSON', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => 'Not Found',
    });

    await expect(walletService.createStripeConnectAccount(mockSession, 'GB')).rejects.toMatchObject({
      message: 'Service not found. Please try again later.',
    });
  });

  it('falls back to the generic HTTP-status message when the JSON body has no error/message field', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => JSON.stringify({ ok: false }),
    });

    await expect(walletService.createStripeConnectAccount(mockSession, 'GB')).rejects.toMatchObject({
      message: 'Authentication failed. Please log in again.',
    });
  });

  it('resolves normally on a successful response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, onboardingUrl: 'https://stripe.test/onboard' }),
    });

    const result = await walletService.createStripeConnectAccount(mockSession, 'GB');
    expect(result).toMatchObject({ success: true, onboardingUrl: 'https://stripe.test/onboard' });
  });
});
