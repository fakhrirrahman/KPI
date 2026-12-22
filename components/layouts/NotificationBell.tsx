"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  Info,
  XCircle,
} from "lucide-react";
import type { NotificationDto } from "@/app/api/notifications/payload/notification.payload";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "@/components/ui/toast";
import { useRealtimeNotifications } from "@/hooks/use-realtime-sync";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
  initialUnreadCount?: number;
}

function formatRelativeTimeId(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return new Date(ts).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function SeverityIcon({ severity }: { severity: NotificationDto["severity"] }) {
  switch (severity) {
    case "SUCCESS":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--pulse-ok-bg)] text-[var(--pulse-ok-text)]">
          <CheckCircle2 aria-hidden="true" className="size-4" />
        </span>
      );
    case "WARNING":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--pulse-warn-bg)] text-[var(--pulse-warn-text)]">
          <AlertTriangle aria-hidden="true" className="size-4" />
        </span>
      );
    case "ERROR":
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-[var(--pulse-bad-bg)] text-[var(--pulse-bad-text)]">
          <XCircle aria-hidden="true" className="size-4" />
        </span>
      );
    default:
      return (
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-primary/10 text-primary">
          <Info aria-hidden="true" className="size-4" />
        </span>
      );
  }
}

function mapSeverityToToastType(
  severity: NotificationDto["severity"]
): "success" | "warning" | "error" | "info" {
  switch (severity) {
    case "SUCCESS":
      return "success";
    case "WARNING":
      return "warning";
    case "ERROR":
      return "error";
    default:
      return "info";
  }
}

export function NotificationBell({
  initialUnreadCount = 0,
}: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const [items, setItems] = React.useState<NotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);
  const [loading, setLoading] = React.useState(false);
  const [hasLoaded, setHasLoaded] = React.useState(false);
  const [markingAll, setMarkingAll] = React.useState(false);

  const fetchNotifications = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications?limit=30", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok: boolean;
        data?: { items: NotificationDto[]; unreadCount: number };
      };
      if (json.ok && json.data) {
        setItems(json.data.items);
        setUnreadCount(json.data.unreadCount);
        setHasLoaded(true);
      }
    } catch {
      // Pertahankan state terakhir jika offline sesaat
    } finally {
      setLoading(false);
    }
  }, []);

  // Terima notifikasi real-time lewat koneksi SSE /api/events
  useRealtimeNotifications((incoming) => {
    setItems((prev) => {
      if (prev.some((n) => n.id === incoming.id)) return prev;
      return [incoming, ...prev].slice(0, 30);
    });
    if (!incoming.isRead) {
      setUnreadCount((prev) => prev + 1);
    }

    toast.add({
      title: incoming.title,
      description: incoming.message,
      type: mapSeverityToToastType(incoming.severity),
    });
  });

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      void fetchNotifications();
    }
  }

  async function handleMarkRead(item: NotificationDto) {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? { ...n, isRead: true, readAt: new Date().toISOString() }
            : n
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));

      try {
        await fetch(`/api/notifications/${item.id}/read`, {
          method: "PATCH",
        });
      } catch {
        // Sync ulang jika gagal
        void fetchNotifications();
      }
    }

    if (item.href) {
      setOpen(false);
      router.push(item.href);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt: nowIso }))
    );
    setUnreadCount(0);

    try {
      await fetch("/api/notifications/read-all", { method: "PATCH" });
    } catch {
      void fetchNotifications();
    } finally {
      setMarkingAll(false);
    }
  }

  const visibleItems =
    filter === "unread" ? items.filter((n) => !n.isRead) : items;

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        aria-label={
          unreadCount > 0
            ? `Notifikasi (${unreadCount} belum dibaca)`
            : "Notifikasi"
        }
        title="Notifikasi"
        className="relative grid size-11 shrink-0 place-items-center rounded-[10px] border border-border bg-card text-foreground transition-colors hover:border-primary hover:text-[var(--pulse-red-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-10"
      >
        <Bell aria-hidden="true" className="size-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-bold text-primary-foreground shadow-sm ring-2 ring-background">
            {badgeLabel}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[calc(100vw-2rem)] max-w-[400px] gap-0 overflow-hidden rounded-[14px] border border-border bg-card p-0 shadow-xl ring-0"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-sm font-bold text-foreground">Notifikasi</h2>
            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary/15 px-1.5 font-mono text-[11px] font-bold text-primary">
                {unreadCount}
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              disabled={markingAll}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
            >
              <CheckCheck aria-hidden="true" className="size-3.5" />
              <span>Tandai semua dibaca</span>
            </button>
          )}
        </div>

        {/* Filter pills */}
        <div className="flex items-center gap-1.5 border-b border-border/70 bg-muted/30 px-4 py-2">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              filter === "all"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium transition-colors",
              filter === "unread"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            Belum dibaca {unreadCount > 0 ? `(${unreadCount})` : ""}
          </button>
        </div>

        {/* List */}
        <div className="max-h-[420px] overflow-y-auto divide-y divide-border/60">
          {loading && !hasLoaded ? (
            <div className="flex flex-col gap-3 p-4">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <div className="size-8 shrink-0 animate-pulse rounded-[10px] bg-muted" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-full animate-pulse rounded bg-muted/70" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
              <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
                <BellOff aria-hidden="true" className="size-4" />
              </span>
              <p className="m-0 text-sm font-semibold text-foreground">
                {filter === "unread"
                  ? "Tidak ada notifikasi belum dibaca"
                  : "Belum ada notifikasi"}
              </p>
              <p className="m-0 max-w-[260px] text-xs text-muted-foreground">
                Aktivitas persetujuan pembinaan, verifikasi KPI, dan perubahan
                periode akan muncul otomatis di sini.
              </p>
            </div>
          ) : (
            visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleMarkRead(item)}
                className={cn(
                  "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/60 focus-visible:outline-none",
                  !item.isRead && "bg-primary/[0.04]"
                )}
              >
                <SeverityIcon severity={item.severity} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        "m-0 text-[13px] leading-snug text-foreground",
                        !item.isRead ? "font-semibold" : "font-medium"
                      )}
                    >
                      {item.title}
                    </p>
                    {!item.isRead && (
                      <span
                        aria-label="Belum dibaca"
                        className="mt-1 size-2 shrink-0 rounded-full bg-primary"
                      />
                    )}
                  </div>
                  <p className="m-0 mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {item.message}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>{formatRelativeTimeId(item.createdAt)}</span>
                    {item.href && (
                      <span className="inline-flex items-center gap-1 font-medium text-primary">
                        <span>Lihat</span>
                        <ExternalLink aria-hidden="true" className="size-3" />
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
