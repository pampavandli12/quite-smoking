# RevenueCat Smoke Test

Test through a Play-distributed closed-test build when validating real billing.
Keep entitlement `QuitSmoke Pro` and `PAYWALL_BYPASS=false`.

- [ ] A production-like build with a missing, placeholder, or `test_` key keeps
      the free app usable and makes purchase actions explicitly unavailable.
- [ ] A closed-test build uses an `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`
      beginning with `goog_`.
- [ ] Real-paywall build routes users without settings to the welcome slides once, then
      to setup.
- [ ] Inactive configured user sees the current offering and price.
- [ ] Store-displayed localized price and renewal period match the configured
      Google Play product and base plan.
- [ ] Cancellation leaves the user on the paywall without a failure alert.
- [ ] Purchase failure shows the existing generic failure alert.
- [ ] Purchase success is accepted only when `QuitSmoke Pro` is active, then
      shows the success alert and continues to Home.
- [ ] Restore with entitlement succeeds and continues to Home.
- [ ] Restore without entitlement shows “No Purchases Found”.
- [ ] Restore service failure shows an explicit failure alert.
- [ ] Active entitlement routes directly to Home on restart.
- [ ] Settings refreshes access after purchase, cancellation, expiry, and
      returning to the foreground.
- [ ] “Manage subscription” opens Google Play Subscription Center.
- [ ] Purchase, restore, expiry, offline startup, reinstall, and a second device
      behave as expected.
- [ ] Production logs contain no serialized customer information.

## Paywall placements

- [ ] Fresh install: finishing setup opens the onboarding paywall with the
      yearly cigarette cost line. "Not now" goes to Home.
- [ ] Editing the baseline later from Settings returns to Home without a
      paywall.
- [ ] A second cold start on the same day shows no paywall. On the next day,
      the first cold start shows the recurring paywall once.
- [ ] On a new day, returning to Home after 30+ minutes in the background shows
      the paywall. Returning while on Rescue never does.
- [ ] Free gates: Month/Year stats, the 4th Rescue session in total (no weekly
      reset), Pattern insights and PDF export all open the paywall. Closing it
      returns to that screen.
- [ ] The store's single plan shows one card with its price and billing period, and
      no selection control, "Best value" or trial wording.
- [ ] The headline uses the plant's name, or "your plant" when it has none.
- [ ] If the store can't be reached, the card offers Retry, "Continue with Premium"
      is disabled, and "Not now" still works.
- [ ] The price and both buttons stay visible with 1.5x system text.
- [ ] A base plan with a free trial shows "Start N-day free trial" and the
      "then {price}" terms. Without a trial it shows "Continue with Premium".
- [ ] With an active entitlement, no automatic paywall ever appears and all
      gates are unlocked.
- [ ] `PAYWALL_BYPASS=true` never shows any paywall.

Never store RevenueCat dashboard secrets or service-account JSON in this
repository.
