import type { ApiRoute } from "@/app/api/_http/router";
import { notificationController } from "@/app/api/notifications/controller/notification.controller";

export const notificationRoutes: ApiRoute[] = [
  { method: "GET", path: "/notifications", handler: notificationController.list },
  {
    method: "PATCH",
    path: "/notifications/read-all",
    handler: notificationController.markAllRead,
  },
  {
    method: "PATCH",
    path: "/notifications/:id/read",
    handler: notificationController.markRead,
  },
];
