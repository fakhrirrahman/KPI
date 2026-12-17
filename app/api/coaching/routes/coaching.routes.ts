import type { ApiRoute } from "@/app/api/_http/router";
import { coachingController } from "@/app/api/coaching/controller/coaching.controller";

export const coachingRoutes: ApiRoute[] = [
  {
    method: "GET",
    path: "/coaching/workspace",
    handler: coachingController.workspace,
  },
  {
    method: "POST",
    path: "/coaching/cases",
    handler: coachingController.create,
  },
  {
    method: "POST",
    path: "/coaching/cases/:id/validate",
    handler: coachingController.validateNc,
  },
  {
    method: "POST",
    path: "/coaching/cases/:id/approve",
    handler: coachingController.approve,
  },
  {
    method: "POST",
    path: "/coaching/cases/:id/recon",
    handler: coachingController.recon,
  },
  {
    method: "POST",
    path: "/coaching/cases/:id/commit",
    handler: coachingController.commit,
  },
];
