import type { PlantModel } from '@/utils/plant';

const REMINDER_HOUR = 9;

export type MilestoneReminder = { at: number; title: string; body: string };

/**
 * Tomorrow morning's notification, if the next stage could be reached by then.
 * A day with logs inside the target counts by itself, so growth is certain. A quiet day
 * still needs the user's answer, so the text invites them to check in instead.
 */
export function getMilestoneReminder(
  model: PlantModel,
  plantName: string | null,
  now: number,
): MilestoneReminder | null {
  if (!model.nextStage || model.state === 'thirsty') return null;

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(REMINDER_HOUR, 0, 0, 0);
  const at = tomorrow.getTime();
  const name = plantName ?? 'Your plant';
  const needed = model.nextStage.minGoodDays - model.countedGoodDays;

  if (model.todayCount > 0 && needed <= 1) {
    const days = model.nextStage.minGoodDays;
    return {
      at,
      title: `${name} just grew`,
      body: `${days} good ${days === 1 ? 'day' : 'days'}. Come and see.`,
    };
  }
  if (model.unansweredDays.length + 1 >= needed) {
    return {
      at,
      title: 'How did yesterday go?',
      body: `${name} is close to its next stage. Check in to help it grow.`,
    };
  }
  return null;
}
