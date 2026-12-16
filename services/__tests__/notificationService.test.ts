import * as Notifications from 'expo-notifications';
import { dbGetFirstAsync } from '@/db/client';
import { restoreDailyCheckIn } from '../notificationService';

jest.mock('@/db/client', () => ({ dbGetFirstAsync: jest.fn(), dbRunAsync: jest.fn() }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const preferences = dbGetFirstAsync as jest.Mock;
const permissions = Notifications.getPermissionsAsync as jest.Mock;
const scheduled = Notifications.getAllScheduledNotificationsAsync as jest.Mock;

describe('restoreDailyCheckIn', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    preferences.mockResolvedValue({ enabled: 1, dailyCheckInTime: '20:30' });
    permissions.mockResolvedValue({ granted: true });
    scheduled.mockResolvedValue([]);
  });

  it('schedules an enabled check-in that is missing', async () => {
    await restoreDailyCheckIn(async () => Notifications);
    expect(console.error).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ trigger: { type: 'daily', hour: 20, minute: 30 } }),
    );
  });

  it('still restores it when only the milestone notification is scheduled', async () => {
    scheduled.mockResolvedValue([{ identifier: 'plant-milestone' }]);
    await restoreDailyCheckIn(async () => Notifications);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['it is already scheduled', () => scheduled.mockResolvedValue([{ identifier: 'a' }])],
    ['it is turned off', () => preferences.mockResolvedValue({ enabled: 0, dailyCheckInTime: '20:30' })],
    ['it was never set up', () => preferences.mockResolvedValue(null)],
    ['permission was removed', () => permissions.mockResolvedValue({ granted: false })],
  ])('does nothing when %s', async (_reason, arrange) => {
    arrange();
    await restoreDailyCheckIn(async () => Notifications);
    expect(console.error).not.toHaveBeenCalled();
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});
