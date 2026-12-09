import type * as React from "react";
import type { PermissionCode } from "@/lib/auth/permissions";

interface CanProps {
  permissions: readonly string[];
  isSuperadmin?: boolean;
  require: PermissionCode | readonly PermissionCode[];
  mode?: "any" | "all";
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function Can({
  permissions,
  isSuperadmin = false,
  require,
  mode = "any",
  fallback = null,
  children,
}: CanProps) {
  if (isSuperadmin) {
    return <>{children}</>;
  }

  const requiredList = Array.isArray(require) ? require : [require];
  const allowed =
    mode === "all"
      ? requiredList.every((code) => permissions.includes(code))
      : requiredList.some((code) => permissions.includes(code));

  return <>{allowed ? children : fallback}</>;
}
