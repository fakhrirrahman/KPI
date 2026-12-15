"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, setIsPending] = React.useState(false);
  const [formError, setFormError] = React.useState<string>("");
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setFormError("");
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const body = (await res.json()) as
        | { ok: true; message?: string }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        const message =
          (!body.ok && body.error?.message) || "Gagal login. Coba lagi.";
        if (!body.ok && body.error?.details) {
          setFieldErrors(body.error.details);
        }
        setFormError(message);
        toast.add({
          title: "Login gagal",
          description: message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: "Login berhasil",
        description: "Selamat datang kembali di NSOC PULSE.",
        type: "success",
      });

      const nextPath = searchParams.get("next");
      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/dashboard";

      router.push(target);
      router.refresh();
    } catch {
      const message = "Tidak dapat terhubung ke server.";
      setFormError(message);
      toast.add({
        title: "Terjadi kesalahan jaringan",
        description: message,
        type: "error",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className={cn("w-full", className)} {...props}>
      <h1 className="m-0 mb-1.5 text-[28px] leading-tight font-bold text-foreground">
        Selamat datang
      </h1>
      <p className="m-0 mb-7 text-sm text-muted-foreground">
        Masuk ke pusat kendali NSOC PULSE
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="mb-4 flex flex-col gap-1.5">
          <label
            htmlFor="email"
            className="text-xs font-semibold text-muted-foreground"
          >
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="email@domain.com"
            autoComplete="email"
            disabled={isPending}
            required
            aria-invalid={Boolean(fieldErrors.email?.length)}
            className="h-[46px] w-full rounded-[12px] border border-border bg-card px-3.5 text-sm text-foreground transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:shadow-[0_0_0_4px_rgba(228,0,43,0.12)] disabled:opacity-60"
          />
          {fieldErrors.email?.[0] && (
            <p role="alert" className="text-xs text-[var(--pulse-bad-text)]">
              {fieldErrors.email[0]}
            </p>
          )}
        </div>

        <div className="mb-4 flex flex-col gap-1.5">
          <label
            htmlFor="password"
            className="text-xs font-semibold text-muted-foreground"
          >
            Kata sandi
          </label>
          <input
            id="password"
            name="password"
            type="password"
            placeholder="Masukkan kata sandi"
            autoComplete="current-password"
            disabled={isPending}
            required
            aria-invalid={Boolean(fieldErrors.password?.length)}
            className="h-[46px] w-full rounded-[12px] border border-border bg-card px-3.5 text-sm text-foreground transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:shadow-[0_0_0_4px_rgba(228,0,43,0.12)] disabled:opacity-60"
          />
          {fieldErrors.password?.[0] && (
            <p role="alert" className="text-xs text-[var(--pulse-bad-text)]">
              {fieldErrors.password[0]}
            </p>
          )}
        </div>

        <div
          role={formError ? "alert" : undefined}
          className="mb-2 min-h-[20px] text-[13px] font-medium text-[var(--pulse-bad-text)]"
        >
          {formError}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="pulse-btn-primary inline-flex h-12 w-full items-center justify-center gap-2 rounded-[10px] text-[15px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px disabled:opacity-60"
        >
          {isPending && (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          )}
          {isPending ? "Memproses masuk..." : "Masuk ke NSOC PULSE"}
        </button>
      </form>

      <p className="mt-7 text-xs leading-relaxed text-muted-foreground">
        Hanya untuk personel berwenang. Aktivitas dicatat untuk keperluan audit.
      </p>
    </div>
  );
}
