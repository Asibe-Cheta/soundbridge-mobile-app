import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Modal, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

interface Props {
  visible: boolean;
  submitting: boolean;
  error: string | null;
  onSubmit: (code: string) => void;
  onCancel: () => void;
}

const DIGIT_COUNT = 6;

export default function AdminMfaCodeModal({ visible, submitting, error, onSubmit, onCancel }: Props) {
  const { theme } = useTheme();
  const [digits, setDigits] = useState<string[]>(Array(DIGIT_COUNT).fill(''));
  const inputsRef = useRef<Array<TextInput | null>>([]);

  useEffect(() => {
    if (visible) {
      setDigits(Array(DIGIT_COUNT).fill(''));
      const t = setTimeout(() => inputsRef.current[0]?.focus(), 150);
      return () => clearTimeout(t);
    }
  }, [visible]);

  const handleChange = (text: string, index: number) => {
    const char = text.replace(/[^0-9]/g, '').slice(-1);
    const next = [...digits];
    next[index] = char;
    setDigits(next);

    if (char && index < DIGIT_COUNT - 1) {
      inputsRef.current[index + 1]?.focus();
    }
    if (char && index === DIGIT_COUNT - 1) {
      const code = next.join('');
      if (code.length === DIGIT_COUNT) {
        onSubmit(code);
      }
    }
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Enter Authenticator Code</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Enter the 6-digit code from your authenticator app to continue.
          </Text>

          <View style={styles.digitsRow}>
            {digits.map((digit, index) => (
              <TextInput
                key={index}
                ref={(ref) => { inputsRef.current[index] = ref; }}
                style={[
                  styles.digitBox,
                  {
                    borderColor: error ? theme.colors.error : theme.colors.border,
                    color: theme.colors.text,
                    backgroundColor: theme.colors.background,
                  },
                ]}
                value={digit}
                onChangeText={(text) => handleChange(text, index)}
                onKeyPress={(e) => handleKeyPress(e, index)}
                keyboardType="number-pad"
                maxLength={1}
                editable={!submitting}
                textContentType="oneTimeCode"
                autoComplete={Platform.OS === 'android' ? 'sms-otp' : undefined}
              />
            ))}
          </View>

          {submitting && <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />}
          {!!error && !submitting && (
            <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>
          )}

          <TouchableOpacity style={styles.cancelButton} onPress={onCancel} disabled={submitting}>
            <Text style={[styles.cancelButtonText, { color: theme.colors.textSecondary }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  digitsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  digitBox: {
    width: 44,
    height: 52,
    borderRadius: 10,
    borderWidth: 1.5,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
  },
  spinner: {
    marginTop: 16,
  },
  error: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  cancelButton: {
    marginTop: 20,
    padding: 8,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
