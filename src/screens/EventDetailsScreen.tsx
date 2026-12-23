import React, { useState, useEffect } from 'react';
import BackButton from '../components/BackButton';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
  StatusBar,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { apiFetch } from '../lib/apiClient';
import { useStripe } from '@stripe/stripe-react-native';
import EventTicketService, { EventTicket, EventTicketTier, OrganizerTicketSalesResponse } from '../services/EventTicketService';
import { deepLinkingService } from '../services/DeepLinkingService';
import eventBookmarkService from '../services/EventBookmarkService';
import eventAnalyticsService, { EventAnalytics, EventAnalyticsApiResponse } from '../services/EventAnalyticsService';
import { userBehaviourService } from '../services/UserBehaviourService';
import { notificationReAskService } from '../services/NotificationReAskService';
import FullScreenImageModal from '../modals/FullScreenImageModal';
import EventShareSheet from '../components/EventShareSheet';
import EventAnalyticsCard from '../components/EventAnalyticsCard';
import WhosComingVisualization from '../components/WhosComingVisualization';
import eventCheckinService, { EventCheckin, CheckinStatus } from '../services/EventCheckinService';
import { friendlyError, isNetworkError } from '../utils/friendlyError';

interface Event {
  id: string;
  title: string;
  description?: string;
  event_date: string;
  location: string;
  venue?: string;
  category: string;
  price_gbp?: number;
  price_ngn?: number;
  price_usd?: number;
  price_eur?: number;
  price_cad?: number;
  price_aud?: number;
  price_inr?: number;
  price_jpy?: number;
  price_brl?: number;
  price_mxn?: number;
  max_attendees?: number;
  current_attendees?: number;
  image_url?: string;
  cover_image_url?: string;
  creator_id?: string;
  organizer_id: string;
  created_at: string;
  organizer?: {
    id: string;
    username: string;
    display_name: string;
    avatar_url?: string;
  };
}

