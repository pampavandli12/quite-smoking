import { getMetadataValues, setMetadataValues } from '@/db/appMetadata';
import { hasSeenIntro, markIntroSeen } from '../introService';

jest.mock('@/db/appMetadata', () => ({
  getMetadataValues: jest.fn(),
  setMetadataValues: jest.fn(),
}));

const readValues = jest.mocked(getMetadataValues);
const writeValues = jest.mocked(setMetadataValues);

describe('introService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('is unseen until completion is recorded', async () => {
    readValues.mockResolvedValue({});
    await expect(hasSeenIntro()).resolves.toBe(false);

    readValues.mockResolvedValue({ intro_completed_at: '1' });
    await expect(hasSeenIntro()).resolves.toBe(true);
  });

  it('counts as seen when the state cannot be read', async () => {
    readValues.mockRejectedValue(new Error('locked'));
    await expect(hasSeenIntro()).resolves.toBe(true);
  });

  it('records completion and survives a failed write', async () => {
    await markIntroSeen();
    expect(writeValues).toHaveBeenCalledWith({
      intro_completed_at: expect.stringMatching(/^\d+$/),
    });

    writeValues.mockRejectedValue(new Error('locked'));
    await expect(markIntroSeen()).resolves.toBeUndefined();
  });
});
