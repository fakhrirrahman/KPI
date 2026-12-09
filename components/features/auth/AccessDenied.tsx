import { ShieldAlert } from "lucide-react";

interface AccessDeniedProps {
  permission: string;
  title?: string;
  description?: string;
}

export function AccessDenied({
  permission,
  title = "Akses Ditolak",
  description,
}: AccessDeniedProps) {
  return (
    <div className="flex max-w-lg flex-col gap-2 rounded-xl border bg-card p-6">
      <div className="flex items-center gap-2 text-destructive">
        <ShieldAlert className="size-4" />
        <h2 className="text-sm font-semibold">{title} (403)</h2>
      </div>
      <p className="text-sm text-muted-foreground">
        {description ?? (
          <>
            Kamu membutuhkan izin{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              {permission}
            </code>{" "}
            untuk mengakses halaman ini.
          </>
        )}
      </p>
    </div>
  );
}
