import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';
import { hasSeenOnboarding, recordOnboardingShown } from '../onboardingService';

const mockValues: Record<string, string> = {};
jest.mock('@/db/appMetadata', () => ({
  getMetadataValues: jest.fn(async () => ({ ...mockValues })),
  setMetadataValues: jest.fn(async (values: Record<string, string>) => {
    Object.assign(mockValues, values);
  }),
}));

describe('welcome slides', () => {
  it('are shown only once', async () => {
    await expect(hasSeenOnboarding()).resolves.toBe(false);
    await recordOnboardingShown();
    await expect(hasSeenOnboarding()).resolves.toBe(true);
  });

  it('never block the app when their state cannot be read or saved', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    (getMetadataValues as jest.Mock).mockRejectedValueOnce(new Error('locked'));
    (setMetadataValues as jest.Mock).mockRejectedValueOnce(new Error('locked'));
    await expect(hasSeenOnboarding()).resolves.toBe(true);
    await expect(recordOnboardingShown()).resolves.toBeUndefined();
  });
});
