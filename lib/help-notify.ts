import "server-only";

export type HelpNotification = { profileId: string; from: "parent" | "caregiver" };

/**
 * Called after a help message is committed. Milestone 1: in-app only (clients poll), so this is a
 * no-op hook. Milestone 2 sends push notifications here via next/server `after()`.
 */
export function notifyHelpMessage(notification: HelpNotification): void {
  void notification;
}
