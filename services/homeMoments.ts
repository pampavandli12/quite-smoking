// Shared between Home's celebrations and sheets and the recurring paywall, so that
// neither ever opens on top of the other.
const SESSION_GAP_MS = 30 * 60 * 1000;

let visible = false;
let session = { bigShown: false, mediumShown: 0 };
let lastActiveAt = Date.now();

export function setHomeMomentVisible(next: boolean) {
  visible = next;
}

export function isHomeMomentVisible() {
  return visible;
}

/** A long break counts as a new session, matching the recurring paywall. */
export function getCelebrationSession(now = Date.now()) {
  if (now - lastActiveAt > SESSION_GAP_MS) {
    session = { bigShown: false, mediumShown: 0 };
  }
  lastActiveAt = now;
  return session;
}

export function recordCelebrationShown(tier: 'big' | 'medium') {
  session =
    tier === 'big'
      ? { ...session, bigShown: true }
      : { ...session, mediumShown: session.mediumShown + 1 };
}
