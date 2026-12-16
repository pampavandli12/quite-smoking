import { type AppTheme } from '@/theme';
import {
  AppSymbol,
  appSymbolSource,
  type AppSymbolName,
} from '@/components/AppSymbol';
import { PlantView } from '@/components/PlantView';
import { Appear, PremiumCard } from '@/components/ui';
import { getSmokingSettings } from '@/db/queries';
import { hasSeenOnboarding } from '@/services/onboardingService';
import {
  isPaywallBypassed,
  recordPaywallShown,
  shouldShowRecurringPaywall,
} from '@/services/paywallService';
import { getPlantName } from '@/services/plantService';
import { getUserPreferences } from '@/services/preferencesService';
import PurchaseService, {
  hasActivePremiumEntitlement,
} from '@/services/purchases';
import { URL_LINKS } from '@/utils/constants';
import { formatMoneyFromCents } from '@/utils/currency';
import {
  getFreeTrialLabel,
  getYearlySavingsPercent,
  getYearlySmokingCostCents,
} from '@/utils/paywallOffer';
import {
  parsePaywallPlacement,
  type PaywallPlacement,
} from '@/utils/paywallSchedule';
import { SHOWCASE_PLANT_STAGE } from '@/utils/plant';
import { isUserCancelledPurchaseError } from '@/utils/purchaseErrors';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  Button,
  IconButton,
  Surface,
  Text,
  TouchableRipple,
  useTheme,
} from 'react-native-paper';
import type { PurchasesPackage } from 'react-native-purchases';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAYWALL_BYPASS = isPaywallBypassed();
const STORE_NAME = Platform.OS === 'ios' ? 'the App Store' : 'Google Play';
const PREMIUM_FEATURES: {
  icon: AppSymbolName;
  title: string;
  description: string;
}[] = [
  {
    icon: 'lifebuoy',
    title: 'Unlimited Craving Rescue',
    description: 'Guided breathing whenever an urge hits',
  },
  {
    icon: 'stats',
    title: 'Month & year progress',
    description: 'See your patterns over the long run',
  },
  {
    icon: 'file-document-outline',
    title: 'Weekly PDF reports',
    description: 'Private summaries, made on your phone',
  },
];

function packageLabel(subscriptionPackage: PurchasesPackage) {
  const type = String(subscriptionPackage.packageType).toLowerCase();
  if (type === 'annual') return 'Yearly';
  if (type === 'monthly') return 'Monthly';
  if (type === 'weekly') return 'Weekly';
  if (type === 'three_month') return 'Three months';
  if (type === 'six_month') return 'Six months';
  if (type === 'lifetime') return 'Lifetime';
  return subscriptionPackage.product.title || 'Premium';
}

function isPackageType(item: PurchasesPackage, type: string) {
  return String(item.packageType).toLowerCase() === type;
}

/** "month" or "3 months", to follow "every". */
function periodLabel(period: string | null) {
  if (!period) return '';
  const match = /^P(\d+)([DWMY])$/.exec(period);
  if (!match) return '';
  const amount = Number(match[1]);
  const names: Record<string, [string, string]> = {
    D: ['day', 'days'],
    W: ['week', 'weeks'],
    M: ['month', 'months'],
    Y: ['year', 'years'],
  };
  const name = names[match[2]];
  if (!name) return '';
  return amount === 1 ? name[0] : `${amount} ${name[1]}`;
}

export default function SubscriptionPage() {
  const { paywall, placement: placementParam } = useLocalSearchParams<{
    paywall?: string;
    placement?: string;
  }>();
  const theme = useTheme<AppTheme>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [offeringsLoading, setOfferingsLoading] = useState(true);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [subscriptionPackage, setSubscriptionPackage] =
    useState<PurchasesPackage | null>(null);
  const [plantName, setPlantName] = useState<string | null>(null);
  const [purchaseUnavailableReason, setPurchaseUnavailableReason] = useState('');
  const [placement, setPlacement] = useState<PaywallPlacement>(
    parsePaywallPlacement(placementParam),
  );
  const [onboardingCostLine, setOnboardingCostLine] = useState('');

  const dismissPaywall = useCallback(() => {
    // Locked-feature paywalls return to the screen the user came from.
    if (
      (placement === 'feature' || placement === 'settings') &&
      router.canGoBack()
    ) {
      router.back();
      return;
    }
    router.replace('/(tabs)/home');
  }, [placement]);

  const checkSubscription = useCallback(async () => {
    try {
      const customerInfo = await PurchaseService.getCustomerInfo();
      if (customerInfo && hasActivePremiumEntitlement(customerInfo)) {
        router.replace('/(tabs)/home');
      }
    } catch (error) {
      console.error('Error checking customer information:', error);
    } finally {
      setChecking(false);
    }
  }, []);

  const loadOfferings = useCallback(async () => {
    setOfferingsLoading(true);
    try {
      const availability = PurchaseService.getAvailability();
      if (!availability.available) {
        setPurchaseUnavailableReason(
          availability.reason ??
            'Subscriptions are temporarily unavailable. The free app remains available.',
        );
        setPackages([]);
        setSubscriptionPackage(null);
        return;
      }
      const offering = await PurchaseService.getOfferings();
      const available = offering?.availablePackages ?? [];
      setPurchaseUnavailableReason('');
      setPackages(available);
      setSubscriptionPackage(
        offering?.annual ?? offering?.monthly ?? available[0] ?? null,
      );
    } catch (error) {
      console.error('Error loading offerings:', error);
      setPackages([]);
      setSubscriptionPackage(null);
      setPurchaseUnavailableReason(
        'Subscriptions are temporarily unavailable. The free app remains available.',
      );
    } finally {
      setOfferingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const settings = await getSmokingSettings();
        if (!settings) {
          // A new install: the welcome slides once, then setup.
          router.replace(
            (await hasSeenOnboarding()) ? '/setup-smoking' : '/onboarding',
          );
          return;
        }
        if (PAYWALL_BYPASS) {
          router.replace('/(tabs)/home');
          return;
        }
        let activePlacement = parsePaywallPlacement(placementParam);
        if (paywall !== 'true') {
          if (!(await shouldShowRecurringPaywall())) {
            router.replace('/(tabs)/home');
            return;
          }
          activePlacement = 'recurring';
        }
        setPlacement(activePlacement);
        void recordPaywallShown(activePlacement);
        if (activePlacement === 'onboarding') {
          const yearlyCents = getYearlySmokingCostCents(
            settings.cigarettesPerDay,
            settings.costPerCigaretteCents,
          );
          if (yearlyCents > 0) {
            const { currencyCode } = await getUserPreferences();
            setOnboardingCostLine(
              `At ${settings.cigarettesPerDay} a day, you spend about ${formatMoneyFromCents(
                yearlyCents,
                currencyCode,
                { compact: true },
              )} a year on cigarettes. Premium gives you extra support to keep that money.`,
            );
          }
        }
        setPlantName(await getPlantName());
      } catch (error) {
        console.error('Error preparing Premium screen:', error);
        if (PAYWALL_BYPASS) {
          router.replace('/(tabs)/home');
          return;
        }
      }
      void checkSubscription();
      void loadOfferings();
    })();
  }, [checkSubscription, loadOfferings, paywall, placementParam]);

  const handleSubscribe = async () => {
    if (!subscriptionPackage) {
      Alert.alert(
        'Premium is unavailable',
        'Subscription packages could not be loaded. Please try again.',
      );
      return;
    }
    setLoading(true);
    try {
      const { success, customerInfo, error } =
        await PurchaseService.purchasePackage(subscriptionPackage);
      if (
        success &&
        customerInfo &&
        hasActivePremiumEntitlement(customerInfo)
      ) {
        Alert.alert('Premium is ready', 'Welcome to Quit Smoking Premium.', [
          {
            text: 'Continue',
            onPress: () => router.replace('/(tabs)/home'),
          },
        ]);
      } else if (success && customerInfo) {
        Alert.alert(
          'Purchase needs confirmation',
          'Your store purchase completed, but Premium access has not been confirmed yet. Try Restore purchases in a moment.',
        );
      } else if (error && !isUserCancelledPurchaseError(error)) {
        Alert.alert(
          'Purchase could not be completed',
          'Nothing was charged. Please try again.',
        );
      }
    } catch (error) {
      console.error('Unexpected purchase error:', error);
      Alert.alert(
        'Purchase could not be completed',
        'Nothing was charged. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async () => {
    setLoading(true);
    try {
      const { success, customerInfo, error } =
        await PurchaseService.restorePurchases();
      if (success && customerInfo) {
        if (PurchaseService.isMockMode()) {
          Alert.alert(
            'Development mode',
            'No store purchases are available to restore in development mode.',
          );
        } else if (hasActivePremiumEntitlement(customerInfo)) {
          Alert.alert('Purchase restored', 'Quit Smoking Premium is active.', [
            {
              text: 'Continue',
              onPress: () => router.replace('/(tabs)/home'),
            },
          ]);
        } else {
          Alert.alert(
            'No purchase found',
            'We could not find an active Premium purchase for this store account.',
          );
        }
      } else if (error) {
        Alert.alert('Restore unavailable', 'Please try again in a moment.');
      }
    } catch (error) {
      console.error('Restore error:', error);
      Alert.alert('Restore unavailable', 'Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  const openUrl = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error('Unable to open paywall link:', error);
      Alert.alert('Link unavailable', 'Please try again later.');
    }
  };

  if (checking) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { backgroundColor: theme.colors.background },
        ]}
      >
        <View
          style={[
            styles.loadingIcon,
            { backgroundColor: theme.colors.primaryContainer },
          ]}
        >
          <AppSymbol name='leaf' size={34} color={theme.colors.primary} />
        </View>
        <Text variant='headlineSmall' style={styles.loadingTitle}>
          Quit Smoking
        </Text>
        <ActivityIndicator color={theme.colors.primary} style={styles.spinner} />
        <Text style={{ color: theme.colors.onSurfaceVariant }}>
          Checking Premium access…
        </Text>
        <Button mode='text' onPress={dismissPaywall} style={styles.loadingSkip}>
          Continue with free
        </Button>
      </View>
    );
  }

  const selectedPeriod = periodLabel(
    subscriptionPackage?.product.subscriptionPeriod ?? null,
  );
  const intro = subscriptionPackage?.product.introPrice;
  const trialLabel = getFreeTrialLabel(subscriptionPackage?.product);
  const monthlyPackage = packages.find((item) => isPackageType(item, 'monthly'));
  const priceTerms = subscriptionPackage
    ? `${subscriptionPackage.product.priceString}${
        selectedPeriod ? ` every ${selectedPeriod}` : ''
      }`
    : '';
  const subtitle =
    placement === 'onboarding' && onboardingCostLine
      ? onboardingCostLine
      : 'Extra support for the hard moments, and deeper insight into your progress.';

  const planDetails = (item: PurchasesPackage) => {
    const period = periodLabel(item.product.subscriptionPeriod);
    const trial = getFreeTrialLabel(item.product);
    const isYearly = isPackageType(item, 'annual');
    const savings = isYearly
      ? getYearlySavingsPercent(item.product.price, monthlyPackage?.product.price)
      : null;
    return (
      <>
        <View style={styles.planCopy}>
          <Text variant='titleMedium'>{packageLabel(item)}</Text>
          {isYearly && packages.length > 1 ? (
            <Text
              variant='labelMedium'
              style={[styles.bold, { color: theme.colors.primary }]}
            >
              {savings ? `Best value · Save ${savings}%` : 'Best value'}
            </Text>
          ) : null}
          {trial ? (
            <Text
              variant='labelMedium'
              style={[styles.bold, { color: theme.colors.primary }]}
            >
              {trial} free trial
            </Text>
          ) : null}
          {period ? (
            <Text
              variant='bodySmall'
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              Billed every {period}
            </Text>
          ) : null}
        </View>
        <View style={styles.planPrice}>
          <Text variant='titleLarge' style={styles.price}>
            {item.product.priceString}
          </Text>
          {isYearly && item.product.pricePerMonthString ? (
            <Text
              variant='bodySmall'
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              {item.product.pricePerMonthString} / month
            </Text>
          ) : period ? (
            <Text
              variant='bodySmall'
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              per {period}
            </Text>
          ) : null}
        </View>
      </>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <LinearGradient
          colors={[theme.appColors.plantTop, theme.colors.background]}
          style={[styles.hero, { paddingTop: insets.top + 12 }]}
        >
          <View
            style={[
              styles.halo,
              {
                backgroundColor: theme.dark
                  ? 'rgba(255, 255, 255, 0.05)'
                  : 'rgba(255, 255, 255, 0.55)',
              },
            ]}
          >
            <PlantView size={184} stage={SHOWCASE_PLANT_STAGE} sway />
          </View>
          <IconButton
            accessibilityLabel='Close Premium screen'
            containerColor={theme.colors.elevation.level1}
            icon={appSymbolSource('close')}
            iconColor={theme.colors.onSurface}
            onPress={dismissPaywall}
            size={22}
            style={[styles.close, { top: insets.top + 4 }]}
          />
        </LinearGradient>

        <Appear>
          <View
            style={[
              styles.premiumBadge,
              { backgroundColor: theme.appColors.premiumContainer },
            ]}
          >
            <AppSymbol
              name='crown-outline'
              size={17}
              color={theme.appColors.premium}
            />
            <Text
              variant='labelMedium'
              style={[styles.bold, { color: theme.appColors.premium }]}
            >
              QUIT SMOKING PREMIUM
            </Text>
          </View>
          <Text
            accessibilityRole='header'
            variant='headlineMedium'
            style={styles.title}
          >
            Give {plantName ?? 'your plant'} everything it needs to grow
          </Text>
          <Text
            variant='bodyLarge'
            style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}
          >
            {subtitle}
          </Text>

          <PremiumCard>
            <View style={styles.features}>
              {PREMIUM_FEATURES.map((feature) => (
                <View accessible key={feature.title} style={styles.featureRow}>
                  <View
                    style={[
                      styles.featureIcon,
                      { backgroundColor: theme.colors.primaryContainer },
                    ]}
                  >
                    <AppSymbol
                      name={feature.icon}
                      size={21}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={styles.featureCopy}>
                    <Text variant='titleMedium'>{feature.title}</Text>
                    <Text
                      variant='bodySmall'
                      style={{ color: theme.colors.onSurfaceVariant }}
                    >
                      {feature.description}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </PremiumCard>

          <View style={styles.plans}>
            {offeringsLoading ? (
              <View
                style={[
                  styles.planCard,
                  styles.planContent,
                  {
                    backgroundColor: theme.colors.elevation.level1,
                    borderColor: theme.colors.outlineVariant,
                  },
                ]}
              >
                <ActivityIndicator color={theme.colors.primary} />
                <Text style={{ color: theme.colors.onSurfaceVariant }}>
                  Loading store options…
                </Text>
              </View>
            ) : packages.length === 1 ? (
              <View
                accessible
                style={[
                  styles.planCard,
                  styles.planContent,
                  {
                    backgroundColor: theme.colors.secondaryContainer,
                    borderColor: theme.colors.primary,
                  },
                ]}
              >
                {planDetails(packages[0])}
              </View>
            ) : packages.length > 1 ? (
              packages.map((item) => {
                const selected = subscriptionPackage?.identifier === item.identifier;
                return (
                  <TouchableRipple
                    accessibilityRole='radio'
                    accessibilityState={{ checked: selected }}
                    borderless
                    // Theme in key: Android ripple hosts don't repaint colors
                    // on theme change until pressed.
                    key={`${item.identifier}-${theme.dark ? 'dark' : 'light'}`}
                    onPress={() => setSubscriptionPackage(item)}
                    style={[
                      styles.planCard,
                      {
                        backgroundColor: selected
                          ? theme.colors.secondaryContainer
                          : theme.colors.elevation.level1,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.outlineVariant,
                      },
                    ]}
                  >
                    <View style={styles.planContent}>
                      <View
                        style={[
                          styles.radio,
                          {
                            borderColor: selected
                              ? theme.colors.primary
                              : theme.colors.outline,
                            borderWidth: selected ? 7 : 2,
                          },
                        ]}
                      />
                      {planDetails(item)}
                    </View>
                  </TouchableRipple>
                );
              })
            ) : (
              <View
                style={[
                  styles.planCard,
                  styles.planContent,
                  {
                    backgroundColor: theme.colors.elevation.level1,
                    borderColor: theme.colors.outlineVariant,
                  },
                ]}
              >
                <AppSymbol
                  name='store-alert-outline'
                  size={24}
                  color={theme.colors.onSurfaceVariant}
                />
                <View style={styles.planCopy}>
                  <Text variant='titleSmall'>Store options are unavailable</Text>
                  <Text
                    variant='bodySmall'
                    style={{ color: theme.colors.onSurfaceVariant }}
                  >
                    {purchaseUnavailableReason ||
                      'You can continue using the free app and try again later.'}
                  </Text>
                </View>
                <Button compact onPress={loadOfferings}>
                  Retry
                </Button>
              </View>
            )}
          </View>

          <View
            style={[
              styles.privacy,
              {
                backgroundColor: theme.colors.elevation.level1,
                borderColor: theme.colors.outlineVariant,
              },
            ]}
          >
            <AppSymbol
              name='shield-check-outline'
              size={20}
              color={theme.colors.primary}
            />
            <Text
              variant='bodySmall'
              style={[styles.privacyCopy, { color: theme.colors.onSurfaceVariant }]}
            >
              Your history stays on this phone. {STORE_NAME === 'Google Play' ? STORE_NAME : 'The App Store'} and
              RevenueCat only process your purchase.
            </Text>
          </View>

          <View style={styles.links}>
            <Button compact disabled={loading} mode='text' onPress={handleRestore}>
              Restore purchases
            </Button>
            <Text style={{ color: theme.colors.onSurfaceVariant }}>·</Text>
            <Button compact mode='text' onPress={() => openUrl(URL_LINKS.terms)}>
              Terms
            </Button>
            <Text style={{ color: theme.colors.onSurfaceVariant }}>·</Text>
            <Button compact mode='text' onPress={() => openUrl(URL_LINKS.privacy)}>
              Privacy
            </Button>
          </View>
        </Appear>
      </ScrollView>

      {/* Pinned, so the price and both choices are always on screen. */}
      <Surface
        elevation={2}
        style={[
          styles.ctaBar,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.outlineVariant,
            paddingBottom: Math.max(insets.bottom, 12) + 4,
          },
        ]}
      >
        <Button
          contentStyle={styles.primaryContent}
          disabled={loading || !subscriptionPackage}
          loading={loading}
          mode='contained'
          onPress={handleSubscribe}
          style={styles.primary}
        >
          {loading
            ? 'Processing…'
            : trialLabel
              ? `Start ${trialLabel} free trial`
              : 'Continue with Premium'}
        </Button>
        {priceTerms ? (
          <Text
            variant='bodySmall'
            style={[styles.terms, { color: theme.colors.onSurfaceVariant }]}
          >
            {trialLabel ? `${trialLabel} free trial, then ` : ''}
            {priceTerms}. Cancel anytime in {STORE_NAME}.
            {intro && !trialLabel
              ? ` Introductory offer: ${intro.priceString} for ${intro.cycles} ${
                  intro.cycles === 1 ? 'period' : 'periods'
                }, if eligible.`
              : ''}
          </Text>
        ) : null}
        <Button disabled={loading} mode='text' onPress={dismissPaywall}>
          Not now — continue with free
        </Button>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingBottom: 20, paddingHorizontal: 20 },
  // Full width, behind the status bar.
  hero: { alignItems: 'center', marginHorizontal: -20 },
  halo: {
    alignItems: 'center',
    borderRadius: 120,
    height: 240,
    justifyContent: 'center',
    width: 240,
  },
  close: { margin: 0, position: 'absolute', right: 16 },
  premiumBadge: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 7,
    marginTop: -10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  bold: { fontWeight: '700' },
  title: { marginTop: 14, textAlign: 'center' },
  subtitle: {
    marginBottom: 20,
    marginTop: 8,
    paddingHorizontal: 8,
    textAlign: 'center',
  },
  features: { gap: 18 },
  featureRow: { alignItems: 'center', flexDirection: 'row', gap: 14 },
  featureIcon: {
    alignItems: 'center',
    borderRadius: 21,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  featureCopy: { flex: 1, gap: 1, minWidth: 0 },
  plans: { gap: 10, marginTop: 14 },
  planCard: { borderRadius: 20, borderWidth: 1.5, overflow: 'hidden' },
  planContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  planCopy: { flex: 1, gap: 1, minWidth: 0 },
  planPrice: { alignItems: 'flex-end' },
  price: { fontVariant: ['tabular-nums'] },
  radio: { borderRadius: 11, height: 22, width: 22 },
  privacy: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    padding: 14,
  },
  privacyCopy: { flex: 1 },
  links: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 8,
  },
  ctaBar: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  primary: { borderRadius: 999 },
  primaryContent: { minHeight: 54 },
  terms: { marginTop: 8, textAlign: 'center' },
  loadingContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  loadingIcon: {
    alignItems: 'center',
    borderRadius: 999,
    height: 68,
    justifyContent: 'center',
    width: 68,
  },
  loadingTitle: { fontWeight: '700', marginTop: 16 },
  spinner: { marginBottom: 10, marginTop: 20 },
  loadingSkip: { marginTop: 10 },
});
