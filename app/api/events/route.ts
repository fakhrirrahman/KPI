import type { NextRequest } from "next/server";
import { requireApiAuth } from "@/app/api/_http/auth";
import { AppError } from "@/app/api/_http/errors";
import { fail } from "@/app/api/_http/response";
import {
  subscribeRealtimeEvents,
  subscribeUserNotifications,
} from "@/lib/realtime/events";

const HEARTBEAT_INTERVAL_MS = 25_000;

export async function GET(request: NextRequest) {
  let userId: number;
  try {
    const auth = await requireApiAuth(request);
    userId = auth.userId;
  } catch (error) {
    if (error instanceof AppError) {
      return fail(error.message, error.statusCode, error.code);
    }
    return fail("Unauthorized", 401, "UNAUTHORIZED");
  }

  const encoder = new TextEncoder();
  let cleanup: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const sendChunk = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closeAll();
        }
      };

      const unsubscribeTags = subscribeRealtimeEvents((event) => {
        sendChunk(`data: ${JSON.stringify(event)}\n\n`);
      });

      const unsubscribeNotifications = subscribeUserNotifications(
        userId,
        (notification) => {
          sendChunk(
            `event: notification\ndata: ${JSON.stringify(notification)}\n\n`
          );
        }
      );

      const heartbeat = setInterval(() => {
        sendChunk(`: ping ${Date.now()}\n\n`);
      }, HEARTBEAT_INTERVAL_MS);

      const closeAll = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribeTags();
        unsubscribeNotifications();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      cleanup = closeAll;
      request.signal.addEventListener("abort", closeAll, { once: true });

      // Kirim sinyal awal agar koneksi SSE langsung aktif
      sendChunk(`event: ready\ndata: {"ts":${Date.now()}}\n\n`);
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
