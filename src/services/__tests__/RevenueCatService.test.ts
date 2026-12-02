jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'standalone' },
}));

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  default: {
    setLogLevel: jest.fn(),
    configure: jest.fn(),
    getOfferings: jest.fn(),
  },
  LOG_LEVEL: { DEBUG: 'DEBUG', INFO: 'INFO' },
}));

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
  },
}));

jest.mock('../../config/environment', () => ({
  config: {
    apiUrl: 'https://example.test/api',
    revenueCatApiKey: 'test_ios_key',
    revenueCatAndroidApiKey: 'test_android_key',
  },
}));

import Purchases from 'react-native-purchases';
import RevenueCatService from '../RevenueCatService';

const mockConfigure = Purchases.configure as jest.Mock;
const mockGetOfferings = Purchases.getOfferings as jest.Mock;

// Mirrors RevenueCatService.MIN_RETRY_GAP_MS (a static on the class, not
// reachable off the default-exported singleton instance).
const MIN_RETRY_GAP_MS = 30_000;

describe('RevenueCatService.initialize retry behaviour', () => {
  let now: number;

  beforeEach(() => {
    now = 1_700_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    mockConfigure.mockReset();
    mockGetOfferings.mockReset();
    RevenueCatService.resetInitializationState();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not get stuck permanently false after a failed init — isReady() stays false, but the flag is recoverable', async () => {
    mockConfigure.mockRejectedValueOnce(new Error('network error'));

    const result = await RevenueCatService.initialize('test_ios_key');

    expect(result).toBe(false);
    expect(RevenueCatService.isReady()).toBe(false);
    expect(RevenueCatService.hasAttemptedInitialization()).toBe(true);
    expect(mockConfigure).toHaveBeenCalledTimes(1);
  });

  it('refuses to retry immediately after a failure (no tight loop)', async () => {
    mockConfigure.mockRejectedValueOnce(new Error('network error'));
    await RevenueCatService.initialize('test_ios_key');

    // Same instant — still well inside the retry gap.
    const retryResult = await RevenueCatService.initialize('test_ios_key');

    expect(retryResult).toBe(false);
    expect(RevenueCatService.isReady()).toBe(false);
    // configure() must not have been called a second time.
    expect(mockConfigure).toHaveBeenCalledTimes(1);
  });

  it('still refuses to retry just under the minimum gap', async () => {
    mockConfigure.mockRejectedValueOnce(new Error('network error'));
    await RevenueCatService.initialize('test_ios_key');

    now += MIN_RETRY_GAP_MS - 1;
    const retryResult = await RevenueCatService.initialize('test_ios_key');

    expect(retryResult).toBe(false);
    expect(mockConfigure).toHaveBeenCalledTimes(1);
  });

  it('allows a retry once the minimum gap has passed, and succeeds if the second attempt works', async () => {
    mockConfigure.mockRejectedValueOnce(new Error('network error'));
    await RevenueCatService.initialize('test_ios_key');
    expect(RevenueCatService.isReady()).toBe(false);

    now += MIN_RETRY_GAP_MS;
    mockConfigure.mockResolvedValueOnce(undefined);
    mockGetOfferings.mockResolvedValueOnce({ current: null });

    const retryResult = await RevenueCatService.initialize('test_ios_key');

    expect(retryResult).toBe(true);
    expect(RevenueCatService.isReady()).toBe(true);
    expect(mockConfigure).toHaveBeenCalledTimes(2);
  });

  it('returns true immediately without reconfiguring once already initialized', async () => {
    mockConfigure.mockResolvedValueOnce(undefined);
    mockGetOfferings.mockResolvedValueOnce({ current: null });
    await RevenueCatService.initialize('test_ios_key');
    expect(RevenueCatService.isReady()).toBe(true);

    const secondCall = await RevenueCatService.initialize('test_ios_key');

    expect(secondCall).toBe(true);
    expect(mockConfigure).toHaveBeenCalledTimes(1);
  });
});

describe('RevenueCatService — configure vs getOfferings failure split', () => {
  let now: number;

  beforeEach(() => {
    now = 1_700_000_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    mockConfigure.mockReset();
    mockGetOfferings.mockReset();
    RevenueCatService.resetInitializationState();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('stays ready for non-purchase uses when configure succeeds but getOfferings fails', async () => {
    mockConfigure.mockResolvedValueOnce(undefined);
    mockGetOfferings.mockRejectedValueOnce(new Error('offerings network error'));

    const result = await RevenueCatService.initialize('test_ios_key');

    expect(result).toBe(true);
    expect(RevenueCatService.isReady()).toBe(true);
    expect(RevenueCatService.arePlansAvailable()).toBe(false);
    expect(RevenueCatService.getLastInitError()).toMatchObject({
      step: 'getOfferings',
      message: 'offerings network error',
    });
  });

  it('is not ready at all when configure itself fails', async () => {
    mockConfigure.mockRejectedValueOnce(new Error('configure network error'));

    const result = await RevenueCatService.initialize('test_ios_key');

    expect(result).toBe(false);
    expect(RevenueCatService.isReady()).toBe(false);
    expect(RevenueCatService.arePlansAvailable()).toBe(false);
    expect(mockGetOfferings).not.toHaveBeenCalled();
    expect(RevenueCatService.getLastInitError()).toMatchObject({
      step: 'configure',
      message: 'configure network error',
    });
  });

  it('arePlansAvailable() is true once offerings load successfully', async () => {
    mockConfigure.mockResolvedValueOnce(undefined);
    mockGetOfferings.mockResolvedValueOnce({ current: { identifier: 'default', availablePackages: [] } });

    await RevenueCatService.initialize('test_ios_key');

    expect(RevenueCatService.arePlansAvailable()).toBe(true);
    expect(RevenueCatService.getLastInitError()).toBeNull();
  });
});
