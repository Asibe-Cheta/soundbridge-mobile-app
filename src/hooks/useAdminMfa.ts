import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { AdminMfaRequiredError, verifyAdminMfaCode } from '../services/AdminApiService';
import { friendlyError } from '../utils/friendlyError';

/**
 * Wraps an admin API call so that if the server comes back asking for the
 * authenticator code, the caller sees a code-entry modal, then the original
 * call is retried once the code checks out. One hook instance per screen —
 * render its modal (<AdminMfaCodeModal />) wired to the returned props.
 */
export function useAdminMfa() {
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const resolverRef = useRef<((code: string | null) => void) | null>(null);

  const requestCode = useCallback((): Promise<string | null> => {
    setError(null);
    setVisible(true);
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const submitCode = useCallback((code: string) => {
    resolverRef.current?.(code);
    resolverRef.current = null;
  }, []);

  const cancelMfa = useCallback(() => {
    resolverRef.current?.(null);
    resolverRef.current = null;
    setVisible(false);
  }, []);

  const runWithMfa = useCallback(async <T,>(action: () => Promise<T>): Promise<T> => {
    try {
      return await action();
    } catch (err) {
      if (!(err instanceof AdminMfaRequiredError)) throw err;

      if (err.reason === 'mfa_enrolment_required') {
        Alert.alert('Authenticator Required', 'Set up an authenticator first at soundbridge.live/admin/security.');
        throw err;
      }

      // Let the admin retry a wrong code without re-throwing all the way up —
      // only a successful verify (or cancel) ends this loop.
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const code = await requestCode();
        if (!code) {
          setVisible(false);
          throw err;
        }
        setSubmitting(true);
        try {
          await verifyAdminMfaCode(code, err.action);
          setSubmitting(false);
          setVisible(false);
          return await action();
        } catch (verifyErr: any) {
          setSubmitting(false);
          setError(friendlyError(verifyErr, 'Incorrect code. Please try again.'));
        }
      }
    }
  }, [requestCode]);

  return {
    mfaVisible: visible,
    mfaError: error,
    mfaSubmitting: submitting,
    runWithMfa,
    submitMfaCode: submitCode,
    cancelMfa,
  };
}
