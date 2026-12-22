"use client";

import * as React from "react";
import { Check, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";

function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
} {
  if (!password) {
    return { score: 0, label: "", barClass: "bg-border" };
  }
  let points = 0;
  if (password.length >= 8) points++;
  if (password.length >= 12) points++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points++;
  if (/\d/.test(password) && /[^a-zA-Z0-9]/.test(password)) points++;
  else if (/\d/.test(password) || /[^a-zA-Z0-9]/.test(password)) {
    if (points < 2) points++;
  }

  const clamped = Math.max(1, Math.min(4, points)) as 1 | 2 | 3 | 4;
  if (clamped === 1) {
    return { score: 1, label: "Lemah", barClass: "bg-[var(--pulse-bad)]" };
  }
  if (clamped === 2) {
    return { score: 2, label: "Cukup", barClass: "bg-[var(--pulse-warn)]" };
  }
  if (clamped === 3) {
    return { score: 3, label: "Baik", barClass: "bg-[var(--pulse-ok)]" };
  }
  return { score: 4, label: "Kuat", barClass: "bg-[var(--pulse-ok)]" };
}

export function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const strength = evaluatePasswordStrength(newPassword);
  const hasMinLength = newPassword.length >= 8;
  const isDifferent =
    newPassword.length > 0 && newPassword !== currentPassword;
  const isMatched =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const hasAnyInput =
    currentPassword.length > 0 ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentPassword.trim()) {
      setErrorMessage("Password saat ini wajib diisi.");
      return;
    }
    if (!hasMinLength) {
      setErrorMessage("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage("Password baru harus berbeda dari password saat ini.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Konfirmasi password baru tidak cocok.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: { message?: string } | string;
      } | null;

      if (!res.ok || !json?.ok) {
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Gagal memperbarui password.";
        setErrorMessage(msg);
        toast.add({
          title: "Gagal mengganti password",
          description: msg,
          type: "error",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.add({
        title: "Password diperbarui",
        description: "Gunakan password baru kamu pada login berikutnya.",
        type: "success",
      });
    } catch {
      setErrorMessage("Terjadi kesalahan jaringan. Silakan coba lagi.");
      toast.add({
        title: "Terjadi kesalahan jaringan",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Keamanan dan Ganti Password" className="flex max-w-xl flex-col gap-6">
      <header className="border-b border-border pb-4">
        <h2 className="m-0 text-base font-semibold text-foreground">
          Keamanan &amp; Password
        </h2>
        <p className="mt-1 mb-0 text-xs text-muted-foreground">
          Ganti password secara berkala untuk menjaga akses akun NSOC PULSE.
          Setiap perubahan dicatat di Audit Log.
        </p>
      </header>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="current-password" className="text-xs font-medium">
            Password Saat Ini
          </Label>
          <div className="relative">
            <Input
              id="current-password"
              type={showCurrent ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Masukkan password saat ini"
              className="h-11 rounded-lg bg-background pr-11 sm:h-10"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((prev) => !prev)}
              aria-label={
                showCurrent
                  ? "Sembunyikan password saat ini"
                  : "Lihat password saat ini"
              }
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-10"
            >
              {showCurrent ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="new-password" className="text-xs font-medium">
            Password Baru
          </Label>
          <div className="relative">
            <Input
              id="new-password"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Minimal 8 karakter"
              className="h-11 rounded-lg bg-background pr-11 sm:h-10"
            />
            <button
              type="button"
              onClick={() => setShowNew((prev) => !prev)}
              aria-label={
                showNew ? "Sembunyikan password baru" : "Lihat password baru"
              }
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-10"
            >
              {showNew ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>

          {/* Live strength indicator (only shown when user starts typing) */}
          {newPassword.length > 0 && (
            <div className="mt-1 flex items-center gap-3">
              <div
                aria-hidden="true"
                className="grid flex-1 grid-cols-4 gap-1.5"
              >
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 rounded-full transition-colors ${
                      step <= strength.score ? strength.barClass : "bg-border"
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11.5px] font-medium text-muted-foreground">
                Kekuatan: <strong className="text-foreground">{strength.label}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirm-password" className="text-xs font-medium">
            Konfirmasi Password Baru
          </Label>
          <div className="relative">
            <Input
              id="confirm-password"
              type={showConfirm ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Ulangi password baru"
              className="h-11 rounded-lg bg-background pr-11 sm:h-10"
            />
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={
                showConfirm
                  ? "Sembunyikan konfirmasi password"
                  : "Lihat konfirmasi password"
              }
              className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-10"
            >
              {showConfirm ? (
                <EyeOff aria-hidden="true" className="size-4" />
              ) : (
                <Eye aria-hidden="true" className="size-4" />
              )}
            </button>
          </div>
        </div>

        {/* Live requirement checklist */}
        <ul className="m-0 flex flex-wrap gap-x-5 gap-y-1.5 p-0 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5">
            <Check
              aria-hidden="true"
              className={`size-3.5 ${
                hasMinLength
                  ? "text-[var(--pulse-ok-text)]"
                  : "text-muted-foreground/50"
              }`}
            />
            <span className={hasMinLength ? "text-foreground" : undefined}>
              Minimal 8 karakter
            </span>
          </li>
          <li className="flex items-center gap-1.5">
            <Check
              aria-hidden="true"
              className={`size-3.5 ${
                isDifferent
                  ? "text-[var(--pulse-ok-text)]"
                  : "text-muted-foreground/50"
              }`}
            />
            <span className={isDifferent ? "text-foreground" : undefined}>
              Berbeda dari password lama
            </span>
          </li>
          <li className="flex items-center gap-1.5">
            <Check
              aria-hidden="true"
              className={`size-3.5 ${
                isMatched
                  ? "text-[var(--pulse-ok-text)]"
                  : "text-muted-foreground/50"
              }`}
            />
            <span className={isMatched ? "text-foreground" : undefined}>
              Konfirmasi cocok
            </span>
          </li>
        </ul>

        {errorMessage && (
          <p
            role="alert"
            className="m-0 rounded-lg border border-[var(--pulse-bad)]/40 bg-[var(--pulse-bad-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--pulse-bad-text)]"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
          <Button
            type="submit"
            disabled={saving || !hasAnyInput}
            className="pulse-btn-primary h-11 cursor-pointer rounded-lg px-5 text-sm font-semibold disabled:cursor-not-allowed sm:h-10"
          >
            {saving ? "Memperbarui..." : "Perbarui Password"}
          </Button>
          {hasAnyInput && (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setErrorMessage(null);
              }}
              className="h-11 cursor-pointer rounded-lg px-3.5 text-xs sm:h-10"
            >
              Reset Form
            </Button>
          )}
        </div>
      </form>
    </section>
  );
}
