const NOTIFICATION_TAG = "potyk-mu-now-playing";
const UNKNOWN_ARTIST = "Неизвестный исполнитель";

export type TrackNotificationInfo = {
  title: string;
  artist?: string | null;
};

export function trackNotificationContent(track: TrackNotificationInfo): {
  title: string;
  body: string;
} {
  return {
    title: track.title.trim() || "Без названия",
    body: track.artist?.trim() || UNKNOWN_ARTIST,
  };
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!("Notification" in globalThis)) {
    return false;
  }
  if (Notification.permission === "granted") {
    return true;
  }
  if (Notification.permission === "denied") {
    return false;
  }
  const permission = await Notification.requestPermission();
  return permission === "granted";
}

export async function showTrackNotification(track: TrackNotificationInfo): Promise<void> {
  const allowed = await ensureNotificationPermission();
  if (!allowed) {
    return;
  }
  const content = trackNotificationContent(track);
  new Notification(content.title, {
    body: content.body,
    tag: NOTIFICATION_TAG,
  });
}
