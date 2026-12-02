export interface IReminderService {
  /**
   * Sends the "24 hours" and "15 minutes" reminders that became due since `since`.
   * Safe to call repeatedly: each reminder is only ever created once.
   */
  sendDueReminders(since: Date): Promise<void>;
}
