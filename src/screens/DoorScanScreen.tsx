import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StatusBar,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import BackButton from '../components/BackButton';
import { useTheme } from '../contexts/ThemeContext';
import { SystemTypography as Typography } from '../constants/Typography';
import EventTicketService, { ValidateTicketResult } from '../services/EventTicketService';

type ScanOutcome = 'granted' | 'already_used' | 'denied' | 'forbidden' | 'error';

interface ScanResultState {
  outcome: ScanOutcome;
  message: string;
  buyerName?: string;
}

const OUTCOME_META: Record<ScanOutcome, { icon: keyof typeof Ionicons.glyphMap; colorKey: 'success' | 'warning' | 'error' | 'textSecondary'; title: string }> = {
  granted: { icon: 'checkmark-circle', colorKey: 'success', title: 'Entry Granted' },
  already_used: { icon: 'alert-circle', colorKey: 'warning', title: 'Already Used' },
  denied: { icon: 'close-circle', colorKey: 'error', title: 'Invalid Ticket' },
  forbidden: { icon: 'lock-closed', colorKey: 'textSecondary', title: "Not Your Event" },
  error: { icon: 'cloud-offline', colorKey: 'textSecondary', title: "Couldn't Check" },
};

function toOutcome(result: ValidateTicketResult): ScanOutcome {
  if (result.forbidden) return 'forbidden';
  if (result.serverError) return 'error';
  if (result.valid) return 'granted';
  if (result.already_used) return 'already_used';
  return 'denied';
}

function extractTicketCode(scannedData: string): string {
  try {
    const parsed = JSON.parse(scannedData);
    if (parsed && typeof parsed.ticketCode === 'string') return parsed.ticketCode;
  } catch {
    // Not JSON — treat the raw scanned string as the code itself.
  }
  return scannedData;
}

export default function DoorScanScreen({ route, navigation }: any) {
  const { eventTitle } = route.params || {};
  const { theme } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();

  const [result, setResult] = useState<ScanResultState | null>(null);
  const [checking, setChecking] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManualEntry, setShowManualEntry] = useState(false);
  const scanLockRef = useRef(false);

  const runCheck = useCallback(async (ticketCode: string) => {
    if (!ticketCode.trim() || scanLockRef.current) return;
    scanLockRef.current = true;
    setChecking(true);
    try {
      const validation = await EventTicketService.validateTicket(ticketCode.trim());
      setResult({
        outcome: toOutcome(validation),
        message: validation.message,
        buyerName: validation.ticket ? (validation.ticket as any).buyer_name : undefined,
      });
    } finally {
      setChecking(false);
    }
  }, []);

  const handleBarcodeScanned = useCallback((scanningResult: { data: string }) => {
    if (scanLockRef.current || result) return;
    runCheck(extractTicketCode(scanningResult.data));
  }, [runCheck, result]);

  const resetScan = () => {
    setResult(null);
    scanLockRef.current = false;
  };

  const handleManualSubmit = () => {
    scanLockRef.current = false;
    runCheck(manualCode);
    setManualCode('');
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

        <View style={styles.header}>
          <BackButton style={styles.headerButton} onPress={() => navigation.goBack()} />
          <Text style={[Typography.headerMedium, styles.headerTitle]} numberOfLines={1}>
            {eventTitle ? `Scan — ${eventTitle}` : 'Scan Tickets'}
          </Text>
          <View style={styles.headerButton} />
        </View>

        <View style={styles.cameraArea}>
          {!permission ? (
            <View style={styles.centerFill} />
          ) : !permission.granted ? (
            <View style={styles.centerFill}>
              <Ionicons name="camera-outline" size={40} color="#fff" />
              <Text style={[Typography.body, styles.permissionText]}>
                SoundBridge needs camera access to scan ticket QR codes.
              </Text>
              {permission.canAskAgain ? (
                <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.colors.primary }]} onPress={requestPermission}>
                  <Text style={[Typography.button, { color: '#fff' }]}>Allow Camera Access</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.colors.primary }]} onPress={() => Linking.openSettings()}>
                  <Text style={[Typography.button, { color: '#fff' }]}>Open Settings</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={result || checking ? undefined : handleBarcodeScanned}
            />
          )}

          {checking && (
            <View style={styles.scanOverlay}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={[Typography.body, styles.permissionText]}>Checking ticket…</Text>
            </View>
          )}

          {result && !checking && (
            <View style={styles.scanOverlay}>
              <View style={[styles.resultCard, { borderColor: theme.colors[OUTCOME_META[result.outcome].colorKey] }]}>
                <Ionicons
                  name={OUTCOME_META[result.outcome].icon}
                  size={56}
                  color={theme.colors[OUTCOME_META[result.outcome].colorKey]}
                />
                <Text style={[Typography.headerMedium, { color: '#fff', marginTop: 12, textAlign: 'center' }]}>
                  {OUTCOME_META[result.outcome].title}
                </Text>
                {result.buyerName && (
                  <Text style={[Typography.body, { color: '#fff', marginTop: 4 }]}>{result.buyerName}</Text>
                )}
                <Text style={[Typography.label, styles.resultMessage]}>{result.message}</Text>
                <TouchableOpacity style={[styles.primaryButton, { backgroundColor: theme.colors.primary, marginTop: 20 }]} onPress={resetScan}>
                  <Text style={[Typography.button, { color: '#fff' }]}>Scan Next</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {showManualEntry ? (
            <View style={styles.manualEntryBar}>
              <TextInput
                style={styles.manualInput}
                placeholder="Enter ticket code"
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={manualCode}
                onChangeText={setManualCode}
                autoCapitalize="characters"
                autoCorrect={false}
                onSubmitEditing={handleManualSubmit}
                returnKeyType="done"
              />
              <TouchableOpacity
                style={[styles.manualSubmitButton, { backgroundColor: theme.colors.primary }]}
                onPress={handleManualSubmit}
                disabled={!manualCode.trim()}
              >
                <Text style={[Typography.button, { color: '#fff' }]}>Check</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.manualEntryToggle} onPress={() => setShowManualEntry(true)}>
              <Ionicons name="keypad-outline" size={18} color="#fff" />
              <Text style={[Typography.label, { color: '#fff', marginLeft: 8 }]}>Enter code manually</Text>
            </TouchableOpacity>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerButton: { padding: 8, width: 40 },
  headerTitle: { flex: 1, textAlign: 'center', color: '#fff' },
  cameraArea: { flex: 1, backgroundColor: '#111' },
  centerFill: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  permissionText: { color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: 12, marginBottom: 20 },
  primaryButton: {
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  resultCard: {
    width: '100%',
    borderWidth: 2,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    backgroundColor: 'rgba(20,20,24,0.9)',
  },
  resultMessage: {
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: 10,
  },
  manualEntryToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  manualEntryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  manualInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
  },
  manualSubmitButton: {
    borderRadius: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
});
