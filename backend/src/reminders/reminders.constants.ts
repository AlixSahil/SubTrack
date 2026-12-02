export const REMINDER_QUEUE_NAME = 'reminders';
export const SEND_REMINDER_JOB = 'send-reminder';

export const DEFAULT_REMINDER_LOCAL_HOUR = 9;
export const DEFAULT_REMINDER_LOCAL_MINUTE = 0;

export interface ReminderJobPayload {
  subscriptionId: string;
  userId: string;
  reminderId: string;
  dueDate: string;
  daysBefore: number;
}

export function buildReminderJobId(
  subscriptionId: string,
  dueDate: string,
  daysBefore: number,
): string {
  return `reminder_${subscriptionId}_${dueDate}_${daysBefore}`;
}

export function buildNotificationIdempotencyKey(
  subscriptionId: string,
  dueDate: string,
  daysBefore: number,
): string {
  return `notif_${subscriptionId}_${dueDate}_${daysBefore}`;
}
