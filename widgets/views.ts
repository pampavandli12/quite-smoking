// What a placed widget is currently showing. Shared by every widget size that has
// click handling; the small widget only ever shows 'default' or 'error'.
export type ErrorView = {
  kind: 'error';
  title: string;
  message: string;
  // Re-sent as-is when the user taps "Try again".
  retryAction: string;
  retryData?: Record<string, unknown>;
};

export type WidgetView =
  | { kind: 'default' }
  | { kind: 'picker' }
  | { kind: 'confirmation'; triggerLabel: string; logId: number }
  | ErrorView;

export const LOAD_ERROR_VIEW: ErrorView = {
  kind: 'error',
  title: 'Couldn’t load',
  message: 'Your entries are safe.',
  retryAction: 'REFRESH',
};
