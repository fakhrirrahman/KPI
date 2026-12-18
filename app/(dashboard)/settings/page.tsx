import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/features/auth/AccessDenied";
import { ThemeSettingsCard } from "@/components/features/settings/ThemeSettingsCard";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function SettingsContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/");
  }

  if (!hasPermission(access, PERMISSIONS.SETTINGS_READ)) {
    return <AccessDenied permission={PERMISSIONS.SETTINGS_READ} />;
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <h1 className="sr-only">Pengaturan NSOC PULSE</h1>

      <ThemeSettingsCard />

      <section aria-label="Informasi Akun" className="pulse-card p-5">
        <div className="mb-4">
          <h2 className="m-0 text-[15px] font-semibold text-foreground">
            Informasi Sesi &amp; Hak Akses
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Detail akun yang sedang aktif pada pusat kendali NSOC PULSE.
          </p>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[12px] border border-border bg-[var(--pulse-surface-2)] p-3.5">
            <dt className="text-xs text-muted-foreground">Nama Pengguna</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {access.name ?? access.email}
            </dd>
          </div>
          <div className="rounded-[12px] border border-border bg-[var(--pulse-surface-2)] p-3.5">
            <dt className="text-xs text-muted-foreground">Email</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-foreground">
              {access.email}
            </dd>
          </div>
          <div className="rounded-[12px] border border-border bg-[var(--pulse-surface-2)] p-3.5">
            <dt className="text-xs text-muted-foreground">Peran Aktif</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {access.roles.length > 0
                ? access.roles.map((r) => r.name).join(", ")
                : "Operator"}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