export default function EventDetailsScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { theme } = useTheme();
  const { user, userProfile } = useAuth();

  const { eventId, event: initialEvent } = route.params as { eventId: string; event?: Event };

  const [event, setEvent] = useState<Event | null>(initialEvent || null);
  const [loading, setLoading] = useState(!initialEvent);
  const [loadError, setLoadError] = useState<'not_found' | 'network_error' | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isAttending, setIsAttending] = useState(false);
  const [purchasingTicket, setPurchasingTicket] = useState(false);
  const [userTickets, setUserTickets] = useState<EventTicket[]>([]);
  const [ticketTiers, setTicketTiers] = useState<EventTicketTier[]>([]);
  const [purchasingTierId, setPurchasingTierId] = useState<string | null>(null);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [deleting, setDeleting] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [showShareSheet, setShowShareSheet] = useState(false);
  const [showFullScreenImage, setShowFullScreenImage] = useState(false);
  const [imageAspectRatio, setImageAspectRatio] = useState<number | null>(null);
  const { width: screenWidth } = useWindowDimensions();
  const [analytics, setAnalytics] = useState<EventAnalytics | null>(null);
  const [analyticsTicketStats, setAnalyticsTicketStats] = useState<EventAnalyticsApiResponse | null>(null);
  const [ticketSalesStats, setTicketSalesStats] = useState<OrganizerTicketSalesResponse | null>(null);
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  // "Who's Coming" arrival check-in (Item 42)
  const [checkins, setCheckins] = useState<EventCheckin[]>([]);
  const [myCheckin, setMyCheckin] = useState<EventCheckin | null>(null);
  const [checkingIn, setCheckingIn] = useState(false);

  // creator_id is the authoritative ownership field; organizer_id is legacy fallback
  const isOrganizer = user?.id === event?.creator_id || user?.id === event?.organizer_id;
  const hasSoldTickets = (ticketSalesStats?.statistics?.total_tickets_sold ?? 0) > 0;

  useEffect(() => {
    loadEventDetails();
    checkAttendanceStatus();
    loadUserTickets();
    loadTicketTiers();
    if (user?.id) checkBookmarkStatus();
    trackPageView();
  }, [eventId]);

  // Record event view in user behaviour profile once event data is available
  useEffect(() => {
    if (event?.id && user?.id) {
      const city = event.venue || event.location || null;
      userBehaviourService.recordEventView(user.id, event.id, city);
      // Local-only counter gating the notification permission re-ask card
      // (NotificationPermissionReAskBanner, shown on the Feed screen).
      notificationReAskService.recordEventView(user.id);
    }
  }, [event?.id]);

  // Load analytics once we know who the organizer is
  useEffect(() => {
    if (isOrganizer && event?.id) loadAnalytics();
  }, [isOrganizer, event?.id]);

  // "Who's Coming" — organiser sees everyone's check-ins live; attendee sees their own status
  useEffect(() => {
    if (!event?.id) return;

    if (isOrganizer) {
      eventCheckinService.getCheckins(event.id).then(setCheckins);
      const unsubscribe = eventCheckinService.subscribeToCheckins(event.id, (updated) => {
        setCheckins((prev) => {
          const idx = prev.findIndex((c) => c.id === updated.id);
          if (idx === -1) return [...prev, updated];
          const next = [...prev];
          next[idx] = updated;
          return next;
        });
      });
      return unsubscribe;
    } else if (user?.id) {
      eventCheckinService.getMyCheckin(event.id).then(setMyCheckin);
    }
  }, [isOrganizer, event?.id, user?.id]);

  const handleCheckIn = async (status: CheckinStatus) => {
    if (!event?.id || checkingIn) return;
    setCheckingIn(true);
    const ok = await eventCheckinService.checkIn(event.id, status);
    if (ok) {
      setMyCheckin((prev) => ({
        id: prev?.id || `${event.id}-${user?.id}`,
        event_id: event.id,
        user_id: user!.id,
        status,
        created_at: prev?.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
    } else {
      Alert.alert('Error', 'Failed to check in. Please try again.');
    }
    setCheckingIn(false);
  };

  const loadEventDetails = async () => {
    if (initialEvent) return; // Skip if we already have event data

    setLoadError(null);
    try {
      console.log('🔧 Loading event details for eventId:', eventId);
      console.log('🔧 eventId type:', typeof eventId);
      console.log('🔧 Full route.params:', JSON.stringify(route.params));

      // Validate eventId before querying
      if (!eventId || eventId === 'undefined' || eventId === 'null') {
        if (__DEV__) console.error('❌ Invalid eventId received:', eventId);
        setLoadError('not_found');
        setLoading(false);
        return;
      }
      
      // First, get the event data
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

      if (eventError) throw eventError;

      // Then fetch organizer profile separately to avoid schema cache issues
      let organizer = null;
      if (eventData?.organizer_id) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .eq('id', eventData.organizer_id)
          .single();

        organizer = profileData;
      }

      const fullEventData = {
        ...eventData,
        organizer,
      };

      setEvent(fullEventData);
      console.log('✅ Event details loaded:', fullEventData.title);
    } catch (error: any) {
      if (__DEV__) {
        console.error('❌ Error loading event details:', error, 'eventId:', eventId);
      }
      // Supabase's .single() returns PGRST116 when no row matches (deleted or
      // never existed) — that is not a network problem, so it gets its own
      // friendly state instead of a generic error with a dead end.
      setLoadError(error?.code === 'PGRST116' ? 'not_found' : 'network_error');
    } finally {
      setLoading(false);
    }
  };

  const checkAttendanceStatus = async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('event_attendees')
        .select('user_id')
        .eq('user_id', user.id)
        .eq('event_id', eventId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      setIsAttending(!!data);
    } catch (error) {
      console.error('❌ Error checking attendance status:', error);
    }
  };

  const loadUserTickets = async () => {
    if (!user?.id) return;

    try {
      const tickets = await EventTicketService.getUserEventTickets(eventId);
      setUserTickets(tickets);
      console.log('🎟️ User tickets loaded:', tickets.length);
    } catch (error) {
      console.error('❌ Error loading user tickets:', error);
    }
  };

  const loadTicketTiers = async () => {
    if (!eventId) return;
    const tiers = await EventTicketService.getTicketTiers(eventId);
    setTicketTiers(tiers);
  };

  const handleAttendance = async () => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to attend events');
      return;
    }

    try {
      if (isAttending) {
        // Remove attendance
        const { error } = await supabase
          .from('event_attendees')
          .delete()
          .eq('user_id', user.id)
          .eq('event_id', eventId);

        if (error) throw error;

        setIsAttending(false);
        setEvent(prev => prev ? {
          ...prev,
          current_attendees: Math.max(0, (prev.current_attendees || 0) - 1)
        } : null);

        // Best effort — never block un-attending on this.
        const { error: notifErr } = await supabase
          .from('notifications')
          .delete()
          .eq('dedupe_key', `event_attendance:${eventId}:${user.id}`);
        if (notifErr) {
          console.warn('[EventAttendance] failed to remove organizer notification:', notifErr.message);
        }
      } else {
        // Add attendance
        const { error } = await supabase
          .from('event_attendees')
          .insert({
            user_id: user.id,
            event_id: eventId,
            created_at: new Date().toISOString()
          });

        if (error) throw error;

        setIsAttending(true);
        setEvent(prev => prev ? {
          ...prev,
          current_attendees: (prev.current_attendees || 0) + 1
        } : null);

        notifyOrganizerOfAttendance();
      }
    } catch (error) {
      console.error('❌ Error updating attendance:', error);
      Alert.alert('Error', 'Failed to update attendance status');
    }
  };

  // Best effort, non-blocking — an insert failure here must never stop the
  // attend action itself or get surfaced to the attendee.
  const notifyOrganizerOfAttendance = async () => {
    if (!event || !user?.id) return;
    const organizerId = event.creator_id || event.organizer_id;
    if (!organizerId || organizerId === user.id) return;

    const attendeeName = userProfile?.display_name || userProfile?.username || 'Someone';
    try {
      const { error } = await supabase.from('notifications').upsert(
        {
          user_id: organizerId,
          type: 'event_attendance',
          title: 'New attendee',
          body: `${attendeeName} is attending ${event.title}`,
          data: { type: 'event_attendance', eventId, eventTitle: event.title, attendeeId: user.id },
          read: false,
          dedupe_key: `event_attendance:${eventId}:${user.id}`,
        },
        { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true }
      );
      if (error) {
        console.warn('[EventAttendance] failed to notify organizer:', error.message);
      }
    } catch (err) {
      console.warn('[EventAttendance] notifyOrganizerOfAttendance error:', err);
    }
  };

  const handleBuyTicket = async (tier?: EventTicketTier) => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to purchase tickets');
      return;
    }

    if (!event) return;

    // Determine currency and price
    const priceInfo = getEventPrice(event);
    let amount = priceInfo?.amount || 0;
    const currency = priceInfo?.currency || 'GBP';

    // A selected tier overrides the base event price — currency stays the event's own
    // (tiers are created in that same currency), but the effective (discount-aware) price
    // comes straight from the tier, already computed server-side.
    let remaining: number | null = null;
    if (tier) {
      const tierCurrencyInfo = currency === 'NGN' ? tier.ngn : currency === 'GHS' ? tier.ghs : tier.gbp;
      if (!tierCurrencyInfo) {
        Alert.alert('Unavailable', 'This ticket tier is not available in this currency.');
        return;
      }
      if (tierCurrencyInfo.soldOut) {
        Alert.alert('Sold Out', `"${tier.name}" is sold out.`);
        return;
      }
      amount = tierCurrencyInfo.effectivePrice;
      remaining = tierCurrencyInfo.remaining ?? null;
    } else if (event.max_attendees) {
      remaining = Math.max(0, event.max_attendees - (event.current_attendees || 0));
    }

    const quantity = ticketQuantity;

    if (remaining !== null && quantity > remaining) {
      Alert.alert('Not Enough Tickets', `Only ${remaining} ticket${remaining === 1 ? '' : 's'} left.`);
      return;
    }

    if (amount === 0) {
      Alert.alert('Free Event', 'This event is free. Just tap "Attend Event" to register.');
      return;
    }

    if (currency !== 'GBP' && currency !== 'NGN' && currency !== 'GHS') {
      Alert.alert(
        'Unsupported Currency',
        `Ticket purchase is not available for ${currency} yet. Please check back later.`
      );
      return;
    }

    try {
      setPurchasingTicket(true);
      console.log('🎟️ Starting ticket purchase:', { eventId: event.id, amount, currency, tierId: tier?.id, quantity });

      // Create payment intent
      const { clientSecret, paymentIntentId, customerId, customerEphemeralKeySecret } = await EventTicketService.createTicketPaymentIntent({
        eventId: event.id,
        quantity,
        priceGbp: event.price_gbp,
        priceNgn: event.price_ngn,
        currency: currency as 'GBP' | 'NGN' | 'GHS',
        tierId: tier?.id,
      });

      console.log('✅ Payment intent created:', paymentIntentId);

      // Initialize Stripe payment sheet
      const { error: initError } = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'SoundBridge',
        returnURL: 'soundbridge://stripe-redirect',
        ...(customerId && customerEphemeralKeySecret
          ? { customerId, customerEphemeralKeySecret }
          : {}),
        defaultBillingDetails: {
          name: user?.display_name || user?.email || undefined,
          email: user?.email || undefined,
        },
      });

      if (initError) {
        console.error('❌ Error initializing payment sheet:', initError);
        throw new Error(initError.message);
      }

      // Present payment sheet
      let presentResult: { error?: any };
      try {
        presentResult = await presentPaymentSheet();
      } catch (sheetError: any) {
        // The SDK call itself broke — we genuinely don't know whether Stripe
        // completed the charge before it did, so don't suggest paying again.
        console.error('❌ presentPaymentSheet threw:', sheetError);
        Alert.alert('Payment Status Unknown', "We couldn't confirm your payment. Please check your purchases before trying again.");
        return;
      }

      const { error: presentError } = presentResult;
      if (presentError) {
        if (presentError.code !== 'Canceled') {
          console.error('❌ Error presenting payment sheet:', presentError);
          if (isNetworkError(presentError)) {
            Alert.alert('Payment Status Unknown', "We couldn't confirm your payment. Please check your purchases before trying again.");
            return;
          }
          throw new Error(presentError.message);
        }
        console.log('⚠️ Payment canceled by user');
        return;
      }

      console.log('✅ Payment confirmed, confirming purchase...');

      // The Stripe charge has gone through from here on — any failure below must
      // never suggest paying again, since that risks a duplicate charge.
      try {
        // Confirm purchase — the server derives the real ticket amount/currency from the
        // PaymentIntent itself (including GHS display values via its metadata), ignoring
        // whatever is sent here, so these are just the USD-charge values for logging/back-compat.
        const ticket = await EventTicketService.confirmTicketPurchase(
          paymentIntentId,
          event.id,
          quantity,
          amount * quantity,
          currency
        );

        console.log('🎟️ Ticket purchased:', ticket.ticket_code);

        navigation.navigate('TicketConfirmation' as never, {
          ticket,
          eventTitle: event.title,
          eventDate: event.event_date,
          eventLocation: event.location,
          eventVenue: event.venue,
        } as never);
        loadUserTickets();
        setTicketQuantity(1);
      } catch (confirmError) {
        console.error('❌ Ticket confirm-after-charge error:', confirmError);
        Alert.alert('Payment Status Unknown', "We couldn't confirm your ticket. Please check your purchases before trying again.");
      }
    } catch (error: any) {
      console.error('❌ Error purchasing ticket:', error);
      Alert.alert('Purchase Failed', friendlyError(error, 'Failed to purchase ticket. Please try again.'));
    } finally {
      setPurchasingTicket(false);
    }
  };

  const checkBookmarkStatus = async () => {
    if (!user?.id) return;
    try {
      const bookmarked = await eventBookmarkService.isBookmarked(eventId, user.id);
      setIsBookmarked(bookmarked);
    } catch (e) {
      console.error('❌ checkBookmarkStatus:', e);
    }
  };

  const handleToggleBookmark = async () => {
    if (!user?.id || !event) return;
    setBookmarkLoading(true);
    try {
      const newState = await eventBookmarkService.toggle(event.id, user.id);
      setIsBookmarked(newState);
    } catch (e) {
      Alert.alert('Error', 'Could not update bookmark.');
    } finally {
      setBookmarkLoading(false);
    }
  };

  const trackPageView = async () => {
    if (!eventId) return;
    await eventAnalyticsService.trackAction(eventId, 'view');
  };

  const loadAnalytics = async () => {
    if (!event?.id) return;
    const data = await eventAnalyticsService.getForEvent(event.id);
    setAnalytics(data);

    const { data: { session } } = await supabase.auth.getSession();
    const apiTicketStats = await eventAnalyticsService.getTicketStatsFromApi(event.id, session);
    setAnalyticsTicketStats(apiTicketStats);

    try {
      const salesStats = await EventTicketService.getOrganizerTicketSales(event.id);
      setTicketSalesStats(salesStats);
    } catch (error) {
      console.warn('Could not load organiser ticket sales stats:', error);
    }
  };

  const handleShare = () => {
    if (!event) return;
    setShowShareSheet(true);
  };

  const handleGetDirections = () => {
    if (event?.location) {
      const url = `https://maps.google.com/?q=${encodeURIComponent(event.location)}`;
      Linking.openURL(url);
    }
  };

  const handleDeleteEvent = async () => {
    if (!event || !user?.id) return;

    // Confirm deletion
    Alert.alert(
      'Delete Event',
      `Are you sure you want to delete "${event.title}"? This action cannot be undone.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              console.log('🗑️ Deleting event:', event.id);

              // Get session for API call
              const { data: { session } } = await supabase.auth.getSession();
              if (!session?.access_token) {
                throw new Error('Not authenticated');
              }

              // Call API to delete event (handles all cleanup)
      const result = await apiFetch<{ success?: boolean; error?: string }>(
        `/api/events/${event.id}`,
        {
          method: 'DELETE',
          session,
        }
      );

      if (result && result.success === false) {
        throw new Error(result.error || 'Failed to delete event');
      }

              console.log('✅ Event deleted successfully');

              Alert.alert(
                'Event Deleted',
                'Your event has been deleted successfully.',
                [
                  {
                    text: 'OK',
                    onPress: () => navigation.goBack(),
                  },
                ]
              );
            } catch (error: any) {
              console.error('❌ Error deleting event:', error);
              // 409 EVENT_HAS_TICKETS carries its own explanatory message —
              // show it as-is rather than through friendlyError's heuristics.
              if (error?.status === 409) {
                Alert.alert('Error', error.message || "This event has sold tickets, so it can't be deleted.");
              } else {
                Alert.alert('Error', friendlyError(error, 'Failed to delete event. Please try again.'));
              }
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadEventDetails(), checkAttendanceStatus(), loadUserTickets()]);
    setRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getEventPrice = (eventData: Event | null): { currency: string; amount: number } | null => {
    if (!eventData) return null;

    const currencyOrder = [
      'GBP',
      'NGN',
      'GHS',
      'USD',
      'EUR',
      'CAD',
      'AUD',
      'INR',
      'JPY',
      'BRL',
      'MXN',
    ];

    for (const currency of currencyOrder) {
      const fieldName = `price_${currency.toLowerCase()}` as keyof Event;
      const value = eventData[fieldName];
      if (typeof value === 'number' && value >= 0) {
        return { currency, amount: value };
      }
    }

    return null;
  };

  const formatPrice = (eventData: Event | null) => {
    const priceInfo = getEventPrice(eventData);
    if (!priceInfo) return 'Price TBA';
    if (priceInfo.amount === 0) return 'Free';

    const symbols: Record<string, string> = {
      GBP: '£',
      NGN: '₦',
      GHS: 'GH₵',
      USD: '$',
      EUR: '€',
      CAD: '$',
      AUD: '$',
      INR: '₹',
      JPY: '¥',
      BRL: 'R$',
      MXN: '$',
    };

    const symbol = symbols[priceInfo.currency] || `${priceInfo.currency} `;
    const formattedAmount = priceInfo.currency === 'NGN'
      ? priceInfo.amount.toLocaleString()
      : priceInfo.amount.toString();

    return `${symbol}${formattedAmount}`;
  };

  const formatAmount = (currency: string, amount: number) => {
    const symbols: Record<string, string> = { GBP: '£', NGN: '₦', GHS: 'GH₵' };
    const symbol = symbols[currency] || `${currency} `;
    const formattedAmount = currency === 'NGN' ? amount.toLocaleString() : amount.toFixed(2);
    return `${symbol}${formattedAmount}`;
  };

  if (loading) {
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
          <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>Loading event...</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (loadError === 'not_found' || (!event && !loadError)) {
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
          <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
          <View style={styles.errorContainer}>
            <Ionicons name="calendar-outline" size={64} color={theme.colors.textSecondary} />
            <Text style={[styles.errorText, { color: theme.colors.text }]}>This event is no longer available</Text>
            <Text style={[styles.errorSubtext, { color: theme.colors.textSecondary }]}>The organiser may have removed it.</Text>
            <TouchableOpacity
              style={[styles.errorActionButton, { backgroundColor: theme.colors.primary }]}
              onPress={() => navigation.navigate('Feed' as never)}
              accessibilityLabel="Go to Feed"
            >
              <Text style={styles.errorActionButtonText}>Go to Feed</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (loadError === 'network_error') {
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
          <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
          <View style={styles.errorContainer}>
            <Ionicons name="cloud-offline-outline" size={64} color={theme.colors.textSecondary} />
            <Text style={[styles.errorText, { color: theme.colors.text }]}>Could not load this event</Text>
            <Text style={[styles.errorSubtext, { color: theme.colors.textSecondary }]}>Check your connection and try again.</Text>
            <TouchableOpacity
              style={[styles.errorActionButton, { backgroundColor: theme.colors.primary }]}
              onPress={() => { setLoading(true); loadEventDetails(); }}
              accessibilityLabel="Retry"
            >
              <Text style={styles.errorActionButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (!event) {
    // Unreachable in practice (every path above either sets event or returns
    // on loadError), kept only so TypeScript can narrow `event` below.
    return null;
  }

  return (
    <View style={styles.container}>
      {/* Main Background Gradient - Uses theme colors */}
      <LinearGradient
        colors={[theme.colors.backgroundGradient.start, theme.colors.backgroundGradient.middle, theme.colors.backgroundGradient.end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        locations={[0, 0.5, 1]}
        style={styles.mainGradient}
      />
      
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <StatusBar barStyle={theme.isDark ? "light-content" : "dark-content"} backgroundColor="transparent" translucent />
        
        {/* Header */}
        <View style={[styles.header, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}>
          <BackButton style={styles.headerButton} onPress={() => navigation.goBack()} />
          <Text style={[styles.headerTitle, { color: theme.colors.text }]} numberOfLines={1}>
            {event.title}
          </Text>
          <View style={styles.headerActions}>
            {isOrganizer && (
              <TouchableOpacity
                style={styles.headerButton}
                onPress={() => (navigation as any).navigate('CreateEvent', { eventToEdit: event })}
              >
                <Ionicons name="create-outline" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            )}
            {isOrganizer && !hasSoldTickets && (
              <TouchableOpacity
                style={styles.headerButton}
                onPress={handleDeleteEvent}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color={theme.colors.error} />
                ) : (
                  <Ionicons name="trash-outline" size={24} color={theme.colors.error} />
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.headerButton} onPress={handleToggleBookmark} disabled={bookmarkLoading}>
              {bookmarkLoading ? (
                <ActivityIndicator size="small" color={theme.colors.primary} />
              ) : (
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={24}
                  color={isBookmarked ? theme.colors.primary : theme.colors.text}
                />
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
              <Ionicons name="share-outline" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Event Image — sized to the image's own aspect ratio (not a fixed
            box) so the full flyer always shows, never cropped or letterboxed */}
        {(event.image_url || event.cover_image_url) && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setShowFullScreenImage(true)}
            style={styles.eventImageWrap}
          >
            <Image
              source={{ uri: event.image_url || event.cover_image_url }}
              style={[
                styles.eventImage,
                imageAspectRatio
                  ? { height: (screenWidth - 32) / imageAspectRatio }
                  : { height: screenWidth - 32 },
              ]}
              resizeMode="cover"
              onLoad={e => {
                const { width, height } = e.nativeEvent.source;
                if (width && height) setImageAspectRatio(width / height);
              }}
            />
          </TouchableOpacity>
        )}

        <View style={styles.contentContainer}>
          {/* Event Title & Category */}
          <View style={styles.titleSection}>
            <Text style={[styles.eventTitle, { color: theme.colors.text }]}>{event.title}</Text>
            <View style={[styles.categoryTag, { backgroundColor: theme.colors.primary + '20' }]}>
              <Text style={[styles.categoryText, { color: theme.colors.primary }]}>{event.category}</Text>
            </View>
          </View>

          {/* Date & Time */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={20} color={theme.colors.primary} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Date & Time</Text>
                <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                  {formatDate(event.event_date)}
                </Text>
                <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                  {formatTime(event.event_date)}
                </Text>
              </View>
            </View>
          </View>

          {/* Location */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={20} color={theme.colors.primary} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Location</Text>
                <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                  {event.venue || event.location}
                </Text>
                {event.venue && event.venue !== event.location && (
                  <Text style={[styles.infoSubtext, { color: theme.colors.textSecondary }]}>
                    {event.location}
                  </Text>
                )}
              </View>
              <TouchableOpacity style={styles.directionsButton} onPress={handleGetDirections}>
                <Ionicons name="navigate-outline" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Price */}
          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Ionicons name="pricetag-outline" size={20} color={theme.colors.primary} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Price</Text>
                <Text style={[styles.priceText, { color: theme.colors.text }]}>
                  {formatPrice(event)}
                </Text>
              </View>
            </View>
          </View>

          {/* Attendees */}
          {(event.max_attendees || (event.current_attendees ?? 0) > 0) && (
            <View style={styles.infoSection}>
              <View style={styles.infoRow}>
                <Ionicons name="people-outline" size={20} color={theme.colors.primary} />
                <View style={styles.infoContent}>
                  <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Attendees</Text>
                  <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                    {event.max_attendees
                      ? `${event.current_attendees || 0} / ${event.max_attendees} attending`
                      : `${event.current_attendees} attending`}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Organizer */}
          {event.organizer && (
            <View style={styles.infoSection}>
              <View style={styles.infoRow}>
                <Ionicons name="person-outline" size={20} color={theme.colors.primary} />
                <View style={styles.infoContent}>
                  <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Organized by</Text>
                  <View style={styles.organizerRow}>
                    {event.organizer.avatar_url ? (
                      <Image source={{ uri: event.organizer.avatar_url }} style={styles.organizerAvatar} />
                    ) : (
                      <View style={[styles.defaultOrganizerAvatar, { backgroundColor: theme.colors.surface }]}>
                        <Ionicons name="person" size={16} color={theme.colors.textSecondary} />
                      </View>
                    )}
                    <Text style={[styles.organizerName, { color: theme.colors.text }]}>
                      {event.organizer.display_name}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* Description */}
          {event.description && (
            <View style={styles.descriptionSection}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>About</Text>
              <Text style={[styles.description, { color: theme.colors.textSecondary }]}>
                {event.description}
              </Text>
            </View>
          )}

          {/* Analytics — visible to the organizer only */}
          {isOrganizer && (
            <EventAnalyticsCard
              analytics={analytics}
              ticketStats={analyticsTicketStats}
              tier={userProfile?.subscription_tier as any}
            />
          )}

          {/* Ticket Sales + Door Scan entry points — organiser only */}
          {isOrganizer && (
            <View style={styles.organizerToolsSection}>
              <TouchableOpacity
                style={[styles.organizerToolRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
                onPress={() => (navigation as any).navigate('TicketSales', { eventId: event.id, eventTitle: event.title })}
                activeOpacity={0.8}
              >
                <Ionicons name="receipt-outline" size={22} color={theme.colors.primary} />
                <View style={styles.organizerToolInfo}>
                  <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Ticket Sales</Text>
                  <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                    {ticketSalesStats
                      ? `${ticketSalesStats.statistics.total_tickets_sold} sold · ${ticketSalesStats.statistics.remaining_capacity} remaining`
                      : 'View buyers, revenue and refunds'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.organizerToolRow, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
                onPress={() => (navigation as any).navigate('DoorScan', { eventId: event.id, eventTitle: event.title })}
                activeOpacity={0.8}
              >
                <Ionicons name="qr-code-outline" size={22} color={theme.colors.primary} />
                <View style={styles.organizerToolInfo}>
                  <Text style={[styles.infoTitle, { color: theme.colors.text }]}>Scan Tickets</Text>
                  <Text style={[styles.infoText, { color: theme.colors.textSecondary }]}>
                    Check attendees in at the door
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={theme.colors.textSecondary} />
              </TouchableOpacity>

              {hasSoldTickets && (
                <Text style={[styles.infoSubtext, { color: theme.colors.textSecondary, marginTop: 8 }]}>
                  {new Date(event.event_date).getTime() < Date.now()
                    ? "Tickets were sold for this event, so it can't be deleted. It stays in your past events as a record of your sales."
                    : "Tickets have been sold for this event, so it can't be deleted."}
                </Text>
              )}
            </View>
          )}

          {/* Who's Coming — organiser-only arrival visualization */}
          {isOrganizer && (
            <View style={styles.descriptionSection}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Who's Coming</Text>
              <WhosComingVisualization
                checkins={checkins}
                centerLabel={event.venue || event.location || event.title}
              />
            </View>
          )}

          {/* Ticket quantity picker — paid events only, before purchase */}
          {userTickets.length === 0 && (ticketTiers.length > 0 || !!getEventPrice(event)?.amount) && (
            <View style={[styles.quantityPickerRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={[styles.quantityPickerLabel, { color: theme.colors.text }]}>Quantity</Text>
              <View style={styles.quantityStepper}>
                <TouchableOpacity
                  style={[styles.quantityStepperButton, { borderColor: theme.colors.border }]}
                  onPress={() => setTicketQuantity((q) => Math.max(1, q - 1))}
                  disabled={ticketQuantity <= 1}
                >
                  <Ionicons name="remove" size={18} color={ticketQuantity <= 1 ? theme.colors.textMuted : theme.colors.text} />
                </TouchableOpacity>
                <Text style={[styles.quantityStepperValue, { color: theme.colors.text }]}>{ticketQuantity}</Text>
                <TouchableOpacity
                  style={[styles.quantityStepperButton, { borderColor: theme.colors.border }]}
                  onPress={() => setTicketQuantity((q) => Math.min(10, q + 1))}
                  disabled={ticketQuantity >= 10}
                >
                  <Ionicons name="add" size={18} color={ticketQuantity >= 10 ? theme.colors.textMuted : theme.colors.text} />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionSection}>
            {userTickets.length > 0 ? (
              // User has purchased tickets
              <View style={[styles.ticketPurchasedContainer, { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }]}>
                <Ionicons name="ticket" size={20} color={theme.colors.primary} />
                <Text style={[styles.ticketPurchasedText, { color: theme.colors.primary }]}>
                  Ticket Purchased ({userTickets.length})
                </Text>
              </View>
            ) : ticketTiers.length > 0 ? (
              // Paid event with ticket tiers — a card per tier, cheapest first
              <View style={styles.tierListContainer}>
                {[...ticketTiers]
                  .sort((a, b) => {
                    const priceA = a.gbp?.effectivePrice ?? a.ngn?.effectivePrice ?? a.ghs?.effectivePrice ?? 0;
                    const priceB = b.gbp?.effectivePrice ?? b.ngn?.effectivePrice ?? b.ghs?.effectivePrice ?? 0;
                    return priceA - priceB;
                  })
                  .map((tier) => {
                    const currencyInfo = tier.gbp || tier.ngn || tier.ghs;
                    const symbol = tier.gbp ? '£' : tier.ngn ? '₦' : 'GH₵';
                    const soldOut = !!currencyInfo?.soldOut;
                    const purchasingThis = purchasingTierId === tier.id;
                    return (
                      <TouchableOpacity
                        key={tier.id}
                        style={[
                          styles.tierPurchaseCard,
                          { backgroundColor: theme.colors.surface, borderColor: soldOut ? theme.colors.border : theme.colors.primary },
                          soldOut && { opacity: 0.5 },
                        ]}
                        onPress={async () => {
                          if (soldOut || purchasingTicket) return;
                          setPurchasingTierId(tier.id);
                          try {
                            await handleBuyTicket(tier);
                          } finally {
                            setPurchasingTierId(null);
                          }
                        }}
                        disabled={soldOut || purchasingTicket}
                        activeOpacity={0.8}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.tierPurchaseCardName, { color: theme.colors.text }]}>{tier.name}</Text>
                          {soldOut ? (
                            <Text style={[styles.tierPurchaseCardSoldOut, { color: theme.colors.error }]}>Sold Out</Text>
                          ) : (
                            <View style={styles.tierPurchaseCardMetaRow}>
                              <Text style={[styles.tierPurchaseCardPrice, { color: theme.colors.primary }]}>
                                {symbol}{currencyInfo?.effectivePrice.toFixed(2)}
                                {ticketQuantity > 1 && currencyInfo ? ` × ${ticketQuantity} = ${symbol}${(currencyInfo.effectivePrice * ticketQuantity).toFixed(2)}` : ''}
                              </Text>
                              {currencyInfo?.discountActive && (
                                <View style={[styles.tierDiscountBadge, { backgroundColor: theme.colors.success + '20' }]}>
                                  <Text style={[styles.tierDiscountBadgeText, { color: theme.colors.success }]}>
                                    {tier.discount_percent}% off
                                  </Text>
                                </View>
                              )}
                              {currencyInfo?.remaining !== null && currencyInfo?.remaining !== undefined && (
                                <Text style={[styles.tierPurchaseCardRemaining, { color: theme.colors.textSecondary }]}>
                                  {currencyInfo.remaining} left
                                </Text>
                              )}
                            </View>
                          )}
                        </View>
                        {purchasingThis ? (
                          <ActivityIndicator size="small" color={theme.colors.primary} />
                        ) : !soldOut ? (
                          <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
              </View>
            ) : getEventPrice(event)?.amount ? (
              // Paid event - show buy ticket button
              <TouchableOpacity
                style={[styles.buyTicketButton, { backgroundColor: theme.colors.primary }]}
                onPress={() => handleBuyTicket()}
                disabled={purchasingTicket}
              >
                {purchasingTicket ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="ticket" size={20} color="#FFFFFF" />
                    <Text style={styles.buyTicketButtonText}>
                      {ticketQuantity > 1 && getEventPrice(event)
                        ? `Buy ${ticketQuantity} Tickets - ${formatAmount(getEventPrice(event)!.currency, getEventPrice(event)!.amount * ticketQuantity)}`
                        : `Buy Ticket - ${formatPrice(event)}`}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              // Free event - show attend button
              <TouchableOpacity
                style={[
                  styles.attendButton,
                  {
                    backgroundColor: isAttending ? theme.colors.surface : theme.colors.primary,
                    borderColor: theme.colors.primary,
                  }
                ]}
                onPress={handleAttendance}
              >
                <Ionicons
                  name={isAttending ? "checkmark-circle" : "add-circle-outline"}
                  size={20}
                  color={isAttending ? theme.colors.primary : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.attendButtonText,
                    { color: isAttending ? theme.colors.primary : '#FFFFFF' }
                  ]}
                >
                  {isAttending ? 'Attending' : 'Attend Event'}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.shareButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={handleShare}
            >
              <Ionicons name="share-outline" size={20} color={theme.colors.text} />
              <Text style={[styles.shareButtonText, { color: theme.colors.text }]}>Share</Text>
            </TouchableOpacity>
          </View>

          {/* Arrival check-in — attendees only */}
          {userTickets.length > 0 && (
            <View style={styles.descriptionSection}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Checking In</Text>
              {myCheckin ? (
                <View
                  style={[
                    styles.checkinConfirmedContainer,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary },
                  ]}
                >
                  <Ionicons
                    name={myCheckin.status === 'difficulty' ? 'alert-circle' : 'checkmark-circle'}
                    size={20}
                    color={myCheckin.status === 'difficulty' ? theme.colors.error : theme.colors.success}
                  />
                  <Text style={[styles.checkinConfirmedText, { color: theme.colors.text }]}>
                    {myCheckin.status === 'difficulty'
                      ? "You've let the organiser know you're having difficulty"
                      : "You've checked in as close by"}
                  </Text>
                </View>
              ) : (
                <View style={styles.checkinButtonsRow}>
                  <TouchableOpacity
                    style={[styles.checkinButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.success }]}
                    onPress={() => handleCheckIn('close')}
                    disabled={checkingIn}
                  >
                    <Ionicons name="walk-outline" size={18} color={theme.colors.success} />
                    <Text style={[styles.checkinButtonText, { color: theme.colors.success }]}>I'm close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.checkinButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.error }]}
                    onPress={() => handleCheckIn('difficulty')}
                    disabled={checkingIn}
                  >
                    <Ionicons name="alert-circle-outline" size={18} color={theme.colors.error} />
                    <Text style={[styles.checkinButtonText, { color: theme.colors.error }]}>I'm having difficulty</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
      </SafeAreaView>

      {event && (
        <EventShareSheet
          visible={showShareSheet}
          onClose={() => setShowShareSheet(false)}
          event={event}
        />
      )}

      {event && (event.image_url || event.cover_image_url) && (
        <FullScreenImageModal
          visible={showFullScreenImage}
          imageUrls={[event.image_url || event.cover_image_url || '']}
          onClose={() => setShowFullScreenImage(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mainGradient: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    top: 0,
    left: 0,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: 'transparent',
  },
  errorText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  errorSubtext: {
    fontSize: 14,
    marginBottom: 24,
    textAlign: 'center',
  },
  errorActionButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 24,
  },
  errorActionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerButton: {
    padding: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  eventImageWrap: {
    marginHorizontal: 16,
    marginTop: 12,
  },
  eventImage: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#0A0A0F',
  },
  contentContainer: {
    padding: 16,
  },
  titleSection: {
    marginBottom: 24,
  },
  eventTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 12,
    lineHeight: 32,
  },
  categoryTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  infoSection: {
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  infoSubtext: {
    fontSize: 12,
    marginTop: 2,
  },
  directionsButton: {
    padding: 8,
  },
  priceText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  organizerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  organizerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
  },
  defaultOrganizerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  organizerName: {
    fontSize: 14,
    fontWeight: '500',
  },
  organizerToolsSection: {
    marginTop: 8,
  },
  organizerToolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  organizerToolInfo: {
    flex: 1,
    marginLeft: 12,
  },
  descriptionSection: {
    marginTop: 24,
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
  },
  quantityPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  quantityPickerLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  quantityStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  quantityStepperButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityStepperValue: {
    fontSize: 16,
    fontWeight: '700',
    minWidth: 20,
    textAlign: 'center',
  },
  actionSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  attendButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  attendButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  shareButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  ticketPurchasedContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    gap: 8,
  },
  ticketPurchasedText: {
    fontSize: 16,
    fontWeight: '700',
  },
  tierListContainer: {
    flex: 1,
    gap: 10,
  },
  tierPurchaseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 2,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 10,
  },
  tierPurchaseCardName: {
    fontSize: 15,
    fontWeight: '700',
  },
  tierPurchaseCardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  tierPurchaseCardPrice: {
    fontSize: 14,
    fontWeight: '700',
  },
  tierPurchaseCardRemaining: {
    fontSize: 12,
    fontWeight: '500',
  },
  tierPurchaseCardSoldOut: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  tierDiscountBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tierDiscountBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  checkinButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  checkinButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    gap: 6,
  },
  checkinButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  checkinConfirmedContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 2,
    gap: 10,
  },
  checkinConfirmedText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  buyTicketButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  buyTicketButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
