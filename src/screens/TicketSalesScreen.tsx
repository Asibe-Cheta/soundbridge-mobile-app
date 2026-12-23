import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import BackButton from '../components/BackButton';
import { useTheme } from '../contexts/ThemeContext';
import { SystemTypography as Typography } from '../constants/Typography';
import EventTicketService, {
  OrganizerTicketSalesResponse,
  OrganizerTicketSaleTicket,
} from '../services/EventTicketService';
import { friendlyError } from '../utils/friendlyError';

const CURRENCY_SYMBOLS: Record<string, string> = { GBP: '£', NGN: '₦', GHS: 'GH₵', USD: '$', EUR: '€' };
const formatAmount = (currency: string, amount: number) =>
  `${CURRENCY_SYMBOLS[currency] ?? `${currency} `}${amount.toLocaleString()}`;

const STATUS_META: Record<string, { label: string; colorKey: 'success' | 'warning' | 'error' | 'textSecondary' }> = {
  active: { label: 'Active', colorKey: 'success' },
  used: { label: 'Used', colorKey: 'textSecondary' },
  refunded: { label: 'Refunded', colorKey: 'warning' },
  cancelled: { label: 'Cancelled', colorKey: 'error' },
};

export default function TicketSalesScreen({ route, navigation }: any) {
  const { eventId, eventTitle } = route.params;
  const { theme } = useTheme();

  const [data, setData] = useState<OrganizerTicketSalesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setErrorMessage(null);
    setForbidden(false);
    try {
      const result = await EventTicketService.getOrganizerTicketSales(eventId);
      setData(result);
    } catch (error: any) {
      console.error('❌ Error loading ticket sales:', error);
      if (error?.status === 403) {
        setForbidden(true);
      } else {
        setErrorMessage(friendlyError(error, 'Could not load ticket sales. Please try again.'));
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[theme.colors.backgroundGradient.start, theme.colors.backgroundGradient.middle, theme.colors.backgroundGradient.end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        locations={[0, 0.5, 1]}
        style={styles.mainGradient}
      />
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

        <View style={[styles.header, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
          <BackButton style={styles.headerButton} onPress={() => navigation.goBack()} />
          <Text style={[Typography.headerMedium, styles.headerTitle, { color: theme.colors.text }]} numberOfLines={1}>
            Ticket Sales
          </Text>
          <View style={styles.headerButton} />
        </View>

        {loading ? (
          <View style={styles.centerFill}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : forbidden ? (
          <View style={styles.centerFill}>
            <Ionicons name="lock-closed-outline" size={32} color={theme.colors.textSecondary} />
            <Text style={[Typography.body, { color: theme.colors.textSecondary, marginTop: 12, textAlign: 'center', paddingHorizontal: 32 }]}>
              Only this event's organiser can view ticket sales.
            </Text>
          </View>
        ) : errorMessage ? (
          <View style={styles.centerFill}>
            <Ionicons name="alert-circle-outline" size={32} color={theme.colors.error} />
            <Text style={[Typography.body, { color: theme.colors.textSecondary, marginTop: 12, textAlign: 'center', paddingHorizontal: 32 }]}>
              {errorMessage}
            </Text>
          </View>
        ) : (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.contentContainer}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={theme.colors.primary} />}
            showsVerticalScrollIndicator={false}
          >
            <Text style={[Typography.headerMedium, { color: theme.colors.text, marginBottom: 4 }]} numberOfLines={2}>
              {data?.event.title || eventTitle}
            </Text>

            {/* Summary stats */}
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={[Typography.headerMedium, { color: theme.colors.text }]}>
                  {data?.statistics.total_tickets_sold ?? 0}
                </Text>
                <Text style={[Typography.label, { color: theme.colors.textSecondary }]}>Sold</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={[Typography.headerMedium, { color: theme.colors.text }]}>
                  {data?.statistics.active_tickets ?? 0}
                </Text>
                <Text style={[Typography.label, { color: theme.colors.textSecondary }]}>Active</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={[Typography.headerMedium, { color: theme.colors.text }]}>
                  {data?.statistics.remaining_capacity ?? 0}
                </Text>
                <Text style={[Typography.label, { color: theme.colors.textSecondary }]}>Remaining</Text>
              </View>
            </View>

            {/* Revenue per currency */}
            {data && data.statistics.revenue.length > 0 && (
              <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={[Typography.label, styles.cardTitle, { color: theme.colors.textSecondary }]}>
                  YOUR SHARE (AFTER PLATFORM FEE)
                </Text>
                {data.statistics.revenue.map((entry) => (
                  <View key={entry.currency} style={styles.revenueRow}>
                    <Text style={[Typography.body, { color: theme.colors.text }]}>{entry.currency}</Text>
                    <Text style={[Typography.body, { color: theme.colors.text, fontWeight: '700' }]}>
                      {formatAmount(entry.currency, entry.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Refunded per currency */}
            {data && data.statistics.refunded.some((r) => r.amount > 0) && (
              <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                <Text style={[Typography.label, styles.cardTitle, { color: theme.colors.textSecondary }]}>
                  REFUNDED (WHAT BUYERS PAID)
                </Text>
                {data.statistics.refunded.filter((r) => r.amount > 0).map((entry) => (
                  <View key={entry.currency} style={styles.revenueRow}>
                    <Text style={[Typography.body, { color: theme.colors.text }]}>{entry.currency}</Text>
                    <Text style={[Typography.body, { color: theme.colors.warning, fontWeight: '700' }]}>
                      {formatAmount(entry.currency, entry.amount)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {/* Ticket list */}
            <Text style={[Typography.label, styles.cardTitle, { color: theme.colors.textSecondary, marginTop: 8 }]}>
              {(data?.tickets.length ?? 0) === 1 ? '1 TICKET' : `${data?.tickets.length ?? 0} TICKETS`}
            </Text>
            {data?.tickets.length ? (
              data.tickets.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} />)
            ) : (
              <View style={[styles.card, { backgroundColor: theme.colors.card, borderColor: theme.colors.border, alignItems: 'center' }]}>
                <Ionicons name="ticket-outline" size={28} color={theme.colors.textSecondary} />
                <Text style={[Typography.body, { color: theme.colors.textSecondary, marginTop: 8 }]}>
                  No tickets sold yet
                </Text>
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

function TicketRow({ ticket }: { ticket: OrganizerTicketSaleTicket }) {
  const { theme } = useTheme();
  const meta = STATUS_META[ticket.status] ?? { label: ticket.status, colorKey: 'textSecondary' as const };
  const badgeColor = theme.colors[meta.colorKey];

  return (
    <View style={[styles.ticketRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[Typography.body, { color: theme.colors.text, fontWeight: '600' }]} numberOfLines={1}>
          {ticket.buyer_name}
        </Text>
        <Text style={[Typography.label, { color: theme.colors.textSecondary, marginTop: 2 }]}>
          {ticket.ticket_code} · Qty {ticket.quantity} · {new Date(ticket.purchase_date).toLocaleDateString()}
        </Text>
        <Text style={[Typography.label, { color: theme.colors.textSecondary, marginTop: 2 }]}>
          Paid {formatAmount(ticket.currency, ticket.amount_paid)} · Your share {formatAmount(ticket.currency, ticket.organizer_amount)}
        </Text>
      </View>
      <View style={[styles.statusBadge, { backgroundColor: badgeColor + '22', borderColor: badgeColor }]}>
        <Text style={[Typography.label, { color: badgeColor, fontWeight: '700' }]}>{meta.label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  mainGradient: { position: 'absolute', width: '100%', height: '100%', top: 0, left: 0 },
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerButton: { padding: 8, width: 40 },
  headerTitle: { flex: 1, textAlign: 'center' },
  centerFill: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  scrollView: { flex: 1 },
  contentContainer: { padding: 16, paddingBottom: 48 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 16, marginBottom: 16 },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  revenueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  ticketRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 10,
  },
});
