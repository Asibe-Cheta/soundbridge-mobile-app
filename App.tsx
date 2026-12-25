import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { View, TouchableOpacity, Text, TextInput, Image, AppState } from 'react-native';
import { useFonts, Inter_400Regular, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { BarlowCondensed_400Regular, BarlowCondensed_400Regular_Italic } from '@expo-google-fonts/barlow-condensed';
import { Cinzel_400Regular } from '@expo-google-fonts/cinzel';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { StripeProvider } from '@stripe/stripe-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
// Cache-bust for EAS Android asset pipeline retry — 2026-07-31
import { CopilotProvider, walkthroughable } from 'react-native-copilot';
import { useTheme } from './src/contexts/ThemeContext';
import GlassmorphicTabBar from './src/components/GlassmorphicTabBar';
import { useUnreadMessages } from './src/hooks/useUnreadMessages';
import GlobalSearchBar from './src/components/GlobalSearchBar';
import TourTooltip from './src/components/TourTooltip';
import NotificationBellButton from './src/components/NotificationBellButton';
import { SystemTypography as Typography } from './src/constants/Typography';

// Create walkthroughable components for tour
const WalkthroughableTouchable = walkthroughable(TouchableOpacity);

// Import screens
import SplashScreen from './src/screens/SplashScreen';
import AuthScreen from './src/screens/AuthScreen';
import CardRecoveryScreen from './src/screens/CardRecoveryScreen';
import SoundAcademySignupScreen from './src/screens/SoundAcademySignupScreen';
import AbbeyRoadSignupScreen from './src/screens/AbbeyRoadSignupScreen';
import LoudUrbanChoirPreviewScreen from './src/screens/LoudUrbanChoirPreviewScreen';
import CreatorProfileMockupScreen from './src/screens/CreatorProfileMockupScreen';
import CommunityMockupScreen from './src/screens/CommunityMockupScreen';
import HomeScreen from './src/screens/HomeScreen';
import TestFeedScreen from './src/screens/TestFeedScreen';
import DiscoverScreen from './src/screens/DiscoverScreen';
import TestUploadScreen from './src/screens/TestUploadScreen';
import MessagesScreen from './src/screens/MessagesScreen';
import NetworkScreen from './src/screens/NetworkScreen';
import ChatScreen from './src/screens/ChatScreen';
import LiveSessionsScreen from './src/screens/LiveSessionsScreen';
import LiveSessionRoomScreen from './src/screens/LiveSessionRoomScreen';
import CreateLiveSessionScreen from './src/screens/CreateLiveSessionScreen';
import RequestRoomSetupScreen from './src/screens/RequestRoomSetupScreen';
import RequestRoomDashboardScreen from './src/screens/RequestRoomDashboardScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import AudioPlayerScreen from './src/screens/AudioPlayerScreen';
import QueueViewScreen from './src/screens/QueueViewScreen';
import LyricsViewScreen from './src/screens/LyricsViewScreen';
import SongDetailScreen from './src/screens/SongDetailScreen';
import CreatorProfileScreen from './src/screens/CreatorProfileScreen';
import CreatorSetupScreen from './src/screens/CreatorSetupScreen';
import PrivacySecurityScreen from './src/screens/PrivacySecurityScreen';
import BlockedUsersScreen from './src/screens/BlockedUsersScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';
import NotificationSettingsScreen from './src/screens/NotificationSettingsScreen';
import NotificationPreferencesScreen from './src/screens/NotificationPreferencesScreen';
import NotificationInboxScreen from './src/screens/NotificationInboxScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import ThemeSettingsScreen from './src/screens/ThemeSettingsScreen';
import HelpSupportScreen from './src/screens/HelpSupportScreen';
import AboutScreen from './src/screens/AboutScreen';
import CampaignIGLiveScreen from './src/screens/CampaignIGLiveScreen';
import CampaignVideoTeaseScreen from './src/screens/CampaignVideoTeaseScreen';
import CampaignEarningReminderScreen from './src/screens/CampaignEarningReminderScreen';
import VoteScreen from './src/screens/VoteScreen';
import MinimalAudioTestScreen from './src/screens/MinimalAudioTestScreen';
import SessionDBlankScreen from './src/screens/SessionDBlankScreen';
import TermsOfServiceScreen from './src/screens/TermsOfServiceScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import PaymentMethodsScreen from './src/screens/PaymentMethodsScreen';
import RequestPayoutScreen from './src/screens/RequestPayoutScreen';
import UpgradeScreen from './src/screens/UpgradeScreen';
import BillingScreen from './src/screens/BillingScreen';
import WalletScreen from './src/screens/WalletScreen';
import TransactionHistoryScreen from './src/screens/TransactionHistoryScreen';
import WithdrawalScreen from './src/screens/WithdrawalScreen';
import WithdrawalMethodsScreen from './src/screens/WithdrawalMethodsScreen';
import AddWithdrawalMethodScreen from './src/screens/AddWithdrawalMethodScreen';
import AllCreatorsScreen from './src/screens/AllCreatorsScreen';
import TalentDiscoveryScreen from './src/screens/TalentDiscoveryScreen';
import GoLiveScreen from './src/screens/GoLiveScreen';
import LiveStreamViewerScreen from './src/screens/LiveStreamViewerScreen';
import TalentDiscoveryGenresScreen from './src/screens/TalentDiscoveryGenresScreen';
import TalentDiscoveryResultsScreen from './src/screens/TalentDiscoveryResultsScreen';
import AllEventsScreen from './src/screens/AllEventsScreen';
import AllTracksScreen from './src/screens/AllTracksScreen';
import AllAlbumsScreen from './src/screens/AllAlbumsScreen';
import AllPlaylistsScreen from './src/screens/AllPlaylistsScreen';
import AllServicesScreen from './src/screens/AllServicesScreen';
import AllVenuesScreen from './src/screens/AllVenuesScreen';
import VenueDetailScreen from './src/screens/VenueDetailScreen';
import ListVenueScreen from './src/screens/ListVenueScreen';
import MyVenuesScreen from './src/screens/MyVenuesScreen';
import EventDetailsScreen from './src/screens/EventDetailsScreen';
import TicketSalesScreen from './src/screens/TicketSalesScreen';
import DoorScanScreen from './src/screens/DoorScanScreen';
import TicketConfirmationScreen from './src/screens/TicketConfirmationScreen';
import TicketWalletScreen from './src/screens/TicketWalletScreen';
import TrackDetailsScreen from './src/screens/TrackDetailsScreen';
import AppealFormScreen from './src/screens/AppealFormScreen';
import PlaylistDetailsScreen from './src/screens/PlaylistDetailsScreen';
import OfflineDownloadScreen from './src/screens/OfflineDownloadScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import AvailabilityCalendarScreen from './src/screens/AvailabilityCalendarScreen';
import CollaborationRequestsScreen from './src/screens/CollaborationRequestsScreen';
import ServiceProviderOnboardingScreen from './src/screens/ServiceProviderOnboardingScreen';
import CreatorUpgradeScreen from './src/screens/CreatorUpgradeScreen';
import ServiceProviderDashboardScreen from './src/screens/ServiceProviderDashboardScreen';
import AudioEnhancementExpoScreen from './src/screens/AudioEnhancementScreen.expo';
import TwoFactorVerificationScreen from './src/screens/TwoFactorVerificationScreen';
import TwoFactorSetupScreen from './src/screens/TwoFactorSetupScreen';
import TwoFactorSettingsScreen from './src/screens/TwoFactorSettingsScreen';
import SearchScreen from './src/screens/SearchScreen';
import ExperienceManagementScreen from './src/screens/ExperienceManagementScreen';
import SkillsManagementScreen from './src/screens/SkillsManagementScreen';
import InstrumentsManagementScreen from './src/screens/InstrumentsManagementScreen';
import AnalyticsDashboardScreen from './src/screens/AnalyticsDashboardScreen';
import CreatorEarningsDashboardScreen from './src/screens/CreatorEarningsDashboardScreen';
import CreatorInsightsDashboardScreen from './src/screens/CreatorInsightsDashboardScreen';
import EventsAnalyticsOverviewScreen from './src/screens/EventsAnalyticsOverviewScreen';
import BrandingCustomizationScreen from './src/screens/BrandingCustomizationScreen';
import TracksListScreen from './src/screens/TracksListScreen';
import FollowersListScreen from './src/screens/FollowersListScreen';
import FollowingListScreen from './src/screens/FollowingListScreen';
import AlbumDetailsScreen from './src/screens/AlbumDetailsScreen';
import SavedPostsScreen from './src/screens/SavedPostsScreen';
import StorageManagementScreen from './src/screens/StorageManagementScreen';
import PostDetailScreen from './src/screens/PostDetailScreen';
import ExternalLinksScreen from './src/screens/ExternalLinksScreen';
import PurchasedContentScreen from './src/screens/PurchasedContentScreen';
import CreatorSalesAnalyticsScreen from './src/screens/CreatorSalesAnalyticsScreen';
import AICareerAdvisorScreen from './src/screens/AICareerAdvisorScreen';
import ShareProfileScreen from './src/screens/ShareProfileScreen';
import TaxInformationScreen from './src/screens/TaxInformationScreen';
import RecentActivityScreen from './src/screens/RecentActivityScreen';
import AccountDeletionScreen from './src/screens/AccountDeletionScreen';
import PayoutInfoScreen from './src/screens/PayoutInfoScreen';
import EventPromotionInfoScreen from './src/screens/EventPromotionInfoScreen';
import ComingSoonScreen from './src/screens/ComingSoonScreen';
import ServicePreferencesScreen from './src/screens/ServicePreferencesScreen';
import ProResourcesScreen from './src/screens/ProResourcesScreen';
import CourseDetailScreen from './src/screens/CourseDetailScreen';

// Supabase client for launch-counter updates
import { supabase } from './src/lib/supabase';

// Version check system
import { checkAppVersion, VersionCheckResult, AppVersionConfig } from './src/services/versionCheckService';
import ForceUpdateModal from './src/components/ForceUpdateModal';
import SoftUpdateModal from './src/components/SoftUpdateModal';

// Import contexts
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { AudioPlayerProvider } from './src/contexts/AudioPlayerContext';
import { ThemeProvider } from './src/contexts/ThemeContext';
import { CollaborationProvider } from './src/contexts/CollaborationContext';
import { ToastProvider } from './src/contexts/ToastContext';

// Import components
import CreatorTeaserModal from './src/components/CreatorTeaserModal';
import ShareMyCardModal from './src/components/ShareMyCardModal';
import EarlyAdopterConversionModal from './src/components/EarlyAdopterConversionModal';
import { useEarlyAdopterConversion } from './src/hooks/useEarlyAdopterConversion';
import { isExpiredEarlyAdopter } from './src/utils/earlyAdopterUtils';
import { isCreator } from './src/utils/roles';
import TalentCategoryModal from './src/components/TalentCategoryModal';
import type { TalentCategory } from './src/utils/talentCategoryLabels';
import MiniPlayer from './src/components/MiniPlayer';
import SoundBridgeErrorBoundary from './src/components/SoundBridgeErrorBoundary';
import { SnowProvider } from './src/contexts/SnowContext';
import SnowOverlay from './src/components/SnowOverlay';
import { isChristmasWindowActive, isSnowAllowedOnRoute } from './src/utils/christmas';
import ScreenCaptureBanner from './src/components/ScreenCaptureBanner';
import { useAudioPlayer } from './src/contexts/AudioPlayerContext';
import CreateEventScreen from './src/screens/CreateEventScreen';
import EventCreatedSuccessScreen from './src/screens/EventCreatedSuccessScreen';
import EventPromotionReachScreen from './src/screens/EventPromotionReachScreen';
import PromotionReachDemoScreen from './src/screens/PromotionReachDemoScreen'; // TEMPORARY — ad demo, see file header
import WhosComingDemoScreen from './src/screens/WhosComingDemoScreen'; // TEMPORARY — ad demo, see file header
import BridgeRedesignTestScreen from './src/screens/BridgeRedesignTestScreen'; // TEMPORARY — private preview, see file header
import BridgeRedesignTestScreenV2 from './src/screens/BridgeRedesignTestScreenV2'; // TEMPORARY — private preview, fresh screen file per Justice's request
import AuraBridgeScreen from './src/screens/AuraBridgeScreen'; // TEMPORARY — verbatim Aura-generated screen, unmodified, see Justice's request
import EventPollSetupScreen from './src/screens/EventPollSetupScreen';
import PollResultsScreen from './src/screens/PollResultsScreen';
import CreatePlaylistScreen from './src/screens/CreatePlaylistScreen';
import CreateOpportunityScreen from './src/screens/CreateOpportunityScreen';
import MyOpportunitiesScreen from './src/screens/MyOpportunitiesScreen';
import OpportunityInterestListScreen from './src/screens/OpportunityInterestListScreen';
import OpportunityProjectScreen from './src/screens/OpportunityProjectScreen';
import DisputeDetailScreen from './src/screens/DisputeDetailScreen';
import PostGigRatingScreen from './src/screens/PostGigRatingScreen';
import ProviderAvailabilityScreen from './src/screens/ProviderAvailabilityScreen';
import UrgentGigTypeSelectionScreen from './src/screens/UrgentGigTypeSelectionScreen';
import CreateUrgentGigScreen from './src/screens/CreateUrgentGigScreen';
import UrgentGigResponsesScreen from './src/screens/UrgentGigResponsesScreen';
import UrgentGigConfirmationScreen from './src/screens/UrgentGigConfirmationScreen';
import ProviderGigDetailScreen from './src/screens/ProviderGigDetailScreen';
import CommunityWelcomeScreen from './src/screens/CommunityWelcomeScreen';
import CommunityScreen from './src/screens/CommunityScreen';
import MyCommunityScreen from './src/screens/MyCommunityScreen';
import MBGSonicsDistributionScreen from './src/screens/MBGSonicsDistributionScreen';
import AdminDistributionScreen from './src/screens/AdminDistributionScreen';
import AdminCuratedOpportunitiesScreen from './src/screens/AdminCuratedOpportunitiesScreen';
import OutreachTrackerScreen from './src/screens/OutreachTrackerScreen';
import OutreachContactDetailScreen from './src/screens/OutreachContactDetailScreen';
import DemoWalletScreen from './src/screens/DemoWalletScreen';
import DemoAICareerAdvisorScreen from './src/screens/DemoAICareerAdvisorScreen';
import PostSignupSetupScreen from './src/screens/PostSignupSetupScreen';
import { postSignupSetupState } from './src/services/PostSignupSetupState';

import { notificationService } from './src/services/NotificationService';
import EventPromotionTrackingService from './src/services/EventPromotionTrackingService';
import { nudgeService } from './src/services/NudgeService';
import BroadcastBanner from './src/components/BroadcastBanner';
import { metaEventsService } from './src/services/MetaEventsService';
import { locationUpdateService } from './src/services/LocationUpdateService';
import { communityEntryService } from './src/services/CommunityEntryService';
import { deepLinkingService } from './src/services/DeepLinkingService';
import { calendarNudgeService } from './src/services/CalendarNudgeService';
import { EventMatchIntelligenceProvider, useEventMatchIntelligence } from './src/contexts/EventMatchIntelligenceContext';
import EventMatchPulseIndicator from './src/components/EventMatchPulseIndicator';
import EventsPickedForYouScreen from './src/screens/EventsPickedForYouScreen';
import { useFocusEffect } from '@react-navigation/native';
import { offlineQueueService } from './src/services/offline/offlineQueueService';
import { backgroundAudioService } from './src/services/BackgroundAudioService';
import { audioLog } from './src/lib/audioDebugLog';
import { runEmbeddedOtaDiagnosticsOnLaunch } from './src/services/otaDiagnosticsService';
import { markJsBundleEval } from './src/lib/jsBundleTrace';
import { logAppMountEffectTrace } from './src/lib/initTrace';
import { loadBgIsolationFlags, isBgIsolationEnabled } from './src/config/bgAudioIsolationFlags';
import { loadAudioAuthTrace } from './src/lib/audioAuthTrace';

markJsBundleEval('App.tsx:module');
import { analyticsService } from './src/services/analytics/analyticsService';
import { errorTrackingService } from './src/services/monitoring/errorTrackingService';
import { performanceMonitoringService } from './src/services/monitoring/performanceMonitoringService';
import { config } from './src/config/environment';
import * as Linking from 'expo-linking';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

if (!Text.defaultProps) {
  Text.defaultProps = {};
}
Text.defaultProps.style = [
  Text.defaultProps.style,
  { fontFamily: Typography.body.fontFamily },
].filter(Boolean);

if (!TextInput.defaultProps) {
  TextInput.defaultProps = {};
}
TextInput.defaultProps.style = [
  TextInput.defaultProps.style,
  { fontFamily: Typography.body.fontFamily },
].filter(Boolean);

// Main Tab Navigator
function MainTabs() {
  return (
    <EventMatchIntelligenceProvider>
      <MainTabsInner />
    </EventMatchIntelligenceProvider>
  );
}

function MainTabsInner() {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const navigation = useNavigation();
  const { unreadCount } = useUnreadMessages();
  const { userProfile } = useAuth();
  const { hasUnseenIndicator, refresh: refreshEventMatches } = useEventMatchIntelligence();

  // Track current tab to hide header on Discover screen
  const [currentTab, setCurrentTab] = React.useState('Feed');

  useFocusEffect(
    React.useCallback(() => {
      refreshEventMatches();
    }, [refreshEventMatches]),
  );

  return (
    <>
      {/* CUSTOM HEADER - Hidden on Discover screen */}
      {currentTab !== 'Discover' && (
      <View style={{
        backgroundColor: theme.colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        paddingTop: insets.top,
      }}>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingVertical: 12,
        }}>
          {/* Profile Pic / Logo - Left - Step 3 */}
          <WalkthroughableTouchable
            order={3}
            name="profile_hub"
            text="Your profile is your professional hub. Tap to access: Digital wallet setup (get paid!), Earnings & analytics, Create events & sell tickets, Privacy settings, and grow your network. Build your professional presence here."
          >
            <TouchableOpacity onPress={() => {
              if (userProfile?.id) {
                navigation.navigate('CreatorProfile' as never, { creatorId: userProfile.id } as never);
              } else {
                navigation.navigate('Profile' as never);
              }
            }}>
              <View style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: theme.colors.primary,
                justifyContent: 'center',
                alignItems: 'center',
                overflow: 'hidden',
              }}>
                {userProfile?.avatar_url ? (
                  <Image
                    source={{ uri: userProfile.avatar_url }}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                    }}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons name="person" size={20} color="#FFFFFF" />
                )}
              </View>
            </TouchableOpacity>
          </WalkthroughableTouchable>

          {/* Search Bar - Center */}
          <View style={{ flex: 1, marginHorizontal: 12 }}>
            <GlobalSearchBar />
          </View>

          {/* Right Icons - Pro Resources, Notifications and Messages */}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('ProResources' as never)}
              style={{ marginRight: 12 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="school-outline" size={24} color={theme.colors.text} />
            </TouchableOpacity>
            {currentTab === 'Feed' ? (
              <EventMatchPulseIndicator
                visible={hasUnseenIndicator}
                onPress={() => navigation.navigate('EventsPickedForYou' as never)}
              />
            ) : null}
            <NotificationBellButton size={24} color={theme.colors.text} />
            <TouchableOpacity
              onPress={() => navigation.navigate('Messages' as never)}
              style={{ position: 'relative', marginLeft: 12 }}
            >
              <Ionicons name="chatbubbles-outline" size={24} color={theme.colors.text} />
              {/* Unread Badge - Only show if there are unread messages */}
              {unreadCount > 0 && (
                <View style={{
                  position: 'absolute',
                  top: -4,
                  right: -4,
                  backgroundColor: theme.colors.error,
                  borderRadius: unreadCount > 9 ? 8 : 10,
                  minWidth: unreadCount > 9 ? 20 : 16,
                  height: 16,
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: unreadCount > 9 ? 4 : 0,
                }}>
                  <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' }}>
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
      )}

      {/* TAB NAVIGATOR */}
      <Tab.Navigator
        screenListeners={({ navigation: tabNavigation }) => ({
          state: () => {
            const state = tabNavigation.getState();
            if (state?.routes?.[state.index]) {
              const tabName = state.routes[state.index].name;
              setCurrentTab(tabName);
            }
          },
        })}
        tabBar={(props) => <GlassmorphicTabBar {...props} />}
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused, color, size }) => {
            let iconName: keyof typeof Ionicons.glyphMap;

            if (route.name === 'Feed') {
              iconName = focused ? 'home' : 'home-outline';
            } else if (route.name === 'Discover') {
              iconName = focused ? 'search' : 'search-outline';
            } else if (route.name === 'Upload') {
              iconName = focused ? 'add-circle' : 'add-circle-outline';
            } else if (route.name === 'Network') {
              iconName = focused ? 'people' : 'people-outline';
            } else if (route.name === 'Profile') {
              iconName = focused ? 'person' : 'person-outline';
            } else {
              iconName = 'ellipse-outline';
            }

            return <Ionicons name={iconName} size={size} color={color} />;
          },
          tabBarActiveTintColor: '#DC2626',
          tabBarInactiveTintColor: 'rgba(255, 255, 255, 0.6)',
          headerShown: false,
        })}
      >
        <Tab.Screen
          name="Feed"
          component={TestFeedScreen}
          options={{ tabBarLabel: 'Feed' }}
          listeners={{ tabPress: () => analyticsService.trackScreen('Feed') }}
        />
        <Tab.Screen
          name="Discover"
          component={DiscoverScreen}
          options={{ tabBarLabel: 'Explore' }}
          listeners={{ tabPress: () => analyticsService.trackScreen('Discover') }}
        />
        <Tab.Screen
          name="Upload"
          component={TestUploadScreen}
          options={{
            tabBarIcon: ({ focused, color, size }) => (
              <View style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: '#EC4899',
                justifyContent: 'center',
                alignItems: 'center',
                marginTop: -20, // Elevated above tab bar
                borderWidth: 4,
                borderColor: theme.colors.background,
                shadowColor: '#EC4899',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.5,
                shadowRadius: 8,
                elevation: 8,
              }}>
                <Ionicons name="add" size={32} color="#FFFFFF" />
              </View>
            ),
            tabBarLabel: 'Upload',
          }}
          listeners={{ tabPress: () => analyticsService.trackScreen('Upload') }}
        />
        <Tab.Screen
          name="Network"
          component={NetworkScreen}
          options={{ tabBarLabel: 'Connect' }}
          listeners={{ tabPress: () => analyticsService.trackScreen('Network') }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{ tabBarLabel: 'Profile' }}
          listeners={{ tabPress: () => analyticsService.trackScreen('Profile') }}
        />
      </Tab.Navigator>
    </>
  );
}

