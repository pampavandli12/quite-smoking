import { dbGetFirstAsync, dbRunAsync } from '@/db/client';
import { emitDataChange } from '@/services/dataEvents';
import type { MutationResult } from '@/services/types';

export type NotificationPreferences = {
  enabled: number;
  dailyCheckInTime: string | null;
  milestoneEnabled: number;
  riskWindowEnabled: number;
  planRemindersEnabled: number;
};

/** The one milestone notification. It must never be mistaken for the daily check-in. */
export const MILESTONE_NOTIFICATION_ID = 'plant-milestone';

export async function loadNotifications() {
  try {
    return await import('expo-notifications');
  } catch (error) {
    throw new Error(
      'Notifications require a rebuilt development client.',
      { cause: error },
    );
  }
}

export function getNotificationPreferences() {
  return dbGetFirstAsync<NotificationPreferences>(
    `SELECT enabled, daily_check_in_time AS dailyCheckInTime,
       milestone_enabled AS milestoneEnabled,
       risk_window_enabled AS riskWindowEnabled,
       plan_reminders_enabled AS planRemindersEnabled
     FROM notification_preferences WHERE id = 1`,
  );
}

function scheduleDailyCheckIn(
  Notifications: typeof import('expo-notifications'),
  time: string,
) {
  const [hour, minute] = time.split(':').map(Number);
  return Notifications.scheduleNotificationAsync({
    content: {
      title: 'A moment for yourself',
      body: 'Check in with your plan and notice how you are feeling.',
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute },
  });
}

// expo-notifications 58 cannot read reminders saved by the SDK 54 app: after an update they
// never appear, though the preference still says they are on. Unreadable reminders are left
// out of the scheduled list, so an empty list means the check-in must be scheduled again.
export async function restoreDailyCheckIn(
  load: () => Promise<typeof import('expo-notifications')> = loadNotifications,
) {
  try {
    const preferences = await getNotificationPreferences();
    if (!preferences?.enabled || !preferences.dailyCheckInTime) return;

    const Notifications = await load();
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    if (scheduled.some((item) => item.identifier !== MILESTONE_NOTIFICATION_ID)) return;

    await scheduleDailyCheckIn(Notifications, preferences.dailyCheckInTime);
  } catch (error) {
    console.error('Unable to restore the daily check-in:', error);
  }
}

export async function enableDailyCheckIn(
  time: string,
): Promise<MutationResult> {
  try {
    const Notifications = await loadNotifications();
    const permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) {
      return { success: false, error: new Error('Notification permission denied.') };
    }
    await Notifications.cancelAllScheduledNotificationsAsync();
    await scheduleDailyCheckIn(Notifications, time);
    await dbRunAsync(
      `INSERT INTO notification_preferences (
        id, enabled, daily_check_in_time, updated_at
       ) VALUES (1, 1, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         enabled = 1, daily_check_in_time = excluded.daily_check_in_time,
         updated_at = excluded.updated_at`,
      [time, Date.now()],
    );
    emitDataChange('preferences');
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error };
  }
}

export async function disableNotifications(): Promise<MutationResult> {
  try {
    const Notifications = await loadNotifications();
    await Notifications.cancelAllScheduledNotificationsAsync();
    await dbRunAsync(
      `UPDATE notification_preferences SET enabled = 0, updated_at = ? WHERE id = 1`,
      [Date.now()],
    );
    emitDataChange('preferences');
    return { success: true, data: undefined };
  } catch (error) {
    return { success: false, error };
  }
}
