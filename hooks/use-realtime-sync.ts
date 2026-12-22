"use client";

import * as React from "react";

interface RealtimeMessage {
  tags: string[];
  ts: number;
}

type ClientListener = (tags: string[]) => void;

const clientListeners = new Set<ClientListener>();
let sharedEventSource: EventSource | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function openSharedEventSource() {
  if (typeof window === "undefined" || typeof EventSource === "undefined") {
    return;
  }
  if (sharedEventSource || clientListeners.size === 0) {
    return;
  }

  const es = new EventSource("/api/events");
  sharedEventSource = es;

  es.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data) as RealtimeMessage;
      if (!Array.isArray(parsed.tags) || parsed.tags.length === 0) return;
      for (const listener of clientListeners) {
        listener(parsed.tags);
      }
    } catch {
      // Abaikan payload non-JSON (mis. heartbeat)
    }
  };

  es.onerror = () => {
    es.close();
    if (sharedEventSource === es) {
      sharedEventSource = null;
    }
    if (clientListeners.size > 0 && !reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        openSharedEventSource();
      }, 3000);
    }
  };
}

function closeSharedEventSourceIfIdle() {
  if (clientListeners.size > 0) return;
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

    const listener: ClientListener = (incomingTags) => {
      if (
        incomingTags.some((inc) => tags.some((w) => matchesTag(inc, w)))
      ) {
        scheduleSync();
      }
    };

    clientListeners.add(listener);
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
      clientListeners.delete(listener);
      closeSharedEventSourceIfIdle();
    };
  }, [enabled, tagsKey, debounceMs]);
}