// Main App Navigator
function AppNavigator() {
  console.log('🧭 AppNavigator RENDERING');
  const {
    user,
    userProfile,
    updateUserProfile,
    refreshUser,
    loading,
    needsOnboarding,
    pendingPasswordReset,
    clearPendingPasswordReset,
    pendingCommunityWelcomeId,
    setPendingCommunityWelcome,
  } = useAuth();

  const [welcomePendingCreatorId, setWelcomePendingCreatorId] = React.useState<string | null>(null);
  const [splashVideoDone, setSplashVideoDone] = React.useState(false);
  const [needsPostSignupSetup, setNeedsPostSignupSetup] = React.useState(false);

  // Check if the post-signup setup screen has been seen for this user
  React.useEffect(() => {
    if (!user?.id || needsOnboarding) {
      setNeedsPostSignupSetup(false);
      return;
    }
    postSignupSetupState.hasSeen(user.id).then(seen => {
      setNeedsPostSignupSetup(!seen);
    });
    // Subscribe so the screen can flip us back to false immediately
    const unsub = postSignupSetupState.onSeen(() => setNeedsPostSignupSetup(false));
    return unsub;
  }, [user?.id, needsOnboarding]);

  // Community welcome — shown once after fan page entry (not partner referral)
  const welcomeCreatorId =
    userProfile?.community_entry_creator_id ??
    pendingCommunityWelcomeId ??
    welcomePendingCreatorId;

  const needsCommunityWelcome =
    !needsOnboarding &&
    !needsPostSignupSetup &&
    !!welcomeCreatorId &&
    !userProfile?.community_entry_shown_at;

  // Load pending welcome + resume gate (community-welcome-status API)
  React.useEffect(() => {
    if (!user || needsOnboarding || needsPostSignupSetup || userProfile?.community_entry_shown_at) {
      setWelcomePendingCreatorId(null);
      setPendingCommunityWelcome(null);
      return;
    }

    (async () => {
      const pendingId = await communityEntryService.getWelcomePendingCreatorId();
      if (pendingId) {
        setWelcomePendingCreatorId(pendingId);
        setPendingCommunityWelcome(pendingId);
      }

      if (!userProfile?.community_entry_creator_id) {
        const status = await communityEntryService.getWelcomeStatus();
        if (status.needsWelcome) {
          const resolved = await communityEntryService.resolveWelcomeAfterOnboarding(refreshUser);
          if (resolved.creatorId) {
            setWelcomePendingCreatorId(resolved.creatorId);
            setPendingCommunityWelcome(resolved.creatorId);
            await communityEntryService.markWelcomePending(resolved.creatorId);
          }
        }
      }
    })();
  }, [user?.id, needsOnboarding, needsPostSignupSetup, userProfile?.community_entry_shown_at, userProfile?.community_entry_creator_id]);

  // After welcome follow — open creator profile once MainTabs stack is active
  React.useEffect(() => {
    if (needsOnboarding || needsPostSignupSetup || needsCommunityWelcome || !navigationRef.current) return;

    (async () => {
      const pending = await communityEntryService.consumePendingWelcomeNavigation();
      if (!pending?.creatorId) return;
      navigationRef.current?.navigate(
        'CreatorProfile' as never,
        { creatorId: pending.creatorId, welcomeFollow: pending.welcomeFollow } as never,
      );
    })();
  }, [needsOnboarding, needsCommunityWelcome, userProfile?.community_entry_shown_at]);

  const [showCreatorTeaser, setShowCreatorTeaser] = React.useState(false);
  const [showCreatorCard, setShowCreatorCard] = React.useState(false);
  const [showTalentCategoryModal, setShowTalentCategoryModal] = React.useState(false);
  const launchCountedRef = React.useRef(false);
  const talentCategoryCheckedRef = React.useRef(false);
  const calendarNudgeOpenRecordedRef = React.useRef(false);
  const { theme } = useTheme();

  // Talent category self-identification — one-time prompt for creators, gated by
  // profiles.talent_category_prompted (see TALENT_DISCOVERY_ADDITIONS.MD).
  React.useEffect(() => {
    if (!userProfile || talentCategoryCheckedRef.current) return;
    talentCategoryCheckedRef.current = true;
    if (isCreator(userProfile) && !userProfile.talent_category_prompted) {
      const timer = setTimeout(() => setShowTalentCategoryModal(true), 800);
      return () => clearTimeout(timer);
    }
  }, [userProfile]);

  const handleTalentCategorySubmit = async (categories: TalentCategory[]) => {
    if (user?.id) {
      const rows = categories.map((category) => ({ user_id: user.id, category, source: 'self_identified' as const }));
      const { error } = await supabase.from('user_talent_categories').upsert(rows, { onConflict: 'user_id,category' });
      if (error) console.error('❌ Error saving talent categories:', error);
    }
    await updateUserProfile({ talent_category_prompted: true });
    setShowTalentCategoryModal(false);
  };

  const handleTalentCategorySkip = async () => {
    await updateUserProfile({ talent_category_prompted: true });
    setShowTalentCategoryModal(false);
  };

  // Calendar nudge — count app opens for all users (once per cold start)
  React.useEffect(() => {
    if (!user?.id || calendarNudgeOpenRecordedRef.current) return;
    calendarNudgeOpenRecordedRef.current = true;
    calendarNudgeService.recordAppOpen(user.id).catch(() => {});
  }, [user?.id]);

  // Early adopter conversion modal
  const earlyAdopterExpired = isExpiredEarlyAdopter(userProfile);
  const {
    shouldShow: showEarlyAdopterModal,
    copyVariant: earlyAdopterCopyVariant,
    onRemindLater: onEarlyAdopterRemindLater,
    onDismissPermanently: onEarlyAdopterDismiss,
    onConverted: onEarlyAdopterConverted,
  } = useEarlyAdopterConversion(
    earlyAdopterExpired,
    userProfile?.subscription_period_end,
    user?.id,
  );

  // Version check state
  const [versionCheckResult, setVersionCheckResult] = React.useState<VersionCheckResult | null>(null);
  const [versionConfig, setVersionConfig] = React.useState<AppVersionConfig | null>(null);
  const softUpdateDismissedRef = React.useRef(false);
  const navigationRef = React.useRef<any>(null);
  const [activeRouteName, setActiveRouteName] = React.useState<string | null>(null);

  const syncActiveRoute = React.useCallback(() => {
    const name = navigationRef.current?.getCurrentRoute()?.name ?? null;
    setActiveRouteName(name);
  }, []);

  // Track if services have been initialized
  const servicesInitializedRef = React.useRef(false);

  // Load bg-audio investigation state before services init
  React.useEffect(() => {
    Promise.all([loadBgIsolationFlags(), loadAudioAuthTrace()]).then(() => {
      if (
        isBgIsolationEnabled('disableTokenRefresh') ||
        isBgIsolationEnabled('disableAuthListener')
      ) {
        supabase.auth.stopAutoRefresh();
      }
    });
  }, []);

  // Initialize services (only once on mount)
  React.useEffect(() => {
    const willSkip = servicesInitializedRef.current;
    logAppMountEffectTrace(willSkip);

    // Prevent multiple initializations
    if (willSkip) {
      return;
    }

    console.log('🔧 Initializing services...');
    servicesInitializedRef.current = true;
    audioLog('APP_MOUNT_INIT_EFFECT', { appState: AppState.currentState });

    // iOS TrackPlayer + audio session — must run before any expo-av teaser sets a conflicting mode.
    backgroundAudioService.initialize('App.tsx:mountEffect').then(() => {
      console.log('✅ Background audio service ready');
    }).catch(error => {
      console.error('❌ Error initializing background audio service:', error);
    });
    
    // Initialize offline queue service (works without user)
    offlineQueueService.initialize().then(() => {
      console.log('✅ Offline queue service ready');
    }).catch(error => {
      console.error('❌ Error initializing offline queue service:', error);
      errorTrackingService.captureException(error as Error, { service: 'offlineQueue' });
    });

    // Initialize analytics service (works without user)
    analyticsService.initialize().then(() => {
      console.log('✅ Analytics service ready');
    }).catch(error => {
      console.error('❌ Error initializing analytics service:', error);
      errorTrackingService.captureException(error as Error, { service: 'analytics' });
    });

    // Initialize error tracking service
    errorTrackingService.initialize(config.sentryDsn, config.debugMode ? 'development' : 'production').then(() => {
      console.log('✅ Error tracking service ready');
    }).catch(error => {
      console.error('❌ Error initializing error tracking service:', error);
    });
  }, []); // Empty dependency array - only run once on mount

  // Fan page / artist / join deep links — persists community_entry attribution
  React.useEffect(() => {
    const cleanup = deepLinkingService.initialize(navigationRef);
    return cleanup;
  }, []);

  // Version check — runs once per launch, before any navigation interaction
  React.useEffect(() => {
    checkAppVersion().then(({ result, config }) => {
      setVersionConfig(config);
      setVersionCheckResult(result);
    }).catch(() => {
      // Network error — allow through, don't block the app
      setVersionCheckResult('ok');
    });
  }, []);

  // Set user context and initialize user-dependent services
  React.useEffect(() => {
    if (user) {
      // Set user context for error tracking
      errorTrackingService.setUser({
        id: user.id,
        email: user.email,
        username: user.user_metadata?.username,
      });

      // Initialize notification service (only once per user)
      if (!isBgIsolationEnabled('disableNotificationHooks')) {
        notificationService.initialize().then(success => {
          if (success) {
            console.log('✅ Notification service ready');
            // Evaluate fan-acquisition nudges after notifications are ready
            nudgeService.evaluateAndFire(user.id);
          }
        });
      }

      // Initialize location update service for event notifications
      locationUpdateService.initialize().then(() => {
        console.log('✅ Location update service ready');
        // Send initial location update if permission is granted
        locationUpdateService.updateLocationIfNeeded('foreground');
      });
    }
  }, [user?.id]); // Only re-run if user ID changes

  // Creator launch counter — runs once when userProfile first loads for a creator
  React.useEffect(() => {
    if (!user?.id || !userProfile || launchCountedRef.current) return;
    if (!isCreator(userProfile)) { launchCountedRef.current = true; return; }
    if (userProfile.fan_link_shared) { launchCountedRef.current = true; return; }

    launchCountedRef.current = true;

    const incrementAndCheckTeaser = async () => {
      try {
        // Read fresh values to avoid stale-closure issues
        const { data: fresh } = await supabase
          .from('profiles')
          .select('app_launch_count, teaser_last_shown_at_launch, fan_link_shared')
          .eq('id', user.id)
          .single();

        if (!fresh || fresh.fan_link_shared) return;

        const newCount = (fresh.app_launch_count ?? 0) + 1;
        const teaserLast = fresh.teaser_last_shown_at_launch ?? 0;
        const shouldShowTeaser = newCount - teaserLast >= 4;

        const updates: Record<string, any> = { app_launch_count: newCount };
        if (shouldShowTeaser) updates.teaser_last_shown_at_launch = newCount;

        await updateUserProfile(updates);

        if (shouldShowTeaser) setShowCreatorTeaser(true);
      } catch (err) {
        console.warn('Creator launch counter update failed:', err);
      }
    };

    incrementAndCheckTeaser();
  }, [userProfile]); // fires once when profile loads

  // Handle deep link navigation
  const handleDeepLinkNavigation = (path: string, params: any) => {
    if (!navigationRef.current) return;

    // Parse the path and navigate accordingly
    const segments = path.split('/');
    const firstSegment = segments[0];

    switch (firstSegment) {
      case 'event':
        if (segments[1]) {
          navigationRef.current.navigate('EventDetails' as never, { eventId: segments[1] } as never);
        }
        break;
      case 'track':
        if (segments[1]) {
          navigationRef.current.navigate('TrackDetails' as never, { trackId: segments[1] } as never);
        }
        break;
      case 'album':
        if (segments[1]) {
          navigationRef.current.navigate('AlbumDetails' as never, { albumId: segments[1] } as never);
        }
        break;
      case 'creator':
      case 'profile':
        if (segments[1]) {
          navigationRef.current.navigate('CreatorProfile' as never, { creatorId: segments[1] } as never);
        }
        break;
      case 'messages':
        if (segments[1]) {
          navigationRef.current.navigate('Chat' as never, { conversationId: segments[1], recipientId: params?.recipientId } as never);
        } else {
          navigationRef.current.navigate('Messages' as never);
        }
        break;
      case 'wallet':
        // Handle wallet sub-paths like wallet/tips or wallet/withdrawal/123
        if (segments[1] === 'tips') {
          navigationRef.current.navigate('Wallet' as never, { tab: 'tips', tipId: segments[2] } as never);
        } else if (segments[1] === 'withdrawal') {
          navigationRef.current.navigate('Wallet' as never, { tab: 'withdrawals', withdrawalId: segments[2] } as never);
        } else {
          navigationRef.current.navigate('Wallet' as never);
        }
        break;
      case 'collaboration':
        if (segments[1] === 'requests' && segments[2]) {
          navigationRef.current.navigate('CollaborationRequests' as never, { requestId: segments[2], tab: params?.tab || 'received' } as never);
        } else if (segments[1]) {
          navigationRef.current.navigate('CollaborationRequests' as never, { requestId: segments[1] } as never);
        } else {
          navigationRef.current.navigate('CollaborationRequests' as never);
        }
        break;
      case 'live':
        if (segments[1]) {
          navigationRef.current.navigate('LiveSessionRoom' as never, { sessionId: segments[1] } as never);
        } else {
          navigationRef.current.navigate('LiveSessions' as never);
        }
        break;
      // Post deep links
      case 'post':
        if (segments[1]) {
          navigationRef.current.navigate('PostDetail' as never, { postId: segments[1] } as never);
        }
        break;
      // Follower profile
      case 'follower':
      case 'followers':
        if (segments[1]) {
          navigationRef.current.navigate('CreatorProfile' as never, { creatorId: segments[1] } as never);
        } else {
          navigationRef.current.navigate('Profile' as never);
        }
        break;
      // Opportunity
      case 'opportunity':
        if (segments[1] === 'interests' || segments[2] === 'interests') {
          const oppId = segments[1] === 'interests' ? undefined : segments[1];
          navigationRef.current.navigate('OpportunityInterestList' as never, { opportunityId: oppId } as never);
        } else if (segments[1]) {
          navigationRef.current.navigate('OpportunityInterestList' as never, { opportunityId: segments[1] } as never);
        } else {
          navigationRef.current.navigate('MyOpportunities' as never);
        }
        break;
      // Project
      case 'project':
        if (segments[1]) {
          if (segments[2] === 'dispute') {
            navigationRef.current.navigate('DisputeDetail' as never, { projectId: segments[1] } as never);
          } else {
            navigationRef.current.navigate('OpportunityProject' as never, { projectId: segments[1] } as never);
          }
        }
        break;
      // Gig
      case 'gig':
        if (segments[1]) {
          navigationRef.current.navigate('ProviderGigDetail' as never, { gigId: segments[1] } as never);
        }
        break;
      // Nudge deep links
      case 'share-profile':
        navigationRef.current.navigate('ShareProfile' as never);
        break;
      case 'request-room-setup':
        navigationRef.current.navigate('RequestRoomSetup' as never);
        break;
      case 'create-event':
        navigationRef.current.navigate('CreateEvent' as never);
        break;
      default:
        console.log('Unknown deep link path:', path);
    }
  };

  // Navigate to ChangePassword when a password reset deep link is followed
  React.useEffect(() => {
    if (pendingPasswordReset && user && !needsOnboarding && navigationRef.current) {
      navigationRef.current.navigate('ChangePassword' as never);
      clearPendingPasswordReset();
    }
  }, [pendingPasswordReset, user, needsOnboarding]);

  // Resume a /vote deep link (web path or push) that was opened while logged out —
  // VOTE_FOR_SOUNDBRIDGE.MD Step 4. Same shape as the pendingPasswordReset effect above.
  React.useEffect(() => {
    if (!user || needsOnboarding || !navigationRef.current) return;
    AsyncStorage.getItem('pendingVoteDeepLink').then(flag => {
      if (flag === '1' && navigationRef.current) {
        navigationRef.current.navigate('Vote' as never);
        AsyncStorage.removeItem('pendingVoteDeepLink').catch(() => {});
      }
    }).catch(() => {});
  }, [user, needsOnboarding]);

  // Resume an upload-nudge notification tap that arrived while logged out, or
  // the "Upload now" button on OnboardingScreen's skippable upload-prompt
  // step (same key, set right before completing onboarding there) — either
  // way 'Upload' takes no params, same shape as pendingVoteDeepLink above.
  React.useEffect(() => {
    if (!user || needsOnboarding || !navigationRef.current) return;
    AsyncStorage.getItem('pendingUploadNudgeDeepLink').then(flag => {
      if (flag === '1' && navigationRef.current) {
        navigationRef.current.navigate('Upload' as never);
        AsyncStorage.removeItem('pendingUploadNudgeDeepLink').catch(() => {});
      }
    }).catch(() => {});
  }, [user, needsOnboarding]);

  // Resume an event notification tap that arrived while the user was logged
  // out (cold start, or a live tap before the navigation callback was wired
  // up) — same pendingVoteDeepLink pattern as above.
  React.useEffect(() => {
    if (!user || needsOnboarding || !navigationRef.current) return;
    AsyncStorage.getItem('pendingEventDeepLink').then(id => {
      if (id && navigationRef.current) {
        EventPromotionTrackingService.trackView(id, 'notification');
        navigationRef.current.navigate('EventDetails' as never, { eventId: id } as never);
        AsyncStorage.removeItem('pendingEventDeepLink').catch(() => {});
      }
    }).catch(() => {});
  }, [user, needsOnboarding]);

  // Handle navigation ready
  const onNavigationReady = React.useCallback(() => {
    console.log('✅ Navigation ready');
    syncActiveRoute();
    deepLinkingService.setNavigationReady();

    // Check for pending deep links from notifications. Route everything through
    // handleNotificationNavigation — it has per-type auth guards (e.g. Vote only
    // lives in the authenticated stack and defers via pendingVoteDeepLink until
    // auth hydrates). deepLinkingService.handleUrl() has no such guard, so a cold
    // start whose auth hasn't hydrated yet by the time onNavigationReady fires
    // would silently fail to navigate (e.g. the vote campaign push deep link).
    notificationService.getPendingDeepLink().then(data => {
      if (!data || !navigationRef.current) return;
      if (!user) {
        // Not logged in yet — EventDetails and friends only exist in the
        // authenticated stack. getPendingDeepLink() already removed this from
        // storage, so hand the event id to the pendingEventDeepLink resume
        // effect above instead of dropping it.
        const pendingId = data.eventId || data.entityId || data.event_id || data.id;
        if (pendingId) {
          AsyncStorage.setItem('pendingEventDeepLink', String(pendingId)).catch(() => {});
        }
        return;
      }
      handleNotificationNavigation(data);
    });
  }, [syncActiveRoute, user]);

  // Handle navigation from notification data (when no deepLink URL is provided)
  const handleNotificationNavigation = (data: any) => {
    if (!navigationRef.current) return;

    console.log('🔔 Handling notification navigation:', data.type);

    switch (data.type) {
      // Event notifications
      case 'event':
      case 'event_reminder':
      case 'event_2_weeks':
      case 'event_1_week':
      case 'event_24_hours':
      case 'event_day':
      case 'event_announcement':
      case 'event_reminder_48h':
      case 'event_reminder_day_of':
        console.log('🔔 Event notification - Full data:', JSON.stringify(data, null, 2));
        console.log('🔔 Event notification - eventId:', data.eventId);
        console.log('🔔 Event notification - entityId:', data.entityId);
        console.log('🔔 Event notification - event_id:', data.event_id);
        console.log('🔔 Event notification - id:', data.id);

        // Try multiple possible field names for the event ID
        const resolvedEventId = data.eventId || data.entityId || data.event_id || data.id;

        if (resolvedEventId) {
          console.log('🔔 Navigating to EventDetails with eventId:', resolvedEventId);
          EventPromotionTrackingService.trackView(resolvedEventId, 'notification');
          navigationRef.current.navigate('EventDetails' as never, { eventId: resolvedEventId } as never);
        } else {
          console.error('❌ No eventId found in notification data');
        }
        break;

      // Message notifications
      case 'message':
        if (data.conversationId) {
          navigationRef.current.navigate('Chat' as never, {
            conversationId: data.conversationId,
          } as never);
        } else {
          navigationRef.current.navigate('Messages' as never);
        }
        break;

      // Tip notifications
      case 'tip':
        navigationRef.current.navigate('Wallet' as never, { tab: 'tips', tipId: data.tipId || data.entityId } as never);
        break;

      // Track notifications
      case 'track_approved':
      case 'track_featured':
      case 'moderation':
        if (data.trackId || data.entityId) {
          navigationRef.current.navigate('TrackDetails' as never, { trackId: data.trackId || data.entityId } as never);
        }
        break;

      // Live session notifications
      case 'live_session':
        if (data.sessionId || data.entityId) {
          navigationRef.current.navigate('LiveSessionRoom' as never, { sessionId: data.sessionId || data.entityId } as never);
        } else {
          navigationRef.current.navigate('LiveSessions' as never);
        }
        break;

      // Video live stream notifications (separate feature from the Agora
      // live_session above — see MOBILE_TEAM_LIVE_STREAMING.MD)
      case 'live_stream': {
        const liveCreatorId = data.creatorId || data.entityId;
        if (liveCreatorId) {
          navigationRef.current.navigate('LiveStreamViewer' as never, {
            creatorId: liveCreatorId,
            creatorName: data.creatorName,
            creatorUsername: data.creatorUsername,
            creatorAvatarUrl: data.creatorAvatarUrl,
          } as never);
        }
        break;
      }
      case 'live_stream_ending_soon':
      case 'live_stream_disconnected':
        // Creator-facing — send them back to their own broadcast screen,
        // which reconnects automatically if a stream is still active.
        navigationRef.current.navigate('GoLive' as never);
        break;
      case 'live_stream_ended':
        navigationRef.current.navigate('Wallet' as never, { tab: 'tips' } as never);
        break;

      // Withdrawal notifications
      case 'withdrawal':
        navigationRef.current.navigate('Wallet' as never, { tab: 'withdrawals', withdrawalId: data.withdrawalId || data.entityId } as never);
        break;

      // Collaboration notifications
      case 'collaboration_request':
      case 'collaboration.request.received':
        navigationRef.current.navigate('CollaborationRequests' as never, { tab: 'received', requestId: data.requestId || data.entityId } as never);
        break;

      case 'collaboration_accepted':
      case 'collaboration_declined':
      case 'collaboration_confirmed':
      case 'collaboration.request.accepted':
      case 'collaboration.request.declined':
        navigationRef.current.navigate('CollaborationRequests' as never, { tab: 'sent', requestId: data.requestId || data.entityId } as never);
        break;

      // Creator post notifications
      case 'creator_post':
        if (data.entityId || data.creatorId) {
          navigationRef.current.navigate('CreatorProfile' as never, { creatorId: data.creatorId || data.entityId } as never);
        }
        break;

      // Follow notifications
      case 'new_follower':
      case 'follow':
        if (data.followerId || data.entityId) {
          navigationRef.current.navigate('CreatorProfile' as never, { creatorId: data.followerId || data.entityId } as never);
        } else {
          navigationRef.current.navigate('Profile' as never);
        }
        break;

      // Reaction / comment on a post
      case 'like':
      case 'reaction':
        if (data.postId || data.entityId) {
          navigationRef.current.navigate('PostDetail' as never, { postId: data.postId || data.entityId } as never);
        }
        break;
      case 'comment':
        if (data.postId || data.entityId) {
          navigationRef.current.navigate('PostDetail' as never, { postId: data.postId || data.entityId } as never);
        }
        break;

      // Opportunity notifications
      case 'opportunity_interest':
        if (data.opportunityId || data.entityId) {
          navigationRef.current.navigate('OpportunityInterestList' as never, { opportunityId: data.opportunityId || data.entityId } as never);
        } else {
          navigationRef.current.navigate('MyOpportunities' as never);
        }
        break;
      case 'opportunity_agreement_received':
      case 'opportunity':
        if (data.projectId || data.project_id) {
          navigationRef.current.navigate('OpportunityProject' as never, { projectId: data.projectId || data.project_id } as never);
        } else if (data.opportunityId || data.entityId) {
          navigationRef.current.navigate('OpportunityInterestList' as never, { opportunityId: data.opportunityId || data.entityId } as never);
        } else {
          navigationRef.current.navigate('MyOpportunities' as never);
        }
        break;

      // Gig / project lifecycle
      case 'gig_accepted':
      case 'gig_confirmed':
      case 'gig_starting_soon': {
        const gId = data.gigId || data.gig_id || data.entityId;
        if (gId) {
          navigationRef.current.navigate('ProviderGigDetail' as never, { gigId: gId } as never);
        }
        break;
      }
      case 'gig_expired':
      case 'gig_payment':
      case 'gig_refund':
      case 'payout':
      case 'content_purchase':
        navigationRef.current.navigate('Wallet' as never);
        break;

      case 'gig_rating_received': {
        const rProjId = data.projectId || data.project_id;
        if (rProjId) {
          navigationRef.current.navigate('PostGigRating' as never, { projectId: rProjId } as never);
        } else {
          navigationRef.current.navigate('Profile' as never);
        }
        break;
      }

      case 'dispute_raised': {
        const dProjId = data.projectId || data.project_id || data.entityId;
        if (dProjId) {
          navigationRef.current.navigate('DisputeDetail' as never, { projectId: dProjId } as never);
        }
        break;
      }

      // Subscription / billing
      case 'subscription':
        navigationRef.current.navigate('Billing' as never);
        break;

      // Venue match — fetch venue from Supabase then open VenueDetail
      case 'venue_match': {
        const vId = data.venueId || data.venue_id || data.entityId;
        if (vId) {
          import('./src/lib/supabase').then(({ supabase }) => {
            supabase
              .from('venues')
              .select('id, name, description, address, city, country, venue_type, capacity, latitude, longitude, hourly_rate, daily_rate, currency, photo_url, photos, rating, website, contact_email, contact_phone, external_booking_link, owner_id')
              .eq('id', vId)
              .single()
              .then(({ data: venueRow }) => {
                if (venueRow && navigationRef.current) {
                  const addrLine = typeof venueRow.address === 'object' && venueRow.address !== null
                    ? venueRow.address.line1
                    : (typeof venueRow.address === 'string' ? venueRow.address : null)
                  const venue = {
                    id: venueRow.id,
                    source: 'soundbridge' as const,
                    name: venueRow.name,
                    address: [addrLine, venueRow.city, venueRow.country].filter(Boolean).join(', '),
                    city: venueRow.city,
                    latitude: venueRow.latitude,
                    longitude: venueRow.longitude,
                    venue_type: venueRow.venue_type,
                    daily_rate: venueRow.daily_rate,
                    hourly_rate: venueRow.hourly_rate,
                    currency: venueRow.currency ?? 'GBP',
                    photo_url: venueRow.photo_url,
                    photos: venueRow.photos,
                    rating: venueRow.rating,
                    description: venueRow.description,
                    website: venueRow.website,
                    contact_email: venueRow.contact_email,
                    contact_phone: venueRow.contact_phone,
                    external_booking_link: venueRow.external_booking_link,
                    capacity: venueRow.capacity,
                    owner_id: venueRow.owner_id,
                  };
                  navigationRef.current.navigate('VenueDetail' as never, { venue } as never);
                } else if (navigationRef.current) {
                  // Venue not found — fall back to Discover tab
                  navigationRef.current.navigate('Discover' as never);
                }
              });
          });
        } else {
          navigationRef.current.navigate('Discover' as never);
        }
        break;
      }

      // Fan acquisition nudges — navigate directly to the target screen
      case 'nudge':
        if (data.screen && navigationRef.current) {
          navigationRef.current.navigate(data.screen as never, (data.screenParams ?? {}) as never);
        }
        break;

      // Marketing campaign landing pages (e.g. IG Live promo)
      case 'campaign': {
        const campaignScreen = deepLinkingService.resolveCampaignScreen(data.campaignId || data.entityId);
        if (campaignScreen === 'Vote') {
          // Tracked here (not in VoteScreen) so it fires on the tap itself, even if
          // the user is logged out and the actual screen visit is deferred below —
          // the dashboard wants "notification tapped", not "screen eventually seen".
          analyticsService.trackUserAction('vote_notification_tapped', {
            pushNumber: (data as any).pushNumber,
            source: 'push_notification',
          });
        }
        if (campaignScreen === 'Vote' && !user) {
          // Vote only lives in the authenticated stack — defer and resume after login,
          // same as the pendingPasswordReset pattern just below.
          AsyncStorage.setItem('pendingVoteDeepLink', '1').catch(() => {});
          break;
        }
        if (campaignScreen) {
          navigationRef.current.navigate(campaignScreen as never, {} as never);
        }
        break;
      }

      // Upload nudge — creator has zero (or stale) uploads. 'Upload' is a Tab.Screen
      // with no params, same as 'Vote', so navigation here is just the tab name.
      case 'upload_nudge':
        navigationRef.current.navigate('Upload' as never);
        break;

      default: {
        // Safe default: still open the event if the payload carries an id,
        // even for a type string this switch doesn't otherwise recognise —
        // keeps a future reminder/announcement variant from silently failing.
        const fallbackEventId = data.eventId || data.entityId || data.event_id || data.id;
        if (fallbackEventId) {
          if (__DEV__) {
            console.log('🔔 Unrecognised notification type with eventId, opening EventDetails:', data.type);
          }
          EventPromotionTrackingService.trackView(fallbackEventId, 'notification');
          navigationRef.current.navigate('EventDetails' as never, { eventId: fallbackEventId } as never);
        } else {
          console.log('⚠️ Unknown notification type for navigation:', data.type);
        }
      }
    }
  };

  // Register navigation callback for notification taps
  // This must be after handleNotificationNavigation is defined
  React.useEffect(() => {
    if (user && !isBgIsolationEnabled('disableNotificationHooks')) {
      notificationService.setNavigationCallback((data) => {
        console.log('🔔 Navigation callback triggered with data:', data);
        if (navigationRef.current) {
          handleNotificationNavigation(data);
        }
      });
    }
  }, [user?.id]);

  // Splash stays up until BOTH the splash video has finished AND auth has actually
  // resolved (loading === false) — whichever takes longer. Without the `loading`
  // gate, the Auth/login stack below could render as soon as `loading` flips false
  // (e.g. via the failsafe timeout) before `user` is determined, flashing the login
  // screen even for already-logged-in users. If auth is slower than the ~2s clip,
  // the video freezes on its last frame (default behaviour, isLooping=false) until
  // loading catches up.
  if (loading || !splashVideoDone) {
    return <SplashScreen onVideoFinish={() => setSplashVideoDone(true)} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#1A1A1A' }}>

      <SnowProvider>
      <NavigationContainer
        ref={navigationRef}
        onReady={onNavigationReady}
        onStateChange={syncActiveRoute}
        theme={{
          dark: theme.isDark,
          colors: {
            primary: theme.colors.primary,
            background: 'transparent',
            card: 'transparent',
            text: theme.colors.text,
            border: theme.colors.border,
            notification: theme.colors.primary,
          },
        }}
      >
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            cardStyle: { backgroundColor: 'transparent' },
          }}
        >
        {!user ? (
          <>
            <Stack.Screen name="Auth" component={AuthScreen} />
            <Stack.Screen name="SoundAcademySignup" component={SoundAcademySignupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AbbeyRoadSignup" component={AbbeyRoadSignupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CardRecovery" component={CardRecoveryScreen} options={{ headerShown: false }} />
            <Stack.Screen 
              name="TwoFactorVerification" 
              component={TwoFactorVerificationScreen}
              options={{
                // Prevent back navigation to this screen (Claude's solution)
                gestureEnabled: false,
              }}
            />
          </>
        ) : needsOnboarding ? (
          // Show onboarding for users who haven't completed it
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : needsPostSignupSetup ? (
          // Show the setup checklist once immediately after first onboarding
          <Stack.Screen
            name="PostSignupSetup"
            component={PostSignupSetupScreen}
            options={{ gestureEnabled: false, animation: 'fade' }}
          />
        ) : needsCommunityWelcome ? (
          // Community entry welcome — shown once for users who arrived via fan page or referral
          <Stack.Screen
            name="CommunityWelcome"
            component={CommunityWelcomeScreen}
            initialParams={{ creatorId: welcomeCreatorId }}
            options={{ gestureEnabled: false, animation: 'fade' }}
          />
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="PostDetail" component={PostDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AudioPlayer" component={AudioPlayerScreen} />
            <Stack.Screen name="CreatorSetup" component={CreatorSetupScreen} />
            <Stack.Screen name="PrivacySecurity" component={PrivacySecurityScreen} />
            <Stack.Screen name="BlockedUsers" component={BlockedUsersScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
            <Stack.Screen name="ExternalLinks" component={ExternalLinksScreen} />
            <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
            <Stack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
            <Stack.Screen name="NotificationInbox" component={NotificationInboxScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Messages" component={MessagesScreen} />
            <Stack.Screen name="Chat" component={ChatScreen} />
            <Stack.Screen name="Search" component={SearchScreen} />
            <Stack.Screen
              name="LiveSessions"
              component={LiveSessionsScreen}
              options={{
                animation: 'slide_from_right',
                animationDuration: 320,
              }}
            />
            <Stack.Screen name="LiveSessionRoom" component={LiveSessionRoomScreen} />
            <Stack.Screen name="CreateLiveSession" component={CreateLiveSessionScreen} />
            <Stack.Screen name="RequestRoomSetup" component={RequestRoomSetupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="RequestRoomDashboard" component={RequestRoomDashboardScreen} options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="TwoFactorVerification" component={TwoFactorVerificationScreen} />
            <Stack.Screen name="TwoFactorSetup" component={TwoFactorSetupScreen} />
            <Stack.Screen name="TwoFactorSettings" component={TwoFactorSettingsScreen} />
            <Stack.Screen name="ThemeSettings" component={ThemeSettingsScreen} />
            <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
            <Stack.Screen name="About" component={AboutScreen} />
            <Stack.Screen name="CampaignIGLive" component={CampaignIGLiveScreen} />
            <Stack.Screen name="CampaignVideoTease" component={CampaignVideoTeaseScreen} />
            <Stack.Screen name="CampaignEarningReminder" component={CampaignEarningReminderScreen} />
            <Stack.Screen name="Vote" component={VoteScreen} />
            <Stack.Screen
              name="MinimalAudioTest"
              component={MinimalAudioTestScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SessionDBlank"
              component={SessionDBlankScreen}
              options={{ headerShown: false, gestureEnabled: false }}
            />
            <Stack.Screen name="TermsOfService" component={TermsOfServiceScreen} />
            <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
            <Stack.Screen name="ShareProfile" component={ShareProfileScreen} />
            <Stack.Screen name="TaxInformation" component={TaxInformationScreen} />
            <Stack.Screen name="RecentActivity" component={RecentActivityScreen} />
            <Stack.Screen name="AccountDeletion" component={AccountDeletionScreen} />
            <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
            <Stack.Screen name="RequestPayout" component={RequestPayoutScreen} />
            <Stack.Screen name="Upgrade" component={UpgradeScreen} />
            <Stack.Screen name="Billing" component={BillingScreen} />
            <Stack.Screen name="Wallet" component={WalletScreen} />
            <Stack.Screen name="TransactionHistory" component={TransactionHistoryScreen} />
            <Stack.Screen name="Withdrawal" component={WithdrawalScreen} />
            <Stack.Screen name="WithdrawalMethods" component={WithdrawalMethodsScreen} />
            <Stack.Screen name="AddWithdrawalMethod" component={AddWithdrawalMethodScreen} />
            <Stack.Screen name="AllCreators" component={AllCreatorsScreen} />
            <Stack.Screen name="TalentDiscovery" component={TalentDiscoveryScreen} options={{ headerShown: false }} />
            <Stack.Screen name="TalentDiscoveryGenres" component={TalentDiscoveryGenresScreen} options={{ headerShown: false }} />
            <Stack.Screen name="TalentDiscoveryResults" component={TalentDiscoveryResultsScreen} options={{ headerShown: false }} />
            <Stack.Screen name="GoLive" component={GoLiveScreen} options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="LiveStreamViewer" component={LiveStreamViewerScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AllEvents" component={AllEventsScreen} />
            <Stack.Screen name="SavedEvents" component={AllEventsScreen} />
            <Stack.Screen name="AllTracks" component={AllTracksScreen} />
            <Stack.Screen name="AllAlbums" component={AllAlbumsScreen} />
            <Stack.Screen name="AllPlaylists" component={AllPlaylistsScreen} />
            <Stack.Screen name="AllServices" component={AllServicesScreen} />
            <Stack.Screen name="AllVenues" component={AllVenuesScreen} />
            <Stack.Screen name="VenueDetail" component={VenueDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ListVenue" component={ListVenueScreen} options={{ headerShown: false }} />
            <Stack.Screen name="MyVenues" component={MyVenuesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreatorProfile" component={CreatorProfileScreen} />
            <Stack.Screen name="LoudUrbanChoirPreview" component={LoudUrbanChoirPreviewScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreatorProfileMockup" component={CreatorProfileMockupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CommunityMockup" component={CommunityMockupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="EventDetails" component={EventDetailsScreen} />
            <Stack.Screen name="TicketSales" component={TicketSalesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="DoorScan" component={DoorScanScreen} options={{ headerShown: false }} />
            <Stack.Screen name="EventsPickedForYou" component={EventsPickedForYouScreen} />
            <Stack.Screen name="TicketConfirmation" component={TicketConfirmationScreen} options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="TicketWallet" component={TicketWalletScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreateEvent" component={CreateEventScreen} />
            <Stack.Screen name="EventCreatedSuccess" component={EventCreatedSuccessScreen} options={{ headerShown: false, gestureEnabled: false }} />
            <Stack.Screen name="EventPollSetup" component={EventPollSetupScreen} options={{ headerShown: false }} />
            <Stack.Screen name="PollResults" component={PollResultsScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreatePlaylist" component={CreatePlaylistScreen} />
            <Stack.Screen name="TrackDetails" component={TrackDetailsScreen} />
            <Stack.Screen name="AppealForm" component={AppealFormScreen} options={{ headerShown: false }} />
            <Stack.Screen name="PlaylistDetails" component={PlaylistDetailsScreen} />
            <Stack.Screen name="AlbumDetails" component={AlbumDetailsScreen} />
            <Stack.Screen name="SavedPosts" component={SavedPostsScreen} options={{ headerShown: false }} />
            <Stack.Screen name="StorageManagement" component={StorageManagementScreen} options={{ headerShown: false }} />
            <Stack.Screen name="OfflineDownloads" component={OfflineDownloadScreen} />
            <Stack.Screen name="AvailabilityCalendar" component={AvailabilityCalendarScreen} />
            <Stack.Screen name="CollaborationRequests" component={CollaborationRequestsScreen} />
            <Stack.Screen name="ServiceProviderOnboarding" component={ServiceProviderOnboardingScreen} />
            <Stack.Screen name="CreatorUpgrade" component={CreatorUpgradeScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ServiceProviderDashboard" component={ServiceProviderDashboardScreen} />
            <Stack.Screen name="AudioEnhancementExpo" component={AudioEnhancementExpoScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ExperienceManagement" component={ExperienceManagementScreen} />
            <Stack.Screen name="SkillsManagement" component={SkillsManagementScreen} />
            <Stack.Screen name="InstrumentsManagement" component={InstrumentsManagementScreen} />
            <Stack.Screen name="AnalyticsDashboard" component={AnalyticsDashboardScreen} />
            <Stack.Screen name="CreatorEarningsDashboard" component={CreatorEarningsDashboardScreen} />
            <Stack.Screen name="CreatorInsightsDashboard" component={CreatorInsightsDashboardScreen} />
            <Stack.Screen name="EventsAnalyticsOverview" component={EventsAnalyticsOverviewScreen} />
            <Stack.Screen name="EventPromotionReach" component={EventPromotionReachScreen} />
            <Stack.Screen name="PromotionReachDemo" component={PromotionReachDemoScreen} options={{ headerShown: false }} />
            <Stack.Screen name="WhosComingDemo" component={WhosComingDemoScreen} options={{ headerShown: false }} />
            <Stack.Screen name="BridgeRedesignTest" component={BridgeRedesignTestScreen} options={{ headerShown: false }} />
            <Stack.Screen name="BridgeRedesignTestV2" component={BridgeRedesignTestScreenV2} options={{ headerShown: false }} />
            <Stack.Screen name="AuraBridge" component={AuraBridgeScreen} options={{ headerShown: false }} />
            <Stack.Screen name="BrandingCustomization" component={BrandingCustomizationScreen} />
            <Stack.Screen name="TracksList" component={TracksListScreen} />
            <Stack.Screen name="FollowersList" component={FollowersListScreen} />
            <Stack.Screen name="FollowingList" component={FollowingListScreen} />
            <Stack.Screen name="QueueView" component={QueueViewScreen} options={{ headerShown: false }} />
            <Stack.Screen name="LyricsView" component={LyricsViewScreen} options={{ headerShown: false }} />
            <Stack.Screen name="SongDetail" component={SongDetailScreen} options={{ headerShown: false }} />
            {/* Paid Content Screens */}
            <Stack.Screen name="PurchasedContent" component={PurchasedContentScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreatorSalesAnalytics" component={CreatorSalesAnalyticsScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AICareerAdvisor" component={AICareerAdvisorScreen} options={{ headerShown: false }} />
            {/* Opportunities Screens */}
            <Stack.Screen name="CreateOpportunity" component={CreateOpportunityScreen} options={{ headerShown: false }} />
            <Stack.Screen name="MyOpportunities" component={MyOpportunitiesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="OpportunityInterestList" component={OpportunityInterestListScreen} options={{ headerShown: false }} />
            <Stack.Screen name="OpportunityProject" component={OpportunityProjectScreen} options={{ headerShown: false }} />
            <Stack.Screen name="DisputeDetail" component={DisputeDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="PostGigRating" component={PostGigRatingScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ProviderAvailability" component={ProviderAvailabilityScreen} options={{ headerShown: false }} />
            <Stack.Screen name="UrgentGigTypeSelection" component={UrgentGigTypeSelectionScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CreateUrgentGig" component={CreateUrgentGigScreen} options={{ headerShown: false }} />
            <Stack.Screen name="UrgentGigResponses" component={UrgentGigResponsesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="UrgentGigConfirmation" component={UrgentGigConfirmationScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ProviderGigDetail" component={ProviderGigDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="PayoutInfo" component={PayoutInfoScreen} options={{ headerShown: false }} />
            <Stack.Screen name="EventPromotionInfo" component={EventPromotionInfoScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ComingSoon" component={ComingSoonScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ServicePreferences" component={ServicePreferencesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ProResources" component={ProResourcesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CourseDetail" component={CourseDetailScreen} options={{ headerShown: false }} />
            <Stack.Screen name="CommunityScreen" component={CommunityScreen} options={{ headerShown: false }} />
            <Stack.Screen name="MyCommunity" component={MyCommunityScreen} options={{ headerShown: false }} />
            <Stack.Screen name="DemoWallet" component={DemoWalletScreen} options={{ headerShown: false }} />
            <Stack.Screen name="DemoAICareerAdvisor" component={DemoAICareerAdvisorScreen} options={{ headerShown: false }} />
            <Stack.Screen name="MBGSonicsDistribution" component={MBGSonicsDistributionScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AdminDistribution" component={AdminDistributionScreen} options={{ headerShown: false }} />
            <Stack.Screen name="AdminCuratedOpportunities" component={AdminCuratedOpportunitiesScreen} options={{ headerShown: false }} />
            <Stack.Screen name="OutreachTracker" component={OutreachTrackerScreen} options={{ headerShown: false }} />
            <Stack.Screen name="OutreachContactDetail" component={OutreachContactDetailScreen} options={{ headerShown: false }} />
            {/* Allow access to onboarding even after completion for testing */}
            <Stack.Screen name="OnboardingTest" component={OnboardingScreen} />
          </>
        )}
        </Stack.Navigator>
        {user && !needsOnboarding && activeRouteName !== 'SessionDBlank' && <MiniPlayer />}

        {user && !needsOnboarding && (
          <SnowOverlay
            enabled={isChristmasWindowActive() && isSnowAllowedOnRoute(activeRouteName)}
          />
        )}

        {/* Creator teaser — fires every 4th app launch until card is shared */}
        {userProfile && isCreator(userProfile) && !userProfile.fan_link_shared && (
          <>
            <CreatorTeaserModal
              visible={showCreatorTeaser}
              creatorName={userProfile.display_name ?? userProfile.username ?? ''}
              avatarUrl={userProfile.avatar_url}
              genres={userProfile.genres}
              onTryIt={() => { setShowCreatorTeaser(false); setTimeout(() => setShowCreatorCard(true), 200); }}
              onMaybeLater={() => setShowCreatorTeaser(false)}
            />
            <ShareMyCardModal
              visible={showCreatorCard}
              onClose={() => setShowCreatorCard(false)}
              creatorName={userProfile.display_name ?? userProfile.username ?? ''}
              username={userProfile.username ?? ''}
              avatarUrl={userProfile.avatar_url}
              genres={userProfile.genres}
              onShared={async () => {
                if (!user?.id) return;
                setShowCreatorCard(false);
                setShowCreatorTeaser(false);
                await updateUserProfile({
                  fan_link_shared: true,
                  fan_link_shared_at: new Date().toISOString(),
                  fan_link_share_method: 'card',
                });
              }}
            />
          </>
        )}

        {/* Talent category self-identification — one-time, creators only */}
        <TalentCategoryModal
          visible={showTalentCategoryModal}
          onSubmit={handleTalentCategorySubmit}
          onSkip={handleTalentCategorySkip}
        />

        {/* Early adopter conversion modal — shown on foreground after grant expires */}
        <EarlyAdopterConversionModal
          visible={showEarlyAdopterModal}
          copyVariant={earlyAdopterCopyVariant}
          onContinuePremium={() => {
            onEarlyAdopterConverted();
            navigationRef.current?.navigate('Upgrade' as never);
          }}
          onRemindLater={onEarlyAdopterRemindLater}
          onContinueFree={onEarlyAdopterDismiss}
        />
      </NavigationContainer>
      </SnowProvider>

      {/* Force update — non-dismissable, sits above everything */}
      {versionCheckResult === 'force' && versionConfig && (
        <ForceUpdateModal
          visible
          message={versionConfig.force_update_message}
        />
      )}

      {/* Soft update — dismissable once per session */}
      {versionCheckResult === 'soft' && versionConfig && !softUpdateDismissedRef.current && (
        <SoftUpdateModal
          visible
          message={versionConfig.soft_update_message}
          onDismiss={() => {
            softUpdateDismissedRef.current = true;
            setVersionCheckResult('ok');
          }}
        />
      )}
    </View>
  );
}

/** Mounts inside AudioPlayerProvider — reads isCaptured from context and shows banner */
function ScreenCaptureGuard() {
  const { isCaptured } = useAudioPlayer();
  return <ScreenCaptureBanner visible={isCaptured} />;
}


export default function App() {
  console.log('🚀 SoundBridge Mobile App Loading...');

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
    BebasNeue_400Regular,
    BarlowCondensed_400Regular,
    BarlowCondensed_400Regular_Italic,
    Cinzel_400Regular,
  });

  // useFonts hangs indefinitely on some Android devices (expo/expo#17876).
  // Render immediately with system-font fallback; Inter loads async in the background.
  const fontTimeout = true;

  // Use environment configuration
  const supabaseUrl = config.supabaseUrl;
  const supabaseAnonKey = config.supabaseAnonKey;
  
  // Stripe publishable key - required for event tickets and tips
  const stripePublishableKey = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || '';
  
  // Log environment status safely
  console.log('🔍 Environment:', config.debugMode ? 'development' : 'production');
  console.log('🔍 API URL:', config.apiUrl);
  console.log('🔍 Supabase URL:', supabaseUrl ? 'SET' : 'NOT SET');
  console.log('🔍 Analytics Enabled:', config.analyticsEnabled);
  console.log('🔍 Debug Mode:', config.debugMode);
  
  if (!stripePublishableKey) {
    console.warn('⚠️ EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY is not set - Stripe features (event tickets, tips) will not work');
  } else {
    console.log('✅ Stripe publishable key loaded - Event tickets and tips are enabled');
  }
  
  // OTA updates are handled natively by checkAutomatically: "ON_LOAD" in app.json.
  // Do NOT fetch updates from JS: fetchUpdateAsync() downloads ~8MB in background,
  // and when it completes RCTFileReaderModule.readAsText crashes (null dispatch queue
  // on iOS 26) — killing the process and interrupting background audio.
  // Diagnostics use embedded-native probe (see otaDiagnosticsService) — safe without fetchUpdateAsync.

  React.useEffect(() => runEmbeddedOtaDiagnosticsOnLaunch(), []);

  // Catch async errors that slip past the error boundary (event handlers, promises)
  React.useEffect(() => {
    const prev = ErrorUtils.getGlobalHandler();
    ErrorUtils.setGlobalHandler((error, isFatal) => {
      console.error('💥 UNHANDLED ERROR:', error?.message, '\n', error?.stack);
      errorTrackingService.captureException(error as Error, { isFatal });
      prev?.(error, isFatal);
    });
  }, []);

  // Track app launch performance
  React.useEffect(() => {
    const trackAppLaunch = performanceMonitoringService.trackScreenRender('AppLaunch');
    trackAppLaunch();
  }, []);

  // Meta (Facebook) App Events — AppOpen every launch, AppInstall once
  React.useEffect(() => {
    metaEventsService.initialize();
  }, []);

  console.log('🔤 fonts:', fontsLoaded, !!fontError, fontTimeout);
  if (!fontsLoaded && !fontError && !fontTimeout) {
    console.log('🔤 Waiting for fonts — dark view');
    return <View style={{ flex: 1, backgroundColor: '#1A1A1A' }} />;
  }
  console.log('🌳 Rendering full app tree');
  
  // Only render StripeProvider if we have a valid publishable key
  const appContent = (
    <>
      <StatusBar style="light" backgroundColor="#1A1A1A" />
      <AppNavigator />
    </>
  );

  // Render Stripe Provider with error handling
  const renderWithStripe = () => {
    if (!stripePublishableKey) {
      console.warn('⚠️ Stripe not configured - running without Stripe support');
      return appContent;
    }

    try {
      return (
        <StripeProvider 
          publishableKey={stripePublishableKey}
          merchantIdentifier="merchant.com.soundbridge.mobile"
          urlScheme="soundbridge"
        >
          {appContent}
        </StripeProvider>
      );
    } catch (error) {
      console.error('❌ Error initializing Stripe, continuing without it:', error);
      return appContent;
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#0A0E1A' }}>
    <SoundBridgeErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <AuthProvider>
            <CollaborationProvider>
              <AudioPlayerProvider>
                <ScreenCaptureGuard />
                <ToastProvider>
                  <CopilotProvider
                    overlay="svg"
                    androidStatusBarVisible={false}
                    backdropColor="rgba(19, 7, 34, 0.9)"
                    verticalOffset={24}
                    arrowColor="#EC4899"
                    tooltipComponent={TourTooltip}
                  >
                    {renderWithStripe()}
                  </CopilotProvider>
                </ToastProvider>
              </AudioPlayerProvider>
            </CollaborationProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </SoundBridgeErrorBoundary>
    </GestureHandlerRootView>
  );
}
