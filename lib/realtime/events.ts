export interface RealtimeEventPayload {
  tags: string[];
  ts: number;
}

export interface RealtimeNotificationPayload {
  id: number;
  type: string;
  severity: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  title: string;
  message: string;
  href: string | null;
  entityType: string | null;
  entityId: string | null;
  actorName: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

type RealtimeListener = (event: RealtimeEventPayload) => void;
type NotificationListener = (notification: RealtimeNotificationPayload) => void;

interface RealtimeHub {
  listeners: Set<RealtimeListener>;
  userNotificationListeners: Map<number, Set<NotificationListener>>;
}

const globalForRealtime = globalThis as typeof globalThis & {
  __nsocRealtimeHub?: RealtimeHub;
};

function getHub(): RealtimeHub {
  if (!globalForRealtime.__nsocRealtimeHub) {
    globalForRealtime.__nsocRealtimeHub = {
      listeners: new Set<RealtimeListener>(),
      userNotificationListeners: new Map<number, Set<NotificationListener>>(),
    };
  }
  if (!globalForRealtime.__nsocRealtimeHub.userNotificationListeners) {
    globalForRealtime.__nsocRealtimeHub.userNotificationListeners = new Map();
  }
  return globalForRealtime.__nsocRealtimeHub;
}

/**
 * Mengirimkan event perubahan data secara real-time ke seluruh klien SSE aktif.
 */
export function publishRealtimeTags(tags: readonly string[]): void {
  if (tags.length === 0) return;
  const hub = getHub();
  if (hub.listeners.size === 0) return;

  const event: RealtimeEventPayload = {
    tags: Array.from(new Set(tags)),
    ts: Date.now(),
  };

  for (const listener of hub.listeners) {
    try {
      listener(event);
    } catch {
      // Abaikan listener yang sudah terputus
    }
  }
}

export function subscribeRealtimeEvents(
  listener: RealtimeListener
): () => void {
  const hub = getHub();
  hub.listeners.add(listener);
  return () => {
    hub.listeners.delete(listener);
  };
}

/**
 * Mendorong notifikasi privat secara real-time hanya ke koneksi SSE milik userId tertentu.
 */
export function publishUserNotification(
  userId: number,
  notification: RealtimeNotificationPayload
): void {
  const hub = getHub();
  const listeners = hub.userNotificationListeners.get(userId);
  if (!listeners || listeners.size === 0) return;

  for (const listener of listeners) {
    try {
      listener(notification);
    } catch {
      // Abaikan listener yang sudah terputus
    }
  }
}

export function subscribeUserNotifications(
  userId: number,
  listener: NotificationListener
): () => void {
  const hub = getHub();
  let set = hub.userNotificationListeners.get(userId);
  if (!set) {
    set = new Set<NotificationListener>();
    hub.userNotificationListeners.set(userId, set);
  }
  set.add(listener);

  return () => {
    const current = hub.userNotificationListeners.get(userId);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      hub.userNotificationListeners.delete(userId);
    }
  };
}
