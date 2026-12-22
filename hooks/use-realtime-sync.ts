"use client";

import * as React from "react";
import type { RealtimeNotificationPayload } from "@/lib/realtime/events";

interface RealtimeMessage {
  tags: string[];
  ts: number;
}

type BroadcastEnvelope =
  | { kind: "tags"; tags: string[] }
  | { kind: "notification"; payload: RealtimeNotificationPayload };

type TagListener = (tags: string[]) => void;
type NotificationListener = (notification: RealtimeNotificationPayload) => void;

const BROADCAST_CHANNEL_NAME = "nsoc-pulse-realtime-v1";
const LEADER_LOCK_NAME = "nsoc-pulse-sse-leader-v1";

const tagListeners = new Set<TagListener>();
const notificationListeners = new Set<NotificationListener>();

let sharedEventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let broadcastChannel: BroadcastChannel | null = null;
let lockAbortController: AbortController | null = null;
let releaseLeaderLock: (() => void) | null = null;
let isTransportActive = false;
let isSseLeader = false;
let unloadBound = false;

function totalListeners(): number {
  return tagListeners.size + notificationListeners.size;
}

function dispatchTagsLocally(tags: string[]) {
  if (tags.length === 0) return;
  for (const listener of tagListeners) {
    listener(tags);
  }
}

function dispatchNotificationLocally(payload: RealtimeNotificationPayload) {
  for (const listener of notificationListeners) {
    listener(payload);
  }
}

function postToPeerTabs(envelope: BroadcastEnvelope) {
  try {
    broadcastChannel?.postMessage(envelope);
  } catch {
    // Abaikan jika channel sudah ditutup
  }
}

function closeEventSourceOnly() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (sharedEventSource) {
    sharedEventSource.close();
    sharedEventSource = null;
  }
}

function openLeaderEventSource() {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return;
  }
  if (!isTransportActive || !isSseLeader || sharedEventSource) {
    return;
  }

  const es = new EventSource("/api/events");
  sharedEventSource = es;

  es.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as RealtimeMessage;
      if (!Array.isArray(parsed.tags) || parsed.tags.length === 0) return;
      dispatchTagsLocally(parsed.tags);
      postToPeerTabs({ kind: "tags", tags: parsed.tags });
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
      dispatchNotificationLocally(parsed);
      postToPeerTabs({ kind: "notification", payload: parsed });
    } catch {
      // Abaikan payload rusak
    }
  });

  es.onerror = () => {
    es.close();
    if (sharedEventSource === es) {
      sharedEventSource = null;
    }
    if (isTransportActive && isSseLeader && !reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        openLeaderEventSource();
      }, 3000);
    }
  };
}

function teardownTransport() {
  isTransportActive = false;
  isSseLeader = false;
  closeEventSourceOnly();

  if (lockAbortController) {
    lockAbortController.abort();
    lockAbortController = null;
  }
  if (releaseLeaderLock) {
    releaseLeaderLock();
    releaseLeaderLock = null;
  }
  if (broadcastChannel) {
    broadcastChannel.close();
    broadcastChannel = null;
  }
}

function ensureUnloadHandler() {
  if (unloadBound || typeof window === "undefined") return;
  unloadBound = true;
  // Bebaskan koneksi SSE dan lock seketika saat tab ditutup / refresh
  window.addEventListener("pagehide", () => {
    teardownTransport();
  });
}

function startTransport() {
  if (typeof window === "undefined" || totalListeners() === 0) return;
  if (isTransportActive) return;

  ensureUnloadHandler();
  isTransportActive = true;

  const canCoordinateAcrossTabs =
    typeof BroadcastChannel !== "undefined" &&
    typeof navigator !== "undefined" &&
    "locks" in navigator &&
    typeof navigator.locks?.request === "function";

  if (!canCoordinateAcrossTabs) {
    isSseLeader = true;
    openLeaderEventSource();
    return;
  }

  const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
  broadcastChannel = channel;
  channel.onmessage = (event: MessageEvent<BroadcastEnvelope>) => {
    const msg = event.data;
    if (!msg) return;
    if (msg.kind === "tags") {
      dispatchTagsLocally(msg.tags);
    } else if (msg.kind === "notification") {
      dispatchNotificationLocally(msg.payload);
    }
  };

  // Hanya 1 tab pemenang Web Lock yang membuka koneksi SSE `/api/events`.
  // Tab lain menerima event lewat BroadcastChannel tanpa memakan slot HTTP/1.1.
  const controller = new AbortController();
  lockAbortController = controller;

  void navigator.locks
    .request(
      LEADER_LOCK_NAME,
      { signal: controller.signal },
      () =>
        new Promise<void>((resolve) => {
          if (!isTransportActive) {
            resolve();
            return;
          }
          releaseLeaderLock = resolve;
          isSseLeader = true;
          openLeaderEventSource();
        })
    )
    .catch(() => {
      // Lock dibatalkan normal saat komponen unmount atau tab ditutup
    });
}

function stopTransportIfIdle() {
  if (totalListeners() > 0) return;
  teardownTransport();
}

function matchesTag(incoming: string, watched: string): boolean {
  return incoming === watched || incoming.startsWith(`${watched}:`);
}

/**
 * Berlangganan pembaruan data real-time melalui SSE (`/api/events`).
 * Menggunakan 1 koneksi SSE bersama lintas tab via Web Locks + BroadcastChannel
 * agar tidak menghabiskan batas 6 koneksi HTTP/1.1 browser.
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
    startTransport();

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
      stopTransportIfIdle();
    };
  }, [enabled, tagsKey, debounceMs]);
}

/**
 * Berlangganan notifikasi personal real-time dari SSE (`/api/events`)
 * menggunakan koneksi bersama lintas tab yang sama.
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
    startTransport();

    return () => {
      notificationListeners.delete(listener);
      stopTransportIfIdle();
    };
  }, [enabled]);
}
