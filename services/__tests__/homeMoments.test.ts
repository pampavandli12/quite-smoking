import { getCelebrationSession, recordCelebrationShown } from '../homeMoments';

describe('celebration session', () => {
  it('remembers what was shown until a 30-minute break', () => {
    const now = Date.now();
    getCelebrationSession(now);
    recordCelebrationShown('big');
    recordCelebrationShown('medium');

    expect(getCelebrationSession(now + 60_000)).toEqual({ bigShown: true, mediumShown: 1 });
    expect(getCelebrationSession(now + 60_000 + 31 * 60_000)).toEqual({
      bigShown: false,
      mediumShown: 0,
    });
  });
});
