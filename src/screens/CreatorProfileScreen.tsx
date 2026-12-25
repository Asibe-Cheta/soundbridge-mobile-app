import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Keyboard,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
  StatusBar,
  FlatList,
  Dimensions,
  Share,
  Clipboard,
  Animated,
  DeviceEventEmitter,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import VerifiedBadge from '../components/VerifiedBadge';
import InstitutionBadge from '../components/InstitutionBadge';
import PremiumBadge from '../components/PremiumBadge';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabase';
import { config } from '../config/environment';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useCollaboration } from '../contexts/CollaborationContext';
import TipModal from '../components/TipModal';
import CollaborationRequestForm from '../components/CollaborationRequestForm';
import { collaborationUtils } from '../utils/collaborationUtils';
import type { BookingStatus, CreatorAvailability } from '../types/collaboration';
import FirstTimeTooltip from '../components/FirstTimeTooltip';
import BackButton from '../components/BackButton';
import { Modal, Switch } from 'react-native';
import PostCard from '../components/PostCard';
import { feedService } from '../services/api/feedService';
import type { Post } from '../types/feed.types';
import { useServiceProviderPrompt } from '../hooks/useServiceProviderPrompt';
import ServiceProviderPromptModal from '../components/ServiceProviderPromptModal';
import { payoutService } from '../services/PayoutService';
import { ExternalLinksDisplay } from '../components/ExternalLinks/ExternalLinksDisplay';
import { externalLinksService } from '../services/ExternalLinksService';
import type { ExternalLink } from '../types/external-links';
import { SystemTypography as Typography } from '../constants/Typography';
import { ratingsService, type RatingSummary } from '../services/RatingsService';
import { profileService } from '../services/ProfileService';
import BlockUserModal from '../modals/BlockUserModal';
import ReportContentModal from '../modals/ReportContentModal';
import { blockService } from '../services/api/blockService';
import LiveBadge from '../components/LiveBadge';
import { liveStreamService } from '../services/liveStreamService';
import { soundDivisionService, TrackSoundTags } from '../services/SoundDivisionService';
import { deepLinkingService } from '../services/DeepLinkingService';
import { followService } from '../services/FollowService';
import { communityService } from '../services/CommunityService';
import QRCodeModal from '../components/QRCodeModal';
import { useBranding } from '../hooks/useBranding';
import PhotoPostEditorModal from '../components/PhotoPostEditorModal';
import { useCreatorAgreement } from '../hooks/useCreatorAgreement';
import CreatorAgreementModal from '../components/CreatorAgreementModal';
import { isCreator } from '../utils/roles';
import FanPageShareModal from '../components/FanPageShareModal';
import * as ImagePicker from 'expo-image-picker';
import { uploadImage } from '../services/UploadService';
import { networkService } from '../services/api/networkService';
import { ConnectWithState } from '../types/network.types';
import { friendlyError } from '../utils/friendlyError';
import { SB_CONNECTION_REQUESTS_CHANGED } from '../lib/connectionEvents';

interface Creator {
  id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
  banner_url?: string;
  location?: string;
  genre?: string;
  professional_headline?: string;
  subscription_tier?: 'free' | 'premium' | 'unlimited' | null;
  role?: 'user' | 'creator' | 'admin';  // User role - tips only allowed for 'creator'
  is_creator?: boolean;  // Additive creator flag — see src/utils/roles.ts
  followers_count?: number;     // COMPUTED from follows table
  tracks_count?: number;        // COMPUTED from audio_tracks table
  events_count?: number;        // COMPUTED from events table
  total_tips_received?: number; // COMPUTED from creator_tips table
  total_tip_count?: number;     // COMPUTED from creator_tips table
  total_earnings?: number;      // COMPUTED from creator_revenue table
  tips_this_month_amount?: number;
  tips_this_month_count?: number;
  is_verified?: boolean;
  early_adopter?: boolean;
  created_at: string;
  isFollowing?: boolean;
}

interface Track {
  id: string;
  title: string;
  description?: string;
  duration?: number;
  play_count?: number;        // Correct field name from schema
  likes_count?: number;       // Correct field name from schema
  file_url?: string;          // Correct field name from schema
  cover_art_url?: string;     // Correct field name from schema
  genre?: string;
  created_at: string;
}

