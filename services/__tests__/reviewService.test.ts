import { isReviewDue } from '../reviewService';

jest.mock('@/db/appMetadata', () => ({
  getMetadataValues: jest.fn(),
  setMetadataValues: jest.fn(),
}));

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

describe('isReviewDue', () => {
  it('asks only at 3, 7 and 30 good days', () => {
    const stages = Array.from({ length: 11 }, (_, stage) => stage);
    expect(stages.filter((stage) => isReviewDue(stage, null, NOW))).toEqual([2, 3, 6]);
  });

  it('waits 30 days between requests', () => {
    expect(isReviewDue(3, NOW - 29 * DAY, NOW)).toBe(false);
    expect(isReviewDue(3, NOW - 30 * DAY, NOW)).toBe(true);
  });
});
