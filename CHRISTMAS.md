Context briefing
- This is the mobile app (Expo / React Native). The web session is building the same feature on the website (snowfall and a one-time greeting card) and a separate session is sending a Christmas push notification. Do not touch the web code or the push sending. Do not touch payments, tips, payouts, RevenueCat or sign-in logic. Branch from main: feat/christmas-mobile.

Task: a light Christmas touch in the app.
1. Snowfall: a subtle snow overlay on the main screens, using what we already have (for example react-native-reanimated). Add no new native dependency without asking me, because a native change needs a store release.
   - About 20 slow flakes. Pointer events pass through. It must not drop frames.
   - Respect the system "reduce motion" setting.
   - NOT shown on tipping, checkout, payment, subscription, sign-in or settings screens.
   - Stop when the app is in the background.
2. Date window: one constant for start (2026-12-24) and end (2027-01-02, inclusive). Outside it nothing renders.
3. Greeting card: shown once per user (remember with AsyncStorage), small and dismissible, on the home screen only. Text:
   Title: The bells are ringing
   Body: The choirs are singing. Merry Christmas! In 2027 we're on the road to 100,000 users, and you're on it. Justice
4. A "turn off snow" option in settings, remembered.
5. Shipping: tell me whether we use EAS Update (over-the-air). Everything above must be JavaScript only so that it can ship over the air. If it needs a native change, stop and tell me, because a store release will not clear review in time for today.
6. Tests for the date window and the excluded screens. Commit locally. No push, build or publish until I approve.