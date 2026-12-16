import { shouldShowRecurringPaywall } from '@/services/paywallService';
import { isHomeMomentVisible } from '@/services/homeMoments';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Minimum time in the background before a resume counts as a new visit. */
export const RECURRING_PAYWALL_MIN_BACKGROUND_MS = 30 * 60 * 1000;

/**
 * Shows the recurring paywall when the app returns from a long background
 * stay while the user is on Home. It never fires on Rescue or other tabs, so
 * it can't interrupt a craving session. Cold starts are handled by `/`.
 */
export function useRecurringPaywall() {
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    let backgroundedAt: number | null = null;
    let checking = false;

    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundedAt = Date.now();
        return;
      }
      if (state !== 'active' || backgroundedAt === null) return;
      const awayMs = Date.now() - backgroundedAt;
      backgroundedAt = null;
      if (awayMs < RECURRING_PAYWALL_MIN_BACKGROUND_MS) return;
      if (pathnameRef.current !== '/home' || checking) return;

      checking = true;
      void shouldShowRecurringPaywall()
        .then((due) => {
          // Never cover a celebration or check-in; it stays due for the next visit.
          if (due && pathnameRef.current === '/home' && !isHomeMomentVisible()) {
            router.push('/?paywall=true&placement=recurring');
          }
        })
        .finally(() => {
          checking = false;
        });
    });

    return () => subscription.remove();
  }, []);
}
