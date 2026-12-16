import { addDays, dayStart } from '../dayKey';
import { getMilestoneReminder } from '../milestoneReminder';
import { computePlant } from '../plant';

const TODAY = '2026-12-16';
const NOW = dayStart(TODAY) + 20 * 3_600_000;

function remind(goodDays: number, todayCount: number, unanswered = 0) {
  const model = computePlant({
    logDays: todayCount > 0 ? [{ day: TODAY, count: todayCount }] : [],
    checkIns: Array.from({ length: goodDays }, (_, index) => ({
      day: addDays(TODAY, -(index + 1 + unanswered)),
      status: 'on_track' as const,
    })),
    baselines: [
      { createdAt: dayStart(addDays(TODAY, -60)), cigarettesPerDay: 5, costPerCigaretteCents: 100 },
    ],
    plans: [],
    weeks: [],
    rescues: 0,
    today: TODAY,
    now: NOW,
    bestGoodDays: 0,
    setupDay: addDays(TODAY, -60),
    skippedThrough: null,
  });
  return getMilestoneReminder(model, 'Basil', NOW);
}

describe('getMilestoneReminder', () => {
  it('promises growth only when today already counts as a good day', () => {
    const reminder = remind(2, 1);
    expect(reminder?.title).toBe('Basil just grew');
    expect(reminder?.at).toBe(new Date(2026, 11, 17, 9).getTime());
  });

  it('asks for a check-in when the day still needs an answer', () => {
    expect(remind(2, 0)?.title).toBe('How did yesterday go?');
    expect(remind(1, 1, 1)?.title).toBe('How did yesterday go?');
  });

  it('stays silent after a slip or when the next stage is further away', () => {
    expect(remind(2, 5)).toBeNull();
    expect(remind(8, 0)).toBeNull();
  });
});
