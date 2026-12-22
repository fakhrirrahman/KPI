export interface RealtimeEventPayload {
  tags: string[];
  ts: number;
}

type RealtimeListener = (event: RealtimeEventPayload) => void;

interface RealtimeHub {
  listeners: Set<RealtimeListener>;
}

const globalForRealtime = globalThis as typeof globalThis & {
  __nsocRealtimeHub?: RealtimeHub;
};

function getHub(): RealtimeHub {
  if (!globalForRealtime.__nsocRealtimeHub) {
    globalForRealtime.__nsocRealtimeHub = {
      listeners: new Set<RealtimeListener>(),
    };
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
