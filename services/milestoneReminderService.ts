import { subscribeToDataChanges } from '@/services/dataEvents';
import { getHomeSnapshot } from '@/services/homeSnapshotService';
import {
  getNotificationPreferences,
  loadNotifications,
  MILESTONE_NOTIFICATION_ID,
} from '@/services/notificationService';
import { getMilestoneReminder } from '@/utils/milestoneReminder';

async function refresh() {
  const preferences = await getNotificationPreferences();
  // Off unless the user turned notifications on. This never asks for permission.
  if (!preferences?.enabled) return;

  const Notifications = await loadNotifications();
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const { plant } = await getHomeSnapshot();
  const reminder =
    plant?.celebrationsEnabled && preferences.milestoneEnabled !== 0
      ? getMilestoneReminder(plant.model, plant.name, Date.now())
      : null;

  await Notifications.cancelScheduledNotificationAsync(MILESTONE_NOTIFICATION_ID);
  if (!reminder) return;
  await Notifications.scheduleNotificationAsync({
    identifier: MILESTONE_NOTIFICATION_ID,
    content: { title: reminder.title, body: reminder.body },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminder.at,
    },
  });
}

let queue = Promise.resolve();

export function refreshMilestoneReminder() {
  queue = queue
    .then(refresh)
    .catch((error) => console.error('Unable to update the milestone reminder:', error));
  return queue;
}

export function whenMilestoneReminderUpdated() {
  return queue;
}

// Also runs when Android starts only the widget task, so a cigarette logged from a
// widget can withdraw a "just grew" notification that is no longer true.
subscribeToDataChanges(() => void refreshMilestoneReminder());