export default function CreatorProfileScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, session } = useAuth();
  const { showToast } = useToast();
  const { play, addToQueue } = useAudioPlayer();
  const fanIconScale = useRef(new Animated.Value(1)).current;
  const { getBookingStatus } = useCollaboration();
  const { requestAgreement, agreementVisible, agreementSubmitting, onAgreed: onAgreementAgreed, onDismiss: onAgreementDismiss } = useCreatorAgreement();

  // Service Provider Prompt Modal
  const {
    shouldShow: showServiceProviderPrompt,
    handleSetupProfile,
    handleRemindLater,
    handleDontShowAgain,
    triggerAfterViewingServiceProvider,
  } = useServiceProviderPrompt();

  // Debug route params
  console.log('🔍 Route params:', route.params);
  
  const params = route.params as {
    creatorId?: string;
    creator?: Creator;
    fromFanLanding?: boolean;
    welcomeFollow?: boolean;
  } || {};
  const { creatorId, creator: initialCreator, fromFanLanding, welcomeFollow } = params;
  
  console.log('🔍 Extracted creatorId:', creatorId);
  console.log('🔍 Extracted initialCreator:', initialCreator);
  
  // Handle missing creatorId
  if (!creatorId) {
    console.error('❌ No creatorId provided in route params');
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
          <View style={[styles.errorContainer, { justifyContent: 'center', alignItems: 'center' }]}> 
            <Text style={{ color: theme.colors.text }}>Error: Creator ID not provided</Text>
            <BackButton
              label="Go Back"
              style={{ marginTop: 16 }}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Return to previous screen"
            />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const [creator, setCreator] = useState<Creator | null>(initialCreator || null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackSoundTags, setTrackSoundTags] = useState<Map<string, TrackSoundTags>>(new Map());
  const [loading, setLoading] = useState(!initialCreator);
  const [refreshing, setRefreshing] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [connectState, setConnectState] = useState<ConnectWithState>('none');
  const [connectStateLoaded, setConnectStateLoaded] = useState(false);
  const [connectRequestId, setConnectRequestId] = useState<string | null>(null);
  const [connectBusy, setConnectBusy] = useState(false);
  const [isCommunityMember, setIsCommunityMember] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const [showFanPageModal, setShowFanPageModal] = useState(false);
  const [bookingStatus, setBookingStatus] = useState<BookingStatus | null>(null);
  const [availability, setAvailability] = useState<CreatorAvailability[]>([]);
  const [showCollabModal, setShowCollabModal] = useState(false);
  const [selectedAvailabilitySlot, setSelectedAvailabilitySlot] = useState<CreatorAvailability | null>(null);
  const [showTipTooltip, setShowTipTooltip] = useState(false);
  const [showCollabTooltip, setShowCollabTooltip] = useState(false);
  
  // Notification preferences state
  const [showNotifPrefsModal, setShowNotifPrefsModal] = useState(false);
  const [notifyOnMusicUpload, setNotifyOnMusicUpload] = useState(false);
  const [notifyOnEventPost, setNotifyOnEventPost] = useState(true); // Default true for events
  const [notifyOnPodcastUpload, setNotifyOnPodcastUpload] = useState(false);
  const [notifyOnCollabAvailability, setNotifyOnCollabAvailability] = useState(false);
  const [showFullScreenAvatar, setShowFullScreenAvatar] = useState(false);

  // External links state
  const [externalLinks, setExternalLinks] = useState<ExternalLink[]>([]);

  // Tab and posts state
  const [activeTab, setActiveTab] = useState<'drops' | 'tracks' | 'albums' | 'events' | 'about' | 'photos'>('drops');
  const [albums, setAlbums] = useState<{ id: string; title: string; cover_image_url?: string; tracks_count?: number; total_plays?: number; created_at: string }[]>([]);
  const [loadingAlbums, setLoadingAlbums] = useState(false);
  const [creatorEvents, setCreatorEvents] = useState<{ id: string; title: string; event_date: string; location: string; venue?: string; image_url?: string; is_free?: boolean; price_gbp?: number; price_ngn?: number }[]>([]);
  const [loadingCreatorEvents, setLoadingCreatorEvents] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postsPage, setPostsPage] = useState(1);
  const [hasMorePosts, setHasMorePosts] = useState(true);

  // Photos tab state
  const [photoPosts, setPhotoPosts] = useState<Post[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [photosPage, setPhotosPage] = useState(1);
  const [hasMorePhotos, setHasMorePhotos] = useState(true);
  const [selectedPhoto, setSelectedPhoto] = useState<Post | null>(null);
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);
  const [showPhotoEditor, setShowPhotoEditor] = useState(false);

  // Ratings state
  const [ratingSummary, setRatingSummary] = useState<RatingSummary | null>(null);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [selectedRating, setSelectedRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);

  // Professional profile state
  const [creatorSkills, setCreatorSkills] = useState<string[]>([]);
  const [creatorInstruments, setCreatorInstruments] = useState<string[]>([]);
  const [creatorExperience, setCreatorExperience] = useState<Array<{
    id: string; user_id: string; title: string; company?: string;
    description?: string; start_date?: string; end_date?: string; is_current: boolean;
  }>>([]);

  // Block/Report state
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  // QR code modal
  const [showQRModal, setShowQRModal] = useState(false);
  const [bannerUploading, setBannerUploading] = useState(false);

  // Fan landing page welcome prompt
  const [showFanWelcome, setShowFanWelcome] = useState(false);

  const isOwnProfile = user?.id === creatorId;
  const { branding } = useBranding(creatorId);

  // Event poll nudge — own profile only
  const [pollNudgeCount, setPollNudgeCount] = useState(0);
  const [hasActivePoll, setHasActivePoll] = useState(false);

  const loadPollNudge = async (creatorId: string) => {
    try {
      const { data: trackIds } = await supabase
        .from('audio_tracks')
        .select('id')
        .eq('creator_id', creatorId);

      if (!trackIds || trackIds.length === 0) return;

      const ids = trackIds.map((t: any) => t.id);

      const [{ count }, { data: activeCampaign }] = await Promise.all([
        supabase
          .from('live_interest_responses')
          .select('user_id', { count: 'exact', head: true })
          .eq('responded_yes', true)
          .in('track_id', ids),
        supabase
          .from('poll_campaigns')
          .select('id')
          .eq('creator_id', creatorId)
          .eq('status', 'active')
          .limit(1)
          .maybeSingle(),
      ]);

      setPollNudgeCount(count ?? 0);
      setHasActivePoll(!!activeCampaign);
    } catch {
      // non-critical
    }
  };

  const canRequestCollaboration = useMemo(() => {
    if (bookingStatus) {
      return collaborationUtils.isCreatorAvailable(bookingStatus);
    }
    return availability.length > 0;
  }, [bookingStatus, availability.length]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(fanIconScale, { toValue: 1.22, duration: 850, useNativeDriver: true }),
        Animated.timing(fanIconScale, { toValue: 1.0, duration: 850, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [fanIconScale]);

  useEffect(() => {
    loadCreatorProfile();
    loadCreatorTracks();
    loadAlbums();
    loadCreatorEvents();
    checkFollowStatus();
    checkConnectionStatus();
    checkMembershipStatus();
    loadBookingStatus();
    loadCreatorAvailability();
    loadUserPosts(1);
    loadPhotoPosts(1);
    loadExternalLinks();
    loadCreatorProfessionalProfile();
    if (isOwnProfile && user?.id) loadPollNudge(user.id);
  }, [creatorId]);

  const [isCreatorLive, setIsCreatorLive] = useState(false);

  useEffect(() => {
    if (!creatorId) return;
    liveStreamService.getActiveStatus(session, creatorId).then((status) => {
      setIsCreatorLive(status.live);
    });
  }, [creatorId, session]);

  // Show welcome prompt for fans arriving via the artist fan landing page
  useEffect(() => {
    if (fromFanLanding && user?.id && !isOwnProfile) {
      const timer = setTimeout(() => setShowFanWelcome(true), 800);
      deepLinkingService.consumeDeferredArtistLink().catch(() => {});
      return () => clearTimeout(timer);
    }
  }, [fromFanLanding, user?.id, isOwnProfile]);

  useEffect(() => {
    if (!loading) {
      (async () => {
        try {
          const seen = await AsyncStorage.getItem('tooltip_tips_seen');
          if (!seen) {
            setShowTipTooltip(true);
          }
        } catch (error) {
          console.warn('CreatorProfileScreen: Failed to read tooltip_tips_seen', error);
          setShowTipTooltip(true);
        }
      })();
    }
  }, [loading]);

  useEffect(() => {
    if (!loading && availability.length > 0 && !showTipTooltip) {
      (async () => {
        try {
          const seen = await AsyncStorage.getItem('tooltip_collaboration_seen');
          if (!seen) {
            setShowCollabTooltip(true);
          }
        } catch (error) {
          console.warn('CreatorProfileScreen: Failed to read tooltip_collaboration_seen', error);
          setShowCollabTooltip(true);
        }
      })();
    }
  }, [availability, loading, showTipTooltip]);

  // Trigger service provider prompt when viewing a service provider profile
  useEffect(() => {
    if (!loading && (!user || user.id === creatorId)) {
      // Don't trigger if viewing own profile or not logged in
      return;
    }

    // Check if this creator is a service provider (has availability or booking status)
    const isServiceProvider = availability.length > 0 || bookingStatus !== null;

    if (isServiceProvider) {
      // Trigger after short delay to let UI load
      const timer = setTimeout(() => {
        triggerAfterViewingServiceProvider();
      }, 3000);

      return () => clearTimeout(timer);
    }
  }, [loading, availability, bookingStatus, creatorId, user]);

  useEffect(() => {
    if (!user || user.id === creatorId) return;
    blockService.checkBlockStatus(creatorId).then(status => {
      setIsBlocked(status.isBlocking);
    }).catch(() => {});
  }, [creatorId, user?.id]);

  const markTooltipSeen = async (key: string) => {
    try {
      await AsyncStorage.setItem(key, 'true');
    } catch (error) {
      console.warn(`CreatorProfileScreen: Failed to persist ${key}`, error);
    }
  };

  const handleTipTooltipShow = async () => {
    await markTooltipSeen('tooltip_tips_seen');
    setShowTipTooltip(false);
    setShowTipModal(true);
  };

  const handleTipTooltipDismiss = async () => {
    await markTooltipSeen('tooltip_tips_seen');
    setShowTipTooltip(false);
  };

  const handleCollabTooltipDismiss = async () => {
    await markTooltipSeen('tooltip_collaboration_seen');
    setShowCollabTooltip(false);
  };

  const loadCreatorProfile = async () => {
    if (!creatorId) return;

    try {
      console.log('🔧 Loading creator profile:', creatorId);
      
      // Get basic profile data
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select(`
          id,
          username,
          display_name,
          bio,
          avatar_url,
          banner_url,
          location,
          professional_headline,
          subscription_tier,
          is_verified,
          early_adopter,
          institution_badge,
          rating_avg,
          rating_count,
          role,
          is_creator,
          created_at
        `)
        .eq('id', creatorId)
        .single();

      if (profileError) throw profileError;

      // Get session for creator revenue fetch
      const { data: { session: freshSession } } = await supabase.auth.getSession();

      // Get computed stats with better error handling - matching ProfileScreen approach
      const [followersResult, followingResult, tracksResult, eventsResult, tipsResult, revenueResult] = await Promise.all([
        // Get followers count
        supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', creatorId),

        // Get following count
        supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', creatorId),

        // Get tracks count (public only — matches what's displayed in the Tracks tab)
        supabase
          .from('audio_tracks')
          .select('*', { count: 'exact', head: true })
          .eq('creator_id', creatorId)
          .eq('is_public', true),

        // Get events count
        supabase
          .from('events')
          .select('*', { count: 'exact', head: true })
          .eq('creator_id', creatorId),

        // Get creator revenue stats (total_earned includes all tips)
        (async () => {
          try {
            console.log(`💰 Fetching creator revenue for: ${creatorId}`);
            const result = await supabase
              .from('creator_revenue')
              .select('total_earned, pending_balance, tips_received')
              .eq('creator_id', creatorId)
              .single();

            if (result.error && result.error.code !== 'PGRST116') {
              console.log(`ℹ️ Creator revenue error:`, result.error.message);
            }

            console.log(`💰 Creator revenue result:`, {
              found: !!result.data,
              total_earned: result.data?.total_earned || 0,
              pending_balance: result.data?.pending_balance || 0,
            });

            return result;
          } catch (error: any) {
            console.log('ℹ️ Creator revenue table may not exist yet:', error.message);
            return { data: null, error: null };
          }
        })(),

        // Get creator revenue (only when viewing own profile)
        (async () => {
          try {
            // Only fetch revenue for the logged-in user's own profile
            if (!freshSession || !user?.id || creatorId !== user.id) {
              console.log('ℹ️ Skipping revenue fetch - not viewing own profile');
              return { data: null, error: null };
            }
            const revenue = await payoutService.getCreatorRevenue(freshSession);
            console.log(`💰 Creator revenue for ${creatorId}: $${revenue?.total_earned?.toFixed(2) || '0.00'}`);
            return { data: revenue, error: null };
          } catch (error) {
            console.log('ℹ️ Creator revenue may not exist yet:', error);
            return { data: null, error: null };
          }
        })()
      ]);

      // Extract counts from the results (matching ProfileScreen approach)
      const followersCount = followersResult.count ?? 0;
      const followingCount = followingResult.count ?? 0;
      const tracksCount = tracksResult.count ?? 0;
      const eventsCount = eventsResult.count ?? 0;

      console.log('📊 Creator stats - Followers:', followersCount, 'Following:', followingCount, 'Tracks:', tracksCount, 'Events:', eventsCount);

      // Get creator revenue data (includes tips_received aggregated value)
      const creatorRevenueData = tipsResult.data;
      const totalTipsReceived = creatorRevenueData?.tips_received ?? 0;
      const totalEarnings = creatorRevenueData?.total_earned ?? 0;

      // Get API revenue for own profile (matching ProfileScreen approach)
      const creatorRevenue = revenueResult.data;

      console.log('💰 CreatorProfileScreen Earnings Data:', {
        totalTipsReceived,
        creatorRevenueTotal: creatorRevenue?.total_earned,
        totalEarningsCalculated: totalEarnings,
        pendingBalance: creatorRevenue?.pending_balance,
      });

      const creatorWithStats = {
        ...profileData,
        followers_count: followersCount,
        following_count: followingCount,
        tracks_count: tracksCount,
        events_count: eventsCount,
        total_tips_received: totalTipsReceived,
        total_earnings: totalEarnings,
      };

      setCreator(creatorWithStats);
      setRatingSummary({
        average: profileData?.rating_avg ?? 0,
        count: profileData?.rating_count ?? 0,
      });
      console.log('✅ Creator profile loaded:', creatorWithStats.display_name);
      console.log('🏷️ Professional headline:', creatorWithStats.professional_headline);
      console.log('💎 Subscription tier:', creatorWithStats.subscription_tier);
    } catch (error) {
      console.error('❌ Error loading creator profile:', error);
      Alert.alert('Error', 'Failed to load creator profile');
    } finally {
      setLoading(false);
    }
  };

  const loadCreatorTracks = async () => {
    try {
      console.log('🔧 Loading creator tracks:', creatorId);

      const { data, error } = await supabase
        .from('audio_tracks')
        .select(`
          id,
          title,
          description,
          duration,
          play_count,
          likes_count,
          file_url,
          cover_art_url,
          genre,
          created_at,
          is_paid,
          price,
          currency,
          live_interest_enabled
        `)
        .eq('creator_id', creatorId)
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      setTracks(data || []);
      console.log('✅ Creator tracks loaded:', data?.length || 0);
      console.log('🎵 Track details:', data?.map(t => ({ id: t.id, title: t.title, creator_id: creatorId })) || []);

      // Additive display only — Sound Division tags (NSO_STAGE1.MD), never blocks
      // or alters the track list itself if it fails.
      soundDivisionService.getForCreator(creatorId).then(setTrackSoundTags);
    } catch (error) {
      console.error('❌ Error loading creator tracks:', error);
    }
  };

  const loadAlbums = async () => {
    try {
      setLoadingAlbums(true);
      const { data, error } = await supabase
        .from('albums')
        .select('id, title, cover_image_url, tracks_count, total_plays, created_at')
        .eq('creator_id', creatorId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      setAlbums(data || []);
    } catch (error) {
      console.error('❌ Error loading albums:', error);
    } finally {
      setLoadingAlbums(false);
    }
  };

  const loadCreatorEvents = async () => {
    try {
      setLoadingCreatorEvents(true);
      const { data, error } = await supabase
        .from('events')
        .select('id, title, event_date, location, venue, image_url, is_free, price_gbp, price_ngn')
        .eq('creator_id', creatorId)
        .order('event_date', { ascending: true })
        .limit(50);
      if (error) throw error;
      setCreatorEvents(data || []);
    } catch (error) {
      console.error('❌ Error loading creator events:', error);
    } finally {
      setLoadingCreatorEvents(false);
    }
  };

  const loadExternalLinks = async () => {
    try {
      console.log('🔗 Loading external links for creator:', creatorId);
      const links = await externalLinksService.getExternalLinks(creatorId);
      setExternalLinks(links);
      console.log('✅ External links loaded:', links.length);
    } catch (error) {
      console.error('❌ Error loading external links:', error);
    }
  };

  const loadCreatorProfessionalProfile = async () => {
    if (!session) return;
    try {
      const [skillsRes, instrumentsRes, experienceRes] = await Promise.allSettled([
        profileService.getSkills(session, creatorId),
        profileService.getInstruments(session, creatorId),
        profileService.getExperience(session, creatorId),
      ]);
      if (skillsRes.status === 'fulfilled') setCreatorSkills(skillsRes.value.skills);
      if (instrumentsRes.status === 'fulfilled') setCreatorInstruments(instrumentsRes.value.instruments);
      if (experienceRes.status === 'fulfilled') setCreatorExperience(experienceRes.value.experience);
    } catch (error) {
      console.warn('⚠️ Could not load professional profile fields:', error);
    }
  };

  const checkFollowStatus = async () => {
    if (!user?.id || !creatorId) return;

    if (welcomeFollow) {
      setIsFollowing(true);
      return;
    }

    try {
      const following = await followService.isFollowing(creatorId);
      setIsFollowing(following);
    } catch (error) {
      console.error('❌ Error checking follow status:', error);
    }
  };

  const handleFollow = async () => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to follow creators');
      return;
    }

    try {
      if (isFollowing) {
        const ok = await followService.unfollow(creatorId);
        if (!ok) throw new Error('Unfollow failed');

        setIsFollowing(false);
        setCreator(prev => prev ? { ...prev, followers_count: Math.max(0, (prev.followers_count || 0) - 1) } : null);
        await removeCreatorNotificationPreferences();
      } else {
        const ok = await followService.follow(creatorId);
        if (!ok) throw new Error('Follow failed');

        setIsFollowing(true);
        setCreator(prev => prev ? { ...prev, followers_count: (prev.followers_count || 0) + 1 } : null);
        setShowNotifPrefsModal(true);
      }
    } catch (error) {
      console.error('❌ Error following/unfollowing:', error);
      Alert.alert('Error', 'Failed to update follow status');
    }
  };

  const checkConnectionStatus = async () => {
    if (!user?.id || !creatorId || isOwnProfile) return;
    try {
      const result = await networkService.getConnectionStatus(creatorId);
      setConnectState(result.state);
      setConnectRequestId(result.requestId ?? null);
    } catch (error) {
      console.error('❌ Error checking connection status:', error);
    } finally {
      setConnectStateLoaded(true);
    }
  };

  const handleConnect = async () => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to connect with creators');
      return;
    }
    if (connectBusy) return;

    const displayName = creator?.display_name || creator?.username || 'this creator';

    if (connectState === 'none') {
      setConnectBusy(true);
      try {
        const result = await networkService.sendConnectionRequest(creatorId);
        setConnectState('pending_sent');
        setConnectRequestId(result.requestId ?? null);
        if (!isFollowing) {
          setIsFollowing(true);
          setCreator(prev => prev ? { ...prev, followers_count: (prev.followers_count || 0) + 1 } : null);
        }
        showToast(`Invitation sent to ${displayName}`, 'success');
      } catch (err: any) {
        if (err?.status === 400 && /already exists/i.test(err?.body?.error || err?.message || '')) {
          setConnectState('pending_sent');
          showToast('Invitation already sent', 'info');
        } else {
          showToast(friendlyError(err, "Couldn't send invitation. Try again."), 'error');
        }
      } finally {
        setConnectBusy(false);
      }
      return;
    }

    if (connectState === 'pending_sent') {
      if (!connectRequestId) return;
      Alert.alert('Withdraw invitation?', `Withdraw your connection invitation to ${displayName}?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            setConnectBusy(true);
            try {
              await networkService.cancelConnectionRequest(connectRequestId);
              setConnectState('none');
              setConnectRequestId(null);
            } catch (err) {
              showToast(friendlyError(err, "Couldn't withdraw invitation. Try again."), 'error');
            } finally {
              setConnectBusy(false);
            }
          },
        },
      ]);
    }
  };

  const handleConnectAccept = async () => {
    if (!connectRequestId || connectBusy) return;
    setConnectBusy(true);
    const displayName = creator?.display_name || creator?.username || 'this creator';
    try {
      await networkService.acceptConnectionRequest(connectRequestId);
      setConnectState('connected');
      setIsFollowing(true);
      showToast(`You're now connected with ${displayName}`, 'success');
      DeviceEventEmitter.emit(SB_CONNECTION_REQUESTS_CHANGED);
    } catch (err) {
      showToast(friendlyError(err, "Couldn't accept invitation. Try again."), 'error');
    } finally {
      setConnectBusy(false);
    }
  };

  const handleConnectDecline = async () => {
    if (!connectRequestId || connectBusy) return;
    setConnectBusy(true);
    try {
      await networkService.declineConnectionRequest(connectRequestId);
      setConnectState('none');
      setConnectRequestId(null);
      DeviceEventEmitter.emit(SB_CONNECTION_REQUESTS_CHANGED);
    } catch (err) {
      showToast(friendlyError(err, "Couldn't decline invitation. Try again."), 'error');
    } finally {
      setConnectBusy(false);
    }
  };

  const checkMembershipStatus = async () => {
    if (!user?.id || !creatorId) return;
    const member = await communityService.isMember(creatorId);
    setIsCommunityMember(member);
  };

  const handleJoinCommunity = async (source: 'manual' | 'post_tip_prompt' = 'manual') => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to join communities');
      return;
    }
    const ok = await communityService.join(creatorId, source);
    if (ok) {
      setIsCommunityMember(true);
      if (source === 'manual') {
        Alert.alert(
          'Community Joined',
          `You have joined ${creator?.display_name ?? 'this creator'}'s community. You will now receive their updates and announcements.`
        );
      }
    } else {
      Alert.alert('Error', 'Failed to join community. Please try again.');
    }
  };

  const handleLeaveCommunity = async () => {
    Alert.alert(
      `Leave ${creator?.display_name ?? 'this'}'s community?`,
      'You will no longer receive their community updates.',
      [
        {
          text: 'Leave Community',
          style: 'destructive',
          onPress: async () => {
            const ok = await communityService.leave(creatorId);
            if (ok) {
              setIsCommunityMember(false);
            } else {
              Alert.alert('Error', 'Failed to leave community. Please try again.');
            }
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const saveCreatorNotificationPreferences = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        Alert.alert('Error', 'You must be logged in to save preferences');
        return;
      }

      const response = await fetch(`${config.apiUrl}/user/follow/${creatorId}/notifications`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          notifyOnMusicUpload,
          notifyOnEventPost,
          notifyOnPodcastUpload,
          notifyOnCollaborationAvailability: notifyOnCollabAvailability, // FIX: Use correct state variable name
        }),
      });

      if (response.ok) {
        console.log('✅ Notification preferences saved');
        setShowNotifPrefsModal(false);
        Alert.alert('Success', 'Your notification preferences have been saved!');
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error('Failed to save notification preferences:', errorData);
        Alert.alert('Error', errorData.error || 'Failed to save preferences. Please try again.');
      }
    } catch (error) {
      console.error('❌ Error saving notification preferences:', error);
      Alert.alert('Error', 'An error occurred while saving preferences. Please try again.');
    }
  };

  const removeCreatorNotificationPreferences = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      await fetch(`${config.apiUrl}/user/follow/${creatorId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });

      console.log('✅ Notification preferences removed');
    } catch (error) {
      console.error('❌ Error removing notification preferences:', error);
    }
  };

  const handleTrackPress = async (track: Track) => {
    try {
      console.log('🎵 Playing track:', track.title);
      await play({
        id: track.id,
        title: track.title,
        creator: { id: creatorId, username: creator?.username || '', display_name: creator?.display_name || '' },
        duration: track.duration,
        file_url: track.file_url,
        cover_image_url: track.cover_art_url,
        artwork_url: track.cover_art_url,
        plays_count: track.play_count,
        likes_count: track.likes_count,
        created_at: track.created_at,
      });

      // Add other tracks to queue
      const otherTracks = tracks.filter(t => t.id !== track.id);
      otherTracks.forEach(t => addToQueue({
        id: t.id,
        title: t.title,
        creator: { id: creatorId, username: creator?.username || '', display_name: creator?.display_name || '' },
        duration: t.duration,
        file_url: t.file_url,
        cover_image_url: t.cover_art_url,
        artwork_url: t.cover_art_url,
        plays_count: t.play_count,
        likes_count: t.likes_count,
        created_at: t.created_at,
      }));
    } catch (error) {
      console.error('❌ Error playing track:', error);
      Alert.alert('Error', 'Failed to play track');
    }
  };

  const handleTipSuccess = async (amountInCents: number, message?: string) => {
    const amountInDollars = amountInCents / 100;
    console.log('🎉 Tip sent successfully:', { amountInCents, amountInDollars, message });

    setCreator(prev => prev ? {
      ...prev,
      total_tips_received: (prev.total_tips_received || 0) + amountInDollars,
      total_tip_count: (prev.total_tip_count || 0) + 1,
      tips_this_month_amount: (prev.tips_this_month_amount || 0) + amountInDollars,
      tips_this_month_count: (prev.tips_this_month_count || 0) + 1,
    } : null);

    // Post-tip community join prompt — only if not already a member
    if (!isCommunityMember) {
      const shouldShow = await communityService.shouldShowJoinPrompt(creatorId);
      if (shouldShow) {
        await communityService.suppressJoinPrompt(creatorId);
        Alert.alert(
          `You just supported ${creator?.display_name ?? 'this creator'}.`,
          `Would you like to join their community to stay connected with their journey, upcoming events and exclusive moments?`,
          [
            {
              text: 'Join Their Community',
              onPress: () => handleJoinCommunity('post_tip_prompt'),
            },
            { text: 'Maybe Later', style: 'cancel' },
          ]
        );
      }
    }
  };

  const handleSubmitRating = async () => {
    if (!session) {
      Alert.alert('Login Required', 'Please log in to submit a rating.');
      return;
    }
    if (!selectedRating) {
      Alert.alert('Select a Rating', 'Please choose a star rating before submitting.');
      return;
    }

    try {
      setSubmittingRating(true);
      await ratingsService.submitRating(session, {
        ratedUserId: creatorId,
        rating: selectedRating,
        comment: ratingComment.trim() || undefined,
      });
      const updatedSummary = await ratingsService.getSummary(creatorId);
      setRatingSummary(updatedSummary);
      setShowRatingModal(false);
      setSelectedRating(0);
      setRatingComment('');
      Alert.alert('Thanks!', 'Your rating has been submitted.');
    } catch (error: any) {
      const errorCode = error?.body?.code || error?.body?.error?.code;
      if (error?.status === 403 && errorCode === 'NOT_ELIGIBLE') {
        console.warn('ℹ️ Rating blocked: NOT_ELIGIBLE');
        Alert.alert('Not Eligible Yet', 'Ratings unlock after a completed paid interaction.');
      } else {
        console.error('❌ Failed to submit rating:', error);
        Alert.alert('Rating Failed', error?.message || 'Please try again.');
      }
    } finally {
      setSubmittingRating(false);
    }
  };

  const loadUserPosts = async (page: number = 1) => {
    if (!creatorId) return;

    try {
      setLoadingPosts(true);
      console.log(`📡 CreatorProfileScreen: Loading posts for creator ${creatorId}, page ${page}`);
      const { posts: newPosts, hasMore } = await feedService.getUserPosts(creatorId, page, 10);

      console.log(`✅ CreatorProfileScreen: Loaded ${newPosts.length} posts`);
      if (newPosts.length > 0) {
        newPosts.forEach((post, index) => {
          console.log(`📝 Post ${index + 1}:`, {
            id: post.id,
            content: post.content || '(empty)',
            contentLength: post.content?.length || 0,
            author: post.author.display_name,
            hasRepostedFrom: !!newPosts[0].reposted_from,
            reposted_from_id: post.reposted_from_id,
            reposted_from_content: post.reposted_from?.content?.substring(0, 30),
          });
        });
      }

      if (page === 1) {
        setPosts(newPosts);
      } else {
        setPosts(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          const unique = newPosts.filter(p => !existingIds.has(p.id));
          return [...prev, ...unique];
        });
      }

      setHasMorePosts(hasMore);
      setPostsPage(page);
    } catch (error) {
      console.error('❌ Error loading user posts:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  const handleLoadMorePosts = () => {
    if (!loadingPosts && hasMorePosts) {
      loadUserPosts(postsPage + 1);
    }
  };

  const handleTipFromPost = (authorId: string, authorName: string) => {
    // If tipping the profile owner, use their info, otherwise use the post author
    setShowTipModal(true);
  };

  const loadPhotoPosts = async (page: number = 1) => {
    if (!creatorId) return;
    try {
      setLoadingPhotos(true);
      const { posts: newPhotos, hasMore } = await feedService.getPhotoPostsByUser(creatorId, page, 30);
      if (page === 1) {
        setPhotoPosts(newPhotos);
      } else {
        setPhotoPosts(prev => {
          const existingIds = new Set(prev.map(p => p.id));
          return [...prev, ...newPhotos.filter(p => !existingIds.has(p.id))];
        });
      }
      setHasMorePhotos(hasMore);
      setPhotosPage(page);
    } catch (error) {
      console.error('❌ Error loading photo posts:', error);
    } finally {
      setLoadingPhotos(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([
      loadCreatorProfile(),
      loadCreatorTracks(),
      loadAlbums(),
      checkFollowStatus(),
      checkConnectionStatus(),
      checkMembershipStatus(),
      loadBookingStatus(),
      loadCreatorAvailability(),
      loadUserPosts(1),
      loadPhotoPosts(1),
    ]);
    setRefreshing(false);
  };

  const loadBookingStatus = async () => {
    try {
      console.log('📊 Loading booking status for creator:', creatorId);
      const status = await getBookingStatus(creatorId);
      setBookingStatus(status);
      console.log('✅ Booking status loaded:', status);
    } catch (error) {
      console.error('❌ Error loading booking status:', error);
    }
  };

  const loadCreatorAvailability = async () => {
    try {
      console.log('📅 Loading creator availability:', creatorId);
      const { data, error } = await supabase
        .from('creator_availability')
        .select('*')
        .eq('creator_id', creatorId)
        .eq('is_available', true)
        .gte('end_date', new Date().toISOString())
        .order('start_date', { ascending: true })
        .limit(5);

      if (error) {
        console.log('⚠️ Error loading availability (table may not exist):', error.message);
        setAvailability([]);
        return;
      }

      setAvailability(data || []);
      console.log('✅ Creator availability loaded:', data?.length || 0);
    } catch (error) {
      console.error('❌ Error loading creator availability:', error);
      setAvailability([]);
    }
  };

  const handleChangeBannerImage = async () => {
    if (!user?.id || !session) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'We need camera roll permissions to update your cover photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [3, 1],
        quality: 0.85,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        setBannerUploading(true);
        const fileExt = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
        const mimeType: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
        const uploadResult = await uploadImage(user.id, {
          uri: asset.uri,
          name: `banner_${Date.now()}.${fileExt}`,
          type: mimeType[fileExt] || 'image/jpeg',
        }, 'cover-art');
        if (!uploadResult.success || !uploadResult.data?.url) {
          throw new Error(uploadResult.error?.message || 'Upload failed');
        }
        const bannerUrl = uploadResult.data.url;
        const { error: dbError } = await supabase
          .from('profiles')
          .update({ banner_url: bannerUrl })
          .eq('id', user.id);
        if (dbError) throw dbError;
        setCreator(prev => prev ? { ...prev, banner_url: bannerUrl } : null);
        showToast('Cover photo updated', 'success', 2500);
      }
    } catch (error: any) {
      console.error('❌ Error updating cover photo:', error);
      Alert.alert('Error', error.message || 'Failed to update cover photo');
    } finally {
      setBannerUploading(false);
    }
  };

  const handleCollaborationRequest = (availabilitySlot?: CreatorAvailability) => {
    if (!user?.id) {
      Alert.alert('Login Required', 'Please log in to send collaboration requests');
      return;
    }

    if (user.id === creatorId) {
      Alert.alert('Invalid Action', 'You cannot send a collaboration request to yourself');
      return;
    }

    setSelectedAvailabilitySlot(availabilitySlot || null);
    handleCollabTooltipDismiss();
    setShowCollabModal(true);
  };

  const formatNumber = (num?: number | null) => {
    if (!num || num === 0) return '0';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const formatCurrency = (amount?: number | null) => {
    if (!amount || amount === 0) {
      return '£0.00';
    }
    const normalized = amount / 100;
    return `£${normalized.toFixed(2)}`;
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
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
            <Text style={[styles.loadingText, { color: theme.colors.text }]}>Loading profile...</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (!creator) {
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
            <Ionicons name="person-outline" size={64} color={theme.colors.textSecondary} />
            <Text style={[styles.errorText, { color: theme.colors.text }]}>Creator not found</Text>
            <BackButton
              label="Go Back"
              style={{ marginTop: 16 }}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Return to previous screen"
            />
          </View>
        </SafeAreaView>
      </View>
    );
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
        <View style={[styles.header, { backgroundColor: 'transparent', borderBottomColor: 'transparent' }]}>
        <BackButton style={[styles.headerButton, { borderWidth: 0 }]} onPress={() => navigation.goBack()} />
        <View style={styles.headerTitleRow}>
          <Text style={[styles.headerTitle, { color: theme.colors.text }]}>{creator.display_name}</Text>
          {creator.is_verified && <VerifiedBadge size={14} />}
          <InstitutionBadge institution={creator.institution_badge} size={16} />
        </View>
        {isOwnProfile ? (
          <View style={styles.headerActionsRow}>
            <TouchableOpacity style={styles.headerButton} onPress={() => setShowQRModal(true)}>
              <Ionicons name="qr-code-outline" size={22} color={theme.colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerButton} onPress={() => {
              if (creator.username) deepLinkingService.shareProfile(creatorId, creator.display_name || creator.username);
            }}>
              <Ionicons name="share-outline" size={22} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.headerActionsRow}>
            <TouchableOpacity style={styles.headerButton} onPress={() => {
              if (creator.username) deepLinkingService.shareProfile(creatorId, creator.display_name || creator.username);
            }}>
              <Ionicons name="share-outline" size={24} color={theme.colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerButton} onPress={() => setShowProfileMenu(true)}>
              <Ionicons name="ellipsis-vertical" size={24} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        )}
      </View>
      
      <ScrollView 
        style={styles.scrollView}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={styles.profileSection}>
          {/* Banner — edge to edge, tinted with creator's branding primary color */}
          <View style={styles.bannerContainer}>
            {creator.banner_url ? (
              <>
                <Image source={{ uri: creator.banner_url }} style={styles.bannerImage} />
                {/* Subtle branding tint — only when creator has explicitly set colors */}
                {branding.primary_color ? (
                  <LinearGradient
                    colors={[
                      branding.primary_color + '44',
                      'transparent',
                      (branding.accent_color || branding.primary_color) + '22',
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                  />
                ) : null}
              </>
            ) : branding.primary_color ? (
              <LinearGradient
                colors={[
                  branding.primary_color,
                  (branding.accent_color || branding.primary_color) + 'CC',
                  (branding.secondary_color || '#1F2937') + '99',
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.bannerPlaceholder}
              />
            ) : (
              <LinearGradient
                colors={['#1e0a4e', '#7C3AED', '#2d1b69']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.bannerPlaceholder}
              />
            )}
            {/* Bottom-to-top dark fade — blends cover photo into the profile content below */}
            {creator.banner_url ? (
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.45)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFillObject}
                pointerEvents="none"
              />
            ) : null}
            {/* Custom logo — glassmorphic pill container */}
            {branding.custom_logo_url ? (
              <View
                style={[
                  styles.brandingLogoContainer,
                  branding.custom_logo_position === 'top-right' && { right: 12, left: undefined },
                  branding.custom_logo_position === 'bottom-left' && { bottom: 12, top: undefined },
                  branding.custom_logo_position === 'bottom-right' && { bottom: 12, right: 12, top: undefined, left: undefined },
                ]}
              >
                <Image
                  source={{ uri: branding.custom_logo_url }}
                  style={styles.brandingLogoImage}
                  resizeMode="contain"
                />
              </View>
            ) : null}
            {/* "Powered by SoundBridge" watermark badge */}
            {branding.show_powered_by === true && (
              <View style={styles.poweredByBadge}>
                <Text style={styles.poweredByBadgeText}>♪ SoundBridge</Text>
              </View>
            )}
          </View>

          {/* Cover photo edit button — own profile only, sits at bottom-right of banner */}
          {isOwnProfile && (
            <TouchableOpacity
              style={styles.bannerEditBtn}
              onPress={handleChangeBannerImage}
              disabled={bannerUploading}
              activeOpacity={0.75}
            >
              {bannerUploading ? (
                <ActivityIndicator size="small" color="rgba(255,255,255,0.9)" />
              ) : (
                <Ionicons name="pencil" size={15} color="rgba(255,255,255,0.9)" />
              )}
            </TouchableOpacity>
          )}

          {/* Fan page icon — own profile only, overlays banner top-right */}
          {isOwnProfile && isCreator(creator) && creator?.username ? (
            <TouchableOpacity
              style={styles.fanPageIconBtn}
              onPress={() => setShowFanPageModal(true)}
            >
              <Animated.View style={{ transform: [{ scale: fanIconScale }] }}>
                <Ionicons name="people" size={17} color="rgba(255,255,255,0.92)" />
              </Animated.View>
            </TouchableOpacity>
          ) : null}

          {/* Avatar — centered, overlaps banner */}
          <View style={styles.avatarWrapper}>
            <TouchableOpacity
              onPress={() => creator.avatar_url && setShowFullScreenAvatar(true)}
              activeOpacity={creator.avatar_url ? 0.8 : 1}
            >
              {creator.is_verified ? (
                <LinearGradient
                  colors={['#9333EA', '#F59E0B']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.avatarGradientRing}
                >
                  {creator.avatar_url ? (
                    <Image source={{ uri: creator.avatar_url }} style={styles.avatarInner} />
                  ) : (
                    <View style={[styles.defaultAvatarInner, { backgroundColor: theme.colors.surface }]}>
                      <Ionicons name="person" size={44} color={theme.colors.textSecondary} />
                    </View>
                  )}
                </LinearGradient>
              ) : (branding.avatar_border_type ?? 'single') === 'gradient' ? (
                <LinearGradient
                  colors={[
                    branding.avatar_border_gradient_start || '#7C3AED',
                    branding.avatar_border_gradient_end || '#EC4899',
                  ]}
                  style={styles.avatarGradientRing}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {creator.avatar_url ? (
                    <Image source={{ uri: creator.avatar_url }} style={styles.avatarInner} />
                  ) : (
                    <View style={[styles.defaultAvatarInner, { backgroundColor: theme.colors.surface }]}>
                      <Ionicons name="person" size={44} color={theme.colors.textSecondary} />
                    </View>
                  )}
                </LinearGradient>
              ) : creator.avatar_url ? (
                <Image source={{ uri: creator.avatar_url }} style={[styles.avatar, {
                  borderColor: (branding.avatar_border_type ?? 'single') === 'none'
                    ? 'transparent'
                    : (branding.avatar_border_color || theme.colors.background),
                }]} />
              ) : (
                <View style={[styles.defaultAvatar, {
                  backgroundColor: theme.colors.surface,
                  borderColor: (branding.avatar_border_type ?? 'single') === 'none'
                    ? 'transparent'
                    : (branding.avatar_border_color || theme.colors.background),
                }]}>
                  <Ionicons name="person" size={44} color={theme.colors.textSecondary} />
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Name, headline, username — centered */}
          <View style={styles.nameSection}>
            <View style={styles.nameRow}>
              {(creator.subscription_tier === 'premium' || creator.subscription_tier === 'unlimited') && (
                <PremiumBadge tier={creator.subscription_tier} size={18} />
              )}
              <Text style={[styles.displayName, { color: theme.colors.text }]}>{creator.display_name}</Text>
              {creator.is_verified && <VerifiedBadge size={16} />}
              <InstitutionBadge institution={creator.institution_badge} size={20} />
              {creator.early_adopter && (
                <View style={[styles.earlyAdopterBadge]}>
                  <Ionicons name="rocket" size={10} color="#FFFFFF" />
                  <Text style={styles.earlyAdopterText}>Early</Text>
                </View>
              )}
              {isCreatorLive && !isOwnProfile && (
                <LiveBadge
                  size="small"
                  onPress={() =>
                    (navigation as any).navigate('LiveStreamViewer', {
                      creatorId: creator.id,
                      creatorName: creator.display_name,
                      creatorUsername: creator.username,
                      creatorAvatarUrl: creator.avatar_url,
                    })
                  }
                />
              )}
            </View>
            {creator.professional_headline && (
              <Text style={[styles.professionalHeadline, { color: theme.colors.textSecondary }]}>
                {creator.professional_headline}
              </Text>
            )}
            <Text style={[styles.username, { color: theme.colors.textSecondary }]}>@{creator.username}</Text>

            {/* Location + Genre inline */}
            {(creator.location || creator.genre) && (
              <View style={styles.metaRow}>
                {creator.location && (
                  <View style={styles.metaItem}>
                    <Ionicons name="location-outline" size={13} color={theme.colors.textSecondary} />
                    <Text style={[styles.metaText, { color: theme.colors.textSecondary }]}>{creator.location}</Text>
                  </View>
                )}
                {creator.genre && (
                  <View style={[styles.genreTag, { backgroundColor: theme.colors.primary + '20' }]}>
                    <Text style={[styles.genreText, { color: theme.colors.primary }]}>{creator.genre}</Text>
                  </View>
                )}
              </View>
            )}
          </View>


          {/* Stats row with dividers */}
          <View style={[styles.statsRow, { borderTopColor: theme.colors.border, borderBottomColor: theme.colors.border }]}>
            <TouchableOpacity style={styles.statItem} onPress={() => navigation.navigate('FollowersList' as never, { userId: creatorId } as never)}>
              <Text style={[styles.statNumber, { color: theme.colors.text }]}>{formatNumber(creator.followers_count || 0)}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Followers</Text>
            </TouchableOpacity>
            <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
            <TouchableOpacity style={styles.statItem} onPress={() => navigation.navigate('FollowingList' as never, { userId: creatorId } as never)}>
              <Text style={[styles.statNumber, { color: theme.colors.text }]}>{formatNumber((creator as any).following_count || 0)}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Following</Text>
            </TouchableOpacity>
            <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.text }]}>{formatNumber(creator.tracks_count || 0)}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Tracks</Text>
            </View>
            <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
            <View style={styles.statItem}>
              <Text style={[styles.statNumber, { color: theme.colors.text }]}>{formatNumber(creator.events_count || 0)}</Text>
              <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Events</Text>
            </View>
            {ratingSummary?.count ? (
              <>
                <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
                <View style={styles.statItem}>
                  <View style={styles.ratingStatInner}>
                    <Ionicons name="star" size={13} color={theme.colors.primary} />
                    <Text style={[styles.statNumber, { color: theme.colors.text }]}>{ratingSummary.average.toFixed(1)}</Text>
                  </View>
                  <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>{ratingSummary.count} reviews</Text>
                </View>
              </>
            ) : null}
          </View>

          {/* Bio */}
          {creator.bio && (
            <Text style={[styles.bio, { color: theme.colors.text }]}>{creator.bio}</Text>
          )}

          {/* External Links */}
          {externalLinks.length > 0 && (
            <View style={styles.portfolioSection}>
              <Text style={[styles.portfolioLabel, { color: theme.colors.textSecondary }]}>
                Portfolio
              </Text>
              <ExternalLinksDisplay links={externalLinks} />
            </View>
          )}

          {/* Action Buttons */}
          {user?.id !== creatorId && (
            <View style={styles.actionButtons}>
              {/* Row 1: Follow + Connect */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.followButton, { backgroundColor: isFollowing ? theme.colors.surface : theme.colors.primary, borderColor: theme.colors.primary }]}
                  onPress={handleFollow}
                >
                  <Text style={[styles.followButtonText, { color: isFollowing ? theme.colors.primary : '#FFFFFF' }]}>
                    {isFollowing ? 'Following' : 'Follow'}
                  </Text>
                </TouchableOpacity>

                {connectStateLoaded && connectState === 'pending_received' ? (
                  <>
                    <TouchableOpacity
                      style={[styles.followButton, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary, opacity: connectBusy ? 0.6 : 1 }]}
                      onPress={handleConnectAccept}
                      disabled={connectBusy}
                    >
                      <Text style={[styles.followButtonText, { color: '#FFFFFF' }]}>Accept</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.followButton, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, opacity: connectBusy ? 0.6 : 1 }]}
                      onPress={handleConnectDecline}
                      disabled={connectBusy}
                    >
                      <Text style={[styles.followButtonText, { color: theme.colors.textSecondary }]}>Ignore</Text>
                    </TouchableOpacity>
                  </>
                ) : connectStateLoaded && connectState !== 'self' ? (
                  <TouchableOpacity
                    style={[
                      styles.followButton,
                      { flexDirection: 'row', gap: 6, opacity: connectBusy ? 0.6 : 1 },
                      connectState === 'none'
                        ? { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary }
                        : { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                    ]}
                    onPress={handleConnect}
                    disabled={connectBusy || connectState === 'connected'}
                  >
                    {connectState === 'pending_sent' && (
                      <Ionicons name="time-outline" size={16} color={theme.colors.textSecondary} />
                    )}
                    {connectState === 'connected' && (
                      <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} />
                    )}
                    <Text
                      style={[
                        styles.followButtonText,
                        { color: connectState === 'none' ? theme.colors.primary : connectState === 'connected' ? theme.colors.primary : theme.colors.textSecondary },
                      ]}
                    >
                      {connectState === 'none' ? 'Connect' : connectState === 'pending_sent' ? 'Pending' : 'Connected'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* Row 2: Message + Rate + Tip */}
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.iconActionBtn, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  onPress={() => {
                    if (!user?.id) { Alert.alert('Login Required', 'Please log in to send messages'); return; }
                    const sortedIds = [user.id, creatorId].sort();
                    navigation.navigate('Chat' as never, {
                      conversationId: `${sortedIds[0]}_${sortedIds[1]}`,
                      otherUser: { id: creatorId, username: creator?.username || 'user', display_name: creator?.display_name || 'User', avatar_url: creator?.avatar_url || null, role: creator?.role || 'creator' },
                    } as never);
                  }}
                >
                  <Ionicons name="chatbubble-outline" size={18} color={theme.colors.text} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconActionBtn, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  onPress={() => setShowRatingModal(true)}
                >
                  <Ionicons name="star-outline" size={18} color={theme.colors.text} />
                </TouchableOpacity>
                {isCreator(creator) && (
                  <TouchableOpacity
                    style={[styles.iconActionBtn, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                    onPress={() => setShowTipModal(true)}
                  >
                    <Ionicons name="heart-outline" size={18} color={theme.colors.text} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Join Community button — full width, only for creator profiles */}
              {isCreator(creator) && (
                <TouchableOpacity
                  style={[
                    styles.joinCommunityBtn,
                    {
                      backgroundColor: isCommunityMember ? theme.colors.primary + '18' : 'transparent',
                      borderColor: theme.colors.primary,
                    },
                  ]}
                  onPress={isCommunityMember ? handleLeaveCommunity : () => handleJoinCommunity('manual')}
                >
                  {isCommunityMember && (
                    <Ionicons name="checkmark-circle" size={16} color={theme.colors.primary} />
                  )}
                  <Text style={[styles.joinCommunityBtnText, { color: theme.colors.primary }]}>
                    {isCommunityMember ? 'Community Member' : 'Join Community'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Collaborate button — full width, only if available */}
              <TouchableOpacity
                style={[
                  styles.collabFullBtn,
                  {
                    backgroundColor: canRequestCollaboration ? theme.colors.primary + '18' : theme.colors.surface,
                    borderColor: canRequestCollaboration ? theme.colors.primary : theme.colors.border,
                    opacity: canRequestCollaboration ? 1 : 0.5,
                  }
                ]}
                onPress={() => handleCollaborationRequest()}
                disabled={!canRequestCollaboration}
              >
                <Ionicons name="people-outline" size={16} color={canRequestCollaboration ? theme.colors.primary : theme.colors.textSecondary} />
                <Text style={[styles.collabFullBtnText, { color: canRequestCollaboration ? theme.colors.primary : theme.colors.textSecondary }]}>
                  {canRequestCollaboration ? 'Request Collaboration' : 'Not accepting collaborations'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Event Poll Nudge — own profile, 25+ interested listeners, no active poll */}
          {isOwnProfile && pollNudgeCount >= 25 && !hasActivePoll && (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('EventPollSetup' as never, { interestedCount: pollNudgeCount } as never)}
              style={[styles.pollNudgeCard]}
            >
              <LinearGradient
                colors={['#6D28D9', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.pollNudgeGradient}
              >
                <View style={styles.pollNudgeLeft}>
                  <Ionicons name="radio-outline" size={22} color="#fff" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pollNudgeTitle}>
                      {pollNudgeCount} listeners want you live
                    </Text>
                    <Text style={styles.pollNudgeSub}>
                      Ask them when and where — tap to send a date poll
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Available Time Slots */}
          {availability.length > 0 && (
            <View style={styles.availabilitySection}>
              <Text style={[styles.availabilityTitle, { color: theme.colors.text }]}>Available Time Slots</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.availabilityScroll}>
                {availability.map((slot) => (
                  <TouchableOpacity
                    key={slot.id}
                    style={[styles.availabilitySlot, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}
                    onPress={() => handleCollaborationRequest(slot)}
                  >
                    <Text style={[styles.slotDate, { color: theme.colors.text }]}>
                      {collaborationUtils.formatDate(slot.start_date)}
                    </Text>
                    <Text style={[styles.slotTime, { color: theme.colors.textSecondary }]}>
                      {collaborationUtils.formatTime(slot.start_date)} - {collaborationUtils.formatTime(slot.end_date)}
                    </Text>
                    {slot.notes && (
                      <Text style={[styles.slotNotes, { color: theme.colors.textSecondary }]} numberOfLines={2}>
                        {slot.notes}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Tabs */}
        <View style={[styles.tabsContainer, { borderBottomColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'drops' && styles.activeTab,
              activeTab === 'drops' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('drops')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'drops' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              Drops
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'tracks' && styles.activeTab,
              activeTab === 'tracks' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('tracks')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'tracks' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              Tracks
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'albums' && styles.activeTab,
              activeTab === 'albums' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('albums')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'albums' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              Albums
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'events' && styles.activeTab,
              activeTab === 'events' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('events')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'events' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              Events
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'photos' && styles.activeTab,
              activeTab === 'photos' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('photos')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'photos' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              Portfolio
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'about' && styles.activeTab,
              activeTab === 'about' && { borderBottomColor: theme.colors.primary }
            ]}
            onPress={() => setActiveTab('about')}
          >
            <Text style={[
              styles.tabText,
              { color: activeTab === 'about' ? theme.colors.primary : theme.colors.textSecondary }
            ]}>
              About
            </Text>
          </TouchableOpacity>
        </View>

        {/* Drops Tab - Posts */}
        {activeTab === 'drops' && (
          <View style={styles.tabContent}>
            {loadingPosts && posts.length === 0 ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>Loading posts...</Text>
              </View>
            ) : posts.length > 0 ? (
              <FlatList
                data={posts}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <PostCard
                    post={item}
                    onPress={() => {}}
                    onReactionPress={() => {}}
                    onCommentPress={() => {}}
                    onShare={(post) => deepLinkingService.sharePost(post.id, post.content?.substring(0, 100))}
                    onTip={handleTipFromPost}
                  />
                )}
                onEndReached={handleLoadMorePosts}
                onEndReachedThreshold={0.5}
                ListFooterComponent={
                  loadingPosts && posts.length > 0 ? (
                    <ActivityIndicator size="small" color={theme.colors.primary} style={{ padding: 20 }} />
                  ) : null
                }
                scrollEnabled={false}
                nestedScrollEnabled
              />
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="newspaper-outline" size={64} color={theme.colors.textSecondary} />
                <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                  No posts yet
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Tracks Tab */}
        {activeTab === 'tracks' && (
        <View style={styles.tracksSection}>
          <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>Tracks</Text>
          
          {tracks.length > 0 ? (
            tracks.map((track) => (
              <TouchableOpacity
                key={track.id}
                style={[styles.trackItem, { backgroundColor: theme.colors.surface, borderBottomColor: theme.colors.border }]}
                onPress={() => handleTrackPress(track)}
              >
                <View style={[styles.trackCover, { backgroundColor: theme.colors.card }]}>
                  {track.cover_art_url ? (
                    <Image source={{ uri: track.cover_art_url }} style={styles.trackImage} />
                  ) : (
                    <Ionicons name="musical-notes" size={20} color={theme.colors.textSecondary} />
                  )}
                </View>

              <View style={styles.trackInfo}>
                  <Text style={[styles.trackTitle, { color: theme.colors.text }]} numberOfLines={1}>
                    {track.title}
                  </Text>
                  {trackSoundTags.get(track.id) && (
                    <View style={styles.soundDivisionBadge}>
                      <Image source={require('../../assets/images/NSO_GOLD.png')} style={styles.soundDivisionBadgeIcon} resizeMode="contain" />
                      <Text style={styles.soundDivisionBadgeText} numberOfLines={1}>
                        {trackSoundTags.get(track.id)!.movementName} · {trackSoundTags.get(track.id)!.divisionNames.join(', ')}
                      </Text>
                    </View>
                  )}
                <View style={styles.trackStats}>
                    <Ionicons name="play" size={12} color={theme.colors.textSecondary} />
                    <Text style={[styles.trackStatText, { color: theme.colors.textSecondary }]}>
                      {formatNumber(track.play_count || 0)}
                  </Text>
                    <Ionicons name="heart" size={12} color={theme.colors.textSecondary} style={{ marginLeft: 8 }} />
                    <Text style={[styles.trackStatText, { color: theme.colors.textSecondary }]}>
                      {formatNumber(track.likes_count || 0)}
                  </Text>
                </View>
              </View>

              <View style={styles.trackActions}>
                {track.is_paid && track.price ? (
                  <View style={[styles.priceBadge, { backgroundColor: theme.colors.primary + '20', borderColor: theme.colors.primary + '40' }]}>
                    <Text style={[styles.priceBadgeText, { color: theme.colors.primary }]}>
                      {track.currency === 'GBP' ? '£' : track.currency === 'EUR' ? '€' : '$'}{Number(track.price).toFixed(2)}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.trackDuration, { color: theme.colors.textSecondary }]}>
                    {formatDuration(track.duration)}
                  </Text>
                )}
                <TouchableOpacity
                    style={[styles.playButton, { backgroundColor: theme.colors.primary + '20' }]}
                    onPress={() => handleTrackPress(track)}
                  >
                    <Ionicons name="play" size={16} color={theme.colors.primary} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyTracks}>
              <Ionicons name="musical-notes-outline" size={48} color={theme.colors.textSecondary} />
              <Text style={[styles.emptyText, { color: theme.colors.textSecondary }]}>No tracks yet</Text>
            </View>
          )}
        </View>
        )}

        {/* Albums Tab */}
        {activeTab === 'albums' && (
          <View style={styles.tabContent}>
            {loadingAlbums ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>Loading albums...</Text>
              </View>
            ) : albums.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 12 }}>
                {albums.map((album) => (
                  <TouchableOpacity
                    key={album.id}
                    style={{ width: '46%', borderRadius: 12, overflow: 'hidden', backgroundColor: theme.colors.surface }}
                    onPress={() => (navigation as any).navigate('AlbumDetails', { albumId: album.id })}
                  >
                    <View style={{ width: '100%', aspectRatio: 1, backgroundColor: theme.colors.card }}>
                      {album.cover_image_url ? (
                        <Image source={{ uri: album.cover_image_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                      ) : (
                        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                          <Ionicons name="disc-outline" size={40} color={theme.colors.textSecondary} />
                        </View>
                      )}
                    </View>
                    <View style={{ padding: 8 }}>
                      <Text style={[{ fontWeight: '600', fontSize: 13 }, { color: theme.colors.text }]} numberOfLines={1}>
                        {album.title}
                      </Text>
                      <Text style={[{ fontSize: 11, marginTop: 2 }, { color: theme.colors.textSecondary }]}>
                        {album.tracks_count ?? 0} tracks
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="disc-outline" size={64} color={theme.colors.textSecondary} />
                <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                  No albums yet
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Events Tab */}
        {activeTab === 'events' && (
          <View style={styles.tabContent}>
            {loadingCreatorEvents ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={[styles.loadingText, { color: theme.colors.textSecondary }]}>Loading events...</Text>
              </View>
            ) : creatorEvents.length > 0 ? (
              <View style={{ padding: 12, gap: 12 }}>
                {creatorEvents.map((ev) => {
                  const price = ev.price_gbp ? `£${ev.price_gbp}` : ev.price_ngn ? `₦${ev.price_ngn}` : null;
                  return (
                    <TouchableOpacity
                      key={ev.id}
                      style={{ flexDirection: 'row', borderRadius: 12, overflow: 'hidden', backgroundColor: theme.colors.surface }}
                      onPress={() => (navigation as any).navigate('EventDetails', { eventId: ev.id })}
                    >
                      <View style={{ width: 84, height: 84, backgroundColor: theme.colors.card }}>
                        {ev.image_url ? (
                          <Image source={{ uri: ev.image_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                        ) : (
                          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                            <Ionicons name="calendar-outline" size={28} color={theme.colors.textSecondary} />
                          </View>
                        )}
                      </View>
                      <View style={{ flex: 1, padding: 10, justifyContent: 'center' }}>
                        <Text style={[{ fontWeight: '600', fontSize: 14 }, { color: theme.colors.text }]} numberOfLines={1}>
                          {ev.title}
                        </Text>
                        <Text style={[{ fontSize: 12, marginTop: 3 }, { color: theme.colors.primary }]}>
                          {new Date(ev.event_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </Text>
                        <Text style={[{ fontSize: 12, marginTop: 2 }, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                          {ev.venue || ev.location}
                        </Text>
                        <Text style={[{ fontSize: 11, marginTop: 4, fontWeight: '600' }, { color: theme.colors.textSecondary }]}>
                          {ev.is_free || !price ? 'Free' : price}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Ionicons name="calendar-outline" size={64} color={theme.colors.textSecondary} />
                <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                  No events yet
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Photos Tab */}
        {activeTab === 'photos' && (() => {
          const SW = Dimensions.get('window').width;
          const GAP = 1;
          const TILE = Math.floor((SW - GAP * 2) / 3);

          return (
            <View>
              {/* + button top-right, own profile only */}
              {isOwnProfile && (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingVertical: 10 }}>
                  <TouchableOpacity
                    onPress={async () => { const ok = await requestAgreement(); if (ok) setShowPhotoEditor(true); }}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel="Add portfolio content"
                  >
                    <Ionicons name="add-circle-outline" size={26} color={theme.colors.primary} />
                  </TouchableOpacity>
                </View>
              )}

              {loadingPhotos && photoPosts.length === 0 ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={theme.colors.primary} />
                </View>
              ) : photoPosts.length > 0 ? (
                <FlatList
                  data={photoPosts}
                  numColumns={3}
                  keyExtractor={(item) => item.id}
                  columnWrapperStyle={{ gap: GAP }}
                  ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
                  renderItem={({ item }) => {
                    const thumb = item.image_url || item.image_urls?.[0];
                    return (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          setSelectedPhoto(item);
                          setShowPhotoViewer(true);
                        }}
                        style={{ width: TILE, height: TILE }}
                      >
                        {thumb ? (
                          <Image
                            source={{ uri: thumb }}
                            style={{ width: '100%', height: '100%' }}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={{ flex: 1, backgroundColor: theme.colors.surface, justifyContent: 'center', alignItems: 'center' }}>
                            <Ionicons name="image-outline" size={24} color={theme.colors.textSecondary} />
                          </View>
                        )}
                        {item.image_urls && item.image_urls.length > 1 && (
                          <View style={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 4, padding: 2 }}>
                            <Ionicons name="copy-outline" size={11} color="#fff" />
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  }}
                  onEndReached={() => { if (!loadingPhotos && hasMorePhotos) loadPhotoPosts(photosPage + 1); }}
                  onEndReachedThreshold={0.5}
                  ListFooterComponent={
                    loadingPhotos && photoPosts.length > 0
                      ? <ActivityIndicator size="small" color={theme.colors.primary} style={{ padding: 16 }} />
                      : null
                  }
                  scrollEnabled={false}
                  nestedScrollEnabled
                />
              ) : (
                <View style={styles.emptyState}>
                  <Ionicons name="images-outline" size={64} color={theme.colors.textSecondary} />
                  <Text style={[styles.emptyStateText, { color: theme.colors.textSecondary }]}>
                    No photos yet
                  </Text>
                  {!isOwnProfile && (
                    <Text style={[styles.emptyStateSubText, { color: theme.colors.textSecondary }]}>
                      This creator hasn't added any portfolio content yet
                    </Text>
                  )}
                </View>
              )}
            </View>
          );
        })()}

        {/* About Tab */}
        {activeTab === 'about' && (
          <View style={styles.aboutSection}>
            {creator.bio && (
              <View style={[styles.aboutCard, { backgroundColor: theme.colors.surface }]}>
                <Text style={[styles.aboutTitle, { color: theme.colors.text }]}>Bio</Text>
                <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>{creator.bio}</Text>
              </View>
            )}

            <View style={[styles.aboutCard, { backgroundColor: theme.colors.surface }]}>
              <Text style={[styles.aboutTitle, { color: theme.colors.text }]}>Information</Text>
              {creator.location && (
                <View style={styles.aboutRow}>
                  <Ionicons name="location-outline" size={20} color={theme.colors.textSecondary} />
                  <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>{creator.location}</Text>
                </View>
              )}
              {creator.genre && (
                <View style={styles.aboutRow}>
                  <Ionicons name="musical-note-outline" size={20} color={theme.colors.textSecondary} />
                  <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>{creator.genre}</Text>
                </View>
              )}
              <View style={styles.aboutRow}>
                <Ionicons name="calendar-outline" size={20} color={theme.colors.textSecondary} />
                <Text style={[styles.aboutText, { color: theme.colors.textSecondary }]}>
                  Joined {new Date(creator.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                </Text>
              </View>
            </View>

            {creatorInstruments.length > 0 && (
              <View style={[styles.aboutCard, { backgroundColor: theme.colors.surface }]}>
                <View style={styles.aboutRow}>
                  <Ionicons name="musical-notes-outline" size={18} color={theme.colors.primary} />
                  <Text style={[styles.aboutTitle, { color: theme.colors.text, marginBottom: 0, marginLeft: 6 }]}>Instruments</Text>
                </View>
                <View style={styles.chipRow}>
                  {creatorInstruments.map((inst) => (
                    <View key={inst} style={[styles.chip, { backgroundColor: theme.colors.primary + '20', borderColor: theme.colors.primary + '50' }]}>
                      <Text style={[styles.chipText, { color: theme.colors.primary }]}>{inst}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {creatorSkills.length > 0 && (
              <View style={[styles.aboutCard, { backgroundColor: theme.colors.surface }]}>
                <View style={styles.aboutRow}>
                  <Ionicons name="star-outline" size={18} color={theme.colors.primary} />
                  <Text style={[styles.aboutTitle, { color: theme.colors.text, marginBottom: 0, marginLeft: 6 }]}>Skills</Text>
                </View>
                <View style={styles.chipRow}>
                  {creatorSkills.map((skill) => (
                    <View key={skill} style={[styles.chip, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
                      <Text style={[styles.chipText, { color: theme.colors.text }]}>{skill}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {creatorExperience.length > 0 && (
              <View style={[styles.aboutCard, { backgroundColor: theme.colors.surface }]}>
                <View style={[styles.aboutRow, { marginBottom: 12 }]}>
                  <Ionicons name="briefcase-outline" size={18} color={theme.colors.primary} />
                  <Text style={[styles.aboutTitle, { color: theme.colors.text, marginBottom: 0, marginLeft: 6 }]}>Experience</Text>
                </View>
                {creatorExperience.map((exp, index) => (
                  <View key={exp.id} style={[styles.experienceItem, index < creatorExperience.length - 1 && styles.experienceItemBorder, { borderColor: theme.colors.border }]}>
                    <Text style={[styles.experienceTitle, { color: theme.colors.text }]}>{exp.title}</Text>
                    {exp.company && (
                      <Text style={[styles.experienceCompany, { color: theme.colors.primary }]}>{exp.company}</Text>
                    )}
                    {(exp.start_date || exp.is_current) && (
                      <Text style={[styles.experienceDates, { color: theme.colors.textSecondary }]}>
                        {exp.start_date ? new Date(exp.start_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : ''}
                        {exp.is_current ? ' · Present' : exp.end_date ? ` · ${new Date(exp.end_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : ''}
                      </Text>
                    )}
                    {exp.description && (
                      <Text style={[styles.experienceDesc, { color: theme.colors.textSecondary }]}>{exp.description}</Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Rating Modal */}
      <Modal visible={showRatingModal} animationType="fade" transparent>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.ratingOverlay}>
            <View style={[styles.ratingModal, { backgroundColor: theme.colors.card, borderColor: theme.colors.border }]}>
            <Text style={[styles.ratingTitle, { color: theme.colors.text }]}>Rate this creator</Text>
            <Text style={[styles.ratingSubtitle, { color: theme.colors.textSecondary }]}>
              Share your experience to help others
            </Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity key={star} onPress={() => setSelectedRating(star)}>
                  <Ionicons
                    name={selectedRating >= star ? 'star' : 'star-outline'}
                    size={28}
                    color={selectedRating >= star ? theme.colors.primary : theme.colors.textSecondary}
                    style={styles.starIcon}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={[
                styles.ratingInput,
                { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border },
              ]}
              placeholder="Optional comment"
              placeholderTextColor={theme.colors.textSecondary}
              multiline
              value={ratingComment}
              onChangeText={setRatingComment}
            />

            <View style={styles.ratingActions}>
              <TouchableOpacity style={styles.ratingCancel} onPress={() => setShowRatingModal(false)}>
                <Text style={[styles.ratingCancelText, { color: theme.colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.ratingSubmit,
                  { backgroundColor: selectedRating ? theme.colors.primary : theme.colors.primary + '60' },
                ]}
                onPress={handleSubmitRating}
                disabled={!selectedRating || submittingRating}
              >
                {submittingRating ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.ratingSubmitText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Tip Modal */}
      <TipModal
        visible={showTipModal}
        creatorId={creatorId}
        creatorName={creator?.display_name || 'Creator'}
        onClose={() => setShowTipModal(false)}
        onTipSuccess={handleTipSuccess}
      />

      <CollaborationRequestForm
        visible={showCollabModal}
        onClose={() => setShowCollabModal(false)}
        creatorId={creatorId}
        creatorName={creator?.display_name || 'Creator'}
        availabilitySlot={selectedAvailabilitySlot || undefined}
      />

      <FirstTimeTooltip
        visible={showTipTooltip}
        title="Support artists directly"
        description="Tip artists directly. 100% goes to the creator."
        actions={[
          {
            label: 'Show me',
            onPress: handleTipTooltipShow,
            variant: 'primary',
          },
          {
            label: 'Maybe later',
            onPress: handleTipTooltipDismiss,
          },
        ]}
        style={{ alignSelf: 'stretch', marginHorizontal: 16 }}
      />

      <FirstTimeTooltip
        visible={showCollabTooltip}
        title="Collaborate without the guesswork"
        description="Connect with artists professionally. No more lost DMs — guaranteed visibility."
        actions={[
          {
            label: 'Got it',
            onPress: handleCollabTooltipDismiss,
            variant: 'primary',
          },
        ]}
        style={{ alignSelf: 'stretch', marginHorizontal: 16 }}
      />

      {/* Notification Preferences Modal */}
      <Modal
        visible={showNotifPrefsModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowNotifPrefsModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: theme.colors.card }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.colors.border }]}>
              <Text style={[styles.modalTitle, { color: theme.colors.text }]}>
                Notification Preferences
              </Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowNotifPrefsModal(false)}
              >
                <Ionicons name="close" size={24} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContent}>
              <Text style={[styles.modalDescription, { color: theme.colors.textSecondary }]}>
                Choose what notifications you'd like to receive from {creator?.display_name || 'this creator'}:
              </Text>

              <View style={[styles.notifPrefItem, { borderBottomColor: theme.colors.border }]}>
                <View style={styles.notifPrefLeft}>
                  <Ionicons name="musical-notes" size={24} color="#4ECDC4" />
                  <View style={styles.notifPrefText}>
                    <Text style={[styles.notifPrefTitle, { color: theme.colors.text }]}>
                      Music Uploads
                    </Text>
                    <Text style={[styles.notifPrefSubtitle, { color: theme.colors.textSecondary }]}>
                      New tracks and albums
                    </Text>
                  </View>
                </View>
                <Switch
                  value={notifyOnMusicUpload}
                  onValueChange={setNotifyOnMusicUpload}
                  trackColor={{ false: '#767577', true: '#4ECDC4' }}
                  thumbColor={notifyOnMusicUpload ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={[styles.notifPrefItem, { borderBottomColor: theme.colors.border }]}>
                <View style={styles.notifPrefLeft}>
                  <Ionicons name="calendar" size={24} color="#FFD700" />
                  <View style={styles.notifPrefText}>
                    <Text style={[styles.notifPrefTitle, { color: theme.colors.text }]}>
                      Event Posts
                    </Text>
                    <Text style={[styles.notifPrefSubtitle, { color: theme.colors.textSecondary }]}>
                      New events and concerts (Recommended)
                    </Text>
                  </View>
                </View>
                <Switch
                  value={notifyOnEventPost}
                  onValueChange={setNotifyOnEventPost}
                  trackColor={{ false: '#767577', true: '#4ECDC4' }}
                  thumbColor={notifyOnEventPost ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={[styles.notifPrefItem, { borderBottomColor: theme.colors.border }]}>
                <View style={styles.notifPrefLeft}>
                  <Ionicons name="mic" size={24} color="#FF6B6B" />
                  <View style={styles.notifPrefText}>
                    <Text style={[styles.notifPrefTitle, { color: theme.colors.text }]}>
                      Podcast Uploads
                    </Text>
                    <Text style={[styles.notifPrefSubtitle, { color: theme.colors.textSecondary }]}>
                      New podcast episodes
                    </Text>
                  </View>
                </View>
                <Switch
                  value={notifyOnPodcastUpload}
                  onValueChange={setNotifyOnPodcastUpload}
                  trackColor={{ false: '#767577', true: '#4ECDC4' }}
                  thumbColor={notifyOnPodcastUpload ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={[styles.notifPrefItem, { borderBottomWidth: 0 }]}>
                <View style={styles.notifPrefLeft}>
                  <Ionicons name="people" size={24} color="#9B59B6" />
                  <View style={styles.notifPrefText}>
                    <Text style={[styles.notifPrefTitle, { color: theme.colors.text }]}>
                      Collaboration Availability
                    </Text>
                    <Text style={[styles.notifPrefSubtitle, { color: theme.colors.textSecondary }]}>
                      When they open collaboration slots
                    </Text>
                  </View>
                </View>
                <Switch
                  value={notifyOnCollabAvailability}
                  onValueChange={setNotifyOnCollabAvailability}
                  trackColor={{ false: '#767577', true: '#4ECDC4' }}
                  thumbColor={notifyOnCollabAvailability ? '#fff' : '#f4f3f4'}
                />
              </View>

              <View style={[styles.notifNote, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <Ionicons name="information-circle" size={20} color={theme.colors.primary} />
                <Text style={[styles.notifNoteText, { color: theme.colors.textSecondary }]}>
                  You can change these preferences anytime from your notification settings.
                </Text>
              </View>
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: theme.colors.border }]}>
              <TouchableOpacity
                style={[styles.saveButton, { backgroundColor: theme.colors.primary }]}
                onPress={saveCreatorNotificationPreferences}
              >
                <Text style={styles.saveButtonText}>Save Preferences</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Full-Screen Avatar Modal */}
      <Modal
        visible={showFullScreenAvatar}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowFullScreenAvatar(false)}
      >
        <View style={styles.fullScreenAvatarContainer}>
          <TouchableOpacity
            style={styles.fullScreenAvatarOverlay}
            activeOpacity={1}
            onPress={() => setShowFullScreenAvatar(false)}
          >
            <View style={styles.fullScreenAvatarHeader}>
              <TouchableOpacity
                style={[styles.fullScreenAvatarCloseButton, { backgroundColor: 'rgba(0, 0, 0, 0.5)' }]}
                onPress={() => setShowFullScreenAvatar(false)}
              >
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.fullScreenAvatarContent}>
              {creator?.avatar_url && (
                <Image
                  source={{ uri: creator.avatar_url }}
                  style={styles.fullScreenAvatarImage}
                  resizeMode="contain"
                />
              )}
            </View>
            
            <View style={styles.fullScreenAvatarFooter}>
              <View style={styles.fullScreenNameRow}>
                <Text style={styles.fullScreenAvatarName}>{creator?.display_name}</Text>
                {creator?.is_verified && <VerifiedBadge size={16} />}
                <InstitutionBadge institution={creator?.institution_badge} size={18} />
                {creator?.early_adopter && (
                  <View style={styles.earlyAdopterBadge}>
                    <Ionicons name="rocket" size={10} color="#FFFFFF" />
                    <Text style={styles.earlyAdopterText}>Early</Text>
                  </View>
                )}
              </View>
              <Text style={styles.fullScreenAvatarUsername}>@{creator?.username}</Text>
            </View>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Profile Actions Sheet */}
      <Modal
        visible={showProfileMenu}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowProfileMenu(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setShowProfileMenu(false)}
        />
        <View style={[styles.menuSheet, { backgroundColor: theme.colors.surface }]}>
          <View style={[styles.menuHandle, { backgroundColor: theme.colors.border }]} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { setShowProfileMenu(false); setShowBlockModal(true); }}
          >
            <Ionicons name="ban-outline" size={22} color="#EF4444" />
            <Text style={[styles.menuItemText, { color: '#EF4444' }]}>
              {isBlocked ? `Unblock ${creator?.display_name}` : `Block ${creator?.display_name}`}
            </Text>
          </TouchableOpacity>
          <View style={[styles.menuDivider, { backgroundColor: theme.colors.border }]} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { setShowProfileMenu(false); setShowReportModal(true); }}
          >
            <Ionicons name="flag-outline" size={22} color={theme.colors.text} />
            <Text style={[styles.menuItemText, { color: theme.colors.text }]}>
              Report {creator?.display_name}
            </Text>
          </TouchableOpacity>
          <View style={[styles.menuDivider, { backgroundColor: theme.colors.border }]} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowProfileMenu(false)}
          >
            <Text style={[styles.menuItemText, { color: theme.colors.textSecondary }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* Block User Modal */}
      {creator && (
        <BlockUserModal
          visible={showBlockModal}
          onClose={() => setShowBlockModal(false)}
          userId={creatorId}
          userName={creator.display_name}
          userAvatar={creator.avatar_url}
          isCurrentlyBlocked={isBlocked}
          onBlocked={() => { setIsBlocked(true); setShowBlockModal(false); }}
          onUnblocked={() => { setIsBlocked(false); setShowBlockModal(false); }}
        />
      )}

      {/* Report Profile Modal */}
      {creator && (
        <ReportContentModal
          visible={showReportModal}
          contentType="profile"
          contentId={creatorId}
          contentTitle={creator.display_name}
          onReported={() => setShowReportModal(false)}
        />
      )}

      {/* QR Code Modal — own profile only */}
      {creator && isOwnProfile && (
        <QRCodeModal
          visible={showQRModal}
          onClose={() => setShowQRModal(false)}
          creatorUsername={creator.username}
          creatorName={creator.display_name}
          avatarUrl={creator.avatar_url}
        />
      )}

      {creator?.username && (
        <FanPageShareModal
          visible={showFanPageModal}
          username={creator.username}
          onClose={() => setShowFanPageModal(false)}
        />
      )}

      {/* Service Provider Prompt Modal */}
      <ServiceProviderPromptModal
        visible={showServiceProviderPrompt}
        onSetupProfile={handleSetupProfile}
        onRemindLater={handleRemindLater}
        onDontShowAgain={handleDontShowAgain}
      />

      {/* Fan Landing Welcome Prompt */}
      <Modal visible={showFanWelcome} animationType="fade" transparent statusBarTranslucent>
        <View style={styles.fanWelcomeOverlay}>
          <LinearGradient
            colors={['rgba(124,58,237,0.18)', 'rgba(167,139,250,0.10)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.fanWelcomeCard, { borderColor: 'rgba(124,58,237,0.35)' }]}
          >
            <View style={styles.fanWelcomeGlow} />
            <View style={styles.fanWelcomeBody}>
              <Text style={styles.fanWelcomeTitle}>
                You're now connected with {creator?.display_name || 'this artist'} on SoundBridge
              </Text>
              <Text style={styles.fanWelcomeSubtitle}>
                Follow them to get notified about their music and events.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.fanWelcomeFollowBtn}
              onPress={() => { setShowFanWelcome(false); if (!isFollowing) handleFollow(); }}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#7C3AED', '#A855F7']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.fanWelcomeFollowGradient}
              >
                <Ionicons name="person-add-outline" size={17} color="#FFF" />
                <Text style={styles.fanWelcomeFollowText}>
                  {isFollowing ? 'Following' : `Follow ${creator?.display_name || 'Artist'}`}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowFanWelcome(false)} style={styles.fanWelcomeDismiss}>
              <Text style={styles.fanWelcomeDismissText}>Maybe later</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </Modal>

      {/* Photo Viewer Modal */}
      <Modal
        visible={showPhotoViewer}
        animationType="slide"
        onRequestClose={() => setShowPhotoViewer(false)}
        statusBarTranslucent
      >
        <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, paddingTop: insets.top + 10, borderBottomWidth: 1, borderBottomColor: theme.colors.border }}>
            <TouchableOpacity onPress={() => setShowPhotoViewer(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Ionicons name="close" size={26} color={theme.colors.text} />
            </TouchableOpacity>
            <Text style={[styles.tabText, { color: theme.colors.text, marginLeft: 12, fontSize: 17, fontWeight: '600' }]}>Portfolio</Text>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom }}>
            {selectedPhoto && (
              <PostCard
                post={selectedPhoto}
                onPress={() => {}}
                onShare={(post) => deepLinkingService.sharePost(post.id, post.content?.substring(0, 100))}
                onTip={handleTipFromPost}
                onAuthorPress={(authorId) => {
                  setShowPhotoViewer(false);
                  if (authorId !== creatorId) {
                    (navigation as any).navigate('CreatorProfile', { creatorId: authorId });
                  }
                }}
              />
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Creator Agreement — shown once before first creative action */}
      <CreatorAgreementModal
        visible={agreementVisible}
        onAgreed={onAgreementAgreed}
        onDismiss={onAgreementDismiss}
        submitting={agreementSubmitting}
      />

      {/* Photo Post Editor */}
      <PhotoPostEditorModal
        visible={showPhotoEditor}
        onClose={() => setShowPhotoEditor(false)}
        onPosted={() => {
          setShowPhotoEditor(false);
          loadPhotoPosts(1);
        }}
      />

      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Fan landing welcome prompt
  fanWelcomeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
    paddingBottom: 32,
    paddingHorizontal: 16,
  },
  fanWelcomeCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 28,
    paddingBottom: 24,
    paddingHorizontal: 24,
  },
  fanWelcomeGlow: {
    position: 'absolute',
    top: -60,
    left: '25%',
    width: '50%',
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(124,58,237,0.22)',
  },
  fanWelcomeBody: {
    marginBottom: 24,
  },
  fanWelcomeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 8,
    lineHeight: 25,
  },
  fanWelcomeSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    lineHeight: 20,
  },
  fanWelcomeFollowBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 12,
  },
  fanWelcomeFollowGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 24,
  },
  fanWelcomeFollowText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  fanWelcomeDismiss: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  fanWelcomeDismissText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.45)',
  },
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
    ...Typography.body,
    marginTop: 16,
    fontSize: 16,
    lineHeight: 24,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: 'transparent',
  },
  errorText: {
    ...Typography.headerMedium,
    fontSize: 18,
    lineHeight: 24,
    marginTop: 16,
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headerButton: {
    padding: 8,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  menuSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
    paddingTop: 12,
  },
  menuHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 14,
  },
  menuItemText: {
    fontSize: 16,
    fontWeight: '500',
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 24,
  },
  headerTitle: {
    fontFamily: Typography.headerMedium.fontFamily,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  profileSection: {
    paddingBottom: 8,
  },
  bannerContainer: {
    width: '100%',
    height: 150,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: 150,
  },
  bannerPlaceholder: {
    width: '100%',
    height: 150,
  },
  brandingLogoContainer: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  brandingLogoImage: {
    width: 88,
    height: 32,
  },
  poweredByBadge: {
    position: 'absolute',
    bottom: 8,
    right: 10,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  poweredByBadgeText: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 9.5,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  avatarWrapper: {
    alignSelf: 'center',
    marginTop: -50,
    marginBottom: 12,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
  },
  avatarGradientRing: {
    width: 106,
    height: 106,
    borderRadius: 53,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  defaultAvatarInner: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
  },
  defaultAvatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
  },
  nameSection: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  displayName: {
    fontFamily: Typography.headerMedium.fontFamily,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  metaText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  earlyAdopterBadge: {
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 3,
    marginLeft: 4,
  },
  earlyAdopterText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700' as const,
    letterSpacing: 0.3,
  },
  professionalHeadline: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 2,
    textAlign: 'center',
  },
  username: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  pollNudgeCard: {
    marginHorizontal: 16,
    marginBottom: 14,
    borderRadius: 14,
    overflow: 'hidden',
  },
  pollNudgeGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  pollNudgeLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pollNudgeTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  pollNudgeSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  actionButtons: {
    paddingHorizontal: 16,
    marginVertical: 16,
    gap: 10,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  followButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followButtonText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  iconActionBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collabFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    gap: 8,
  },
  collabFullBtnText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  joinCommunityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    gap: 6,
  },
  joinCommunityBtnText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    fontWeight: '600',
  },
  tipButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
    minWidth: 60,
  },
  tipButtonText: {
    ...Typography.label,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  collaborationStatus: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statusText: {
    ...Typography.label,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  nextSlotText: {
    ...Typography.label,
    fontSize: 12,
    lineHeight: 16,
    marginLeft: 24,
  },
  statusActionText: {
    ...Typography.label,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    marginTop: 8,
  },
  availabilitySection: {
    marginBottom: 16,
  },
  availabilityTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  availabilityScroll: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  availabilitySlot: {
    width: 160,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 12,
  },
  slotDate: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  slotTime: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  slotNotes: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  messageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
    minWidth: 70,
  },
  messageButtonText: {
    ...Typography.label,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
    minWidth: 70,
  },
  rateButtonText: {
    ...Typography.label,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  collabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    gap: 4,
    minWidth: 90,
  },
  collabButtonText: {
    ...Typography.label,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
  },
  bio: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 12,
    paddingHorizontal: 16,
    textAlign: 'center',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  location: {
    ...Typography.label,
    fontSize: 14,
    lineHeight: 18,
    marginLeft: 4,
  },
  genreTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 16,
  },
  genreText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  portfolioSection: {
    marginBottom: 16,
  },
  portfolioLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingVertical: 16,
    marginHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 32,
  },
  ratingStatInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginBottom: 2,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 11,
    fontWeight: '300',
    letterSpacing: -0.4,
    lineHeight: 16,
  },
  tipsSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginBottom: 20,
    gap: 12,
  },
  tipsSummaryIcon: {
    padding: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(220, 38, 38, 0.08)',
  },
  tipsSummaryContent: {
    flex: 1,
  },
  tipsSummaryTitle: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  tipsSummarySubtitle: {
    ...Typography.label,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  tracksSection: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  sectionTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 16,
  },
  trackItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    marginBottom: 8,
    borderRadius: 8,
  },
  trackCover: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  trackImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  trackInfo: {
    flex: 1,
  },
  trackTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  trackStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  soundDivisionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(168,85,247,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(168,85,247,0.3)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginBottom: 4,
  },
  soundDivisionBadgeIcon: {
    width: 12,
    height: 12,
    marginRight: 4,
  },
  soundDivisionBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#a855f7',
  },
  trackStatText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginLeft: 4,
  },
  trackActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  trackDuration: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  priceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  priceBadgeText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  playButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTracks: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginTop: 16,
  },
  // Notification preferences modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  ratingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  ratingModal: {
    width: '100%',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
  },
  ratingTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  ratingSubtitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 12,
  },
  starIcon: {
    marginHorizontal: 4,
  },
  ratingInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  ratingActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  ratingCancel: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  ratingCancelText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  ratingSubmit: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  ratingSubmitText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalContent: {
    padding: 20,
  },
  modalDescription: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 24,
  },
  notifPrefItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  notifPrefLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  notifPrefText: {
    marginLeft: 12,
    flex: 1,
  },
  notifPrefTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  notifPrefSubtitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  notifNote: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 16,
    gap: 8,
  },
  notifNoteText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
    flex: 1,
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
  },
  saveButton: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#fff',
    fontFamily: Typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  // Full-Screen Avatar Modal Styles
  fullScreenAvatarContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  fullScreenAvatarOverlay: {
    flex: 1,
  },
  fullScreenAvatarHeader: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  fullScreenAvatarCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullScreenAvatarContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  fullScreenAvatarImage: {
    width: '100%',
    height: '100%',
    maxWidth: 500,
    maxHeight: 500,
  },
  fullScreenAvatarFooter: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  fullScreenAvatarName: {
    color: '#FFFFFF',
    ...Typography.headerMedium,
    fontSize: 24,
    lineHeight: 30,
    marginBottom: 4,
  },
  fullScreenNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullScreenAvatarUsername: {
    color: 'rgba(255, 255, 255, 0.7)',
    ...Typography.body,
    fontSize: 16,
    lineHeight: 22,
  },
  tabsContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginBottom: 0,
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  tabContent: {
    flex: 1,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: Typography.body.fontFamily,
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  emptyState: {
    padding: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateText: {
    fontFamily: Typography.body.fontFamily,
    marginTop: 16,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  emptyStateSubText: {
    fontFamily: Typography.body.fontFamily,
    marginTop: 8,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '300',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  aboutSection: {
    padding: 16,
  },
  aboutCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
  },
  aboutTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '300',
    letterSpacing: -0.4,
    marginBottom: 12,
  },
  aboutText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '300',
    letterSpacing: -0.4,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipText: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    fontWeight: '500',
  },
  experienceItem: {
    paddingBottom: 14,
    marginBottom: 14,
  },
  experienceItemBorder: {
    borderBottomWidth: 1,
  },
  experienceTitle: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  experienceCompany: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 2,
  },
  experienceDates: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 12,
    marginBottom: 4,
  },
  experienceDesc: {
    fontFamily: Typography.body.fontFamily,
    fontSize: 13,
    lineHeight: 20,
  },
  bannerEditBtn: {
    position: 'absolute',
    top: 106,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    zIndex: 10,
  },
  fanPageIconBtn: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    zIndex: 10,
  },
});