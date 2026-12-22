import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SettingsWorkspace } from "@/components/features/settings/SettingsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUserAccess } from "@/lib/auth/rbac";

async function SettingsContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  const unitLabels = Array.from(
    new Set(
      access.unitAssignments
        .map((ua) => (ua.unit ? `${ua.unit.name} (${ua.unit.level})` : null))
        .filter((v): v is string => Boolean(v))
    )
  );

  return (
    <SettingsWorkspace
      profile={{
        name: access.name ?? access.email,
        email: access.email,
        username: access.username,
        nik: access.nik,
        roles:
          access.roles.length > 0
            ? access.roles.map((r) => r.name)
            : ["Operator"],
        hasAllUnitsAccess: access.hasAllUnitsAccess,
        unitLabels,
      }}
    />
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-5">
          <Skeleton className="h-10 w-80 rounded-[10px]" />
          <Skeleton className="h-64 w-full rounded-[14px]" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
