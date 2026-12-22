"use client";

import * as React from "react";
import type { RealtimeNotificationPayload } from "@/lib/realtime/events";

interface RealtimeMessage {
  tags: string[];
  ts: number;
}

type TagListener = (tags: string[]) => void;
type NotificationListener = (notification: RealtimeNotificationPayload) => void;

const tagListeners = new Set<TagListener>();
const notificationListeners = new Set<NotificationListener>();
let sharedEventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function totalListeners(): number {
  return tagListeners.size + notificationListeners.size;
}

function openSharedEventSource() {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return;
  }
  if (sharedEventSource || totalListeners() === 0) {
    return;
  }

  const es = new EventSource("/api/events");
  sharedEventSource = es;

  es.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as RealtimeMessage;
      if (!Array.isArray(parsed.tags) || parsed.tags.length === 0) return;
      for (const listener of tagListeners) {
        listener(parsed.tags);
      }
    } catch {
      // Abaikan payload non-JSON (mis. heartbeat)
    }
  };

  es.addEventListener("notification", (event) => {
    try {
      const parsed = JSON.parse(
        (event as MessageEvent<string>).data
      ) as RealtimeNotificationPayload;
      if (!parsed || typeof parsed.id !== "number") return;
      for (const listener of notificationListeners) {
        listener(parsed);
      }
    } catch {
      // Abaikan payload rusak
    }
  });

  es.onerror = () => {
    es.close();
    if (sharedEventSource === es) {
      sharedEventSource = null;
    }
    if (totalListeners() > 0 && !reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        openSharedEventSource();
      }, 3000);
    }
  };
}

function closeSharedEventSourceIfIdle() {
  if (totalListeners() > 0) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sharedEventSource) {
    sharedEventSource.close();
    sharedEventSource = null;
  }
}

function matchesTag(incoming: string, watched: string): boolean {
  return incoming === watched || incoming.startsWith(`${watched}:`);
}

/**
 * Berlangganan pembaruan data real-time melalui SSE (`/api/events`).
 * Setiap mutasi server pada tag yang dipantau akan langsung memicu `onSync`
 * tanpa perlu refresh halaman manual.
 */
export function useRealtimeSync(
  watchedTags: readonly string[],
  onSync: () => void,
  options?: { enabled?: boolean; debounceMs?: number }
) {
  const enabled = options?.enabled ?? true;
  const debounceMs = options?.debounceMs ?? 150;
  const tagsKey = watchedTags.join(",");

  const onSyncRef = React.useRef(onSync);
  React.useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  React.useEffect(() => {
    if (!enabled || !tagsKey) return;

    const tags = tagsKey.split(",").filter(Boolean);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let hiddenAt = 0;

    const scheduleSync = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        onSyncRef.current();
      }, debounceMs);
    };

    const listener: TagListener = (incomingTags) => {
      if (incomingTags.some((inc) => tags.some((w) => matchesTag(inc, w)))) {
        scheduleSync();
      }
    };

    tagListeners.add(listener);
    openSharedEventSource();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (
        document.visibilityState === "visible" &&
        hiddenAt > 0 &&
        Date.now() - hiddenAt >= 3000
      ) {
        hiddenAt = 0;
        scheduleSync();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      tagListeners.delete(listener);
      closeSharedEventSourceIfIdle();
    };
  }, [enabled, tagsKey, debounceMs]);
}

/**
 * Berlangganan notifikasi personal real-time dari SSE (`/api/events`)
 * menggunakan koneksi EventSource bersama yang sama.
 */
export function useRealtimeNotifications(
  onNotification: (notification: RealtimeNotificationPayload) => void,
  enabled = true
) {
  const callbackRef = React.useRef(onNotification);
  React.useEffect(() => {
    callbackRef.current = onNotification;
  }, [onNotification]);

  React.useEffect(() => {
    if (!enabled) return;

    const listener: NotificationListener = (notif) => {
      callbackRef.current(notif);
    };

    notificationListeners.add(listener);
    openSharedEventSource();

    return () => {
      notificationListeners.delete(listener);
      closeSharedEventSourceIfIdle();
    };
  }, [enabled]);
}
