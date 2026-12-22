"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Palette, User } from "lucide-react";
import { ChangePasswordCard } from "@/components/features/settings/ChangePasswordCard";
import { ThemeSettingsCard } from "@/components/features/settings/ThemeSettingsCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/toast";

type SettingsTabKey = "profile" | "security" | "appearance";

export interface SettingsProfileInfo {
  name: string;
  email: string;
  username: string | null;
  nik: string | null;
  roles: string[];
  hasAllUnitsAccess: boolean;
  unitLabels: string[];
}

interface SettingsWorkspaceProps {
  profile: SettingsProfileInfo;
}

const SETTINGS_TABS: ReadonlyArray<{
  key: SettingsTabKey;
  label: string;
  hint: string;
  icon: typeof User;
}> = [
  {
    key: "profile",
    label: "Profil & Akses",
    hint: "Nama, email, NIK & unit",
    icon: User,
  },
  {
    key: "security",
    label: "Keamanan",
    hint: "Ubah password akun",
    icon: KeyRound,
  },
  {
    key: "appearance",
    label: "Tampilan",
    hint: "Tema terang atau gelap",
    icon: Palette,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "NS";
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function SettingsWorkspace({ profile }: SettingsWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<SettingsTabKey>("profile");
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  // Editable profile fields
  const [savedProfile, setSavedProfile] = React.useState({
    name: profile.name,
    email: profile.email,
    username: profile.username ?? "",
    nik: profile.nik ?? "",
  });
  const [nameInput, setNameInput] = React.useState(profile.name);
  const [emailInput, setEmailInput] = React.useState(profile.email);
  const [usernameInput, setUsernameInput] = React.useState(
    profile.username ?? ""
  );
  const [nikInput, setNikInput] = React.useState(profile.nik ?? "");
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [profileError, setProfileError] = React.useState<string | null>(null);

  const isDirty =
    nameInput.trim() !== savedProfile.name.trim() ||
    emailInput.trim().toLowerCase() !== savedProfile.email.trim().toLowerCase() ||
    usernameInput.trim().toLowerCase() !==
      savedProfile.username.trim().toLowerCase() ||
    nikInput.trim() !== savedProfile.nik.trim();

  const initials = getInitials(savedProfile.name);

  function handleTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      nextIndex = (index + 1) % SETTINGS_TABS.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      nextIndex = (index - 1 + SETTINGS_TABS.length) % SETTINGS_TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = SETTINGS_TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = SETTINGS_TABS[nextIndex];
      if (target) {
        setActiveTab(target.key);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  function handleResetProfile() {
    setNameInput(savedProfile.name);
    setEmailInput(savedProfile.email);
    setUsernameInput(savedProfile.username);
    setNikInput(savedProfile.nik);
    setProfileError(null);
  }

  async function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setProfileError(null);

    const trimmedName = nameInput.trim();
    const trimmedEmail = emailInput.trim().toLowerCase();
    const trimmedUsername = usernameInput.trim().toLowerCase();
    const trimmedNik = nikInput.trim();

    if (trimmedName.length < 2) {
      setProfileError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setProfileError("Format email tidak valid.");
      return;
    }
    if (trimmedUsername && !/^[a-zA-Z0-9._-]{3,40}$/.test(trimmedUsername)) {
      setProfileError(
        "Username harus 3 sampai 40 karakter (huruf, angka, titik, garis bawah, atau strip)."
      );
      return;
    }
    if (trimmedNik && !/^[a-zA-Z0-9._-]{3,32}$/.test(trimmedNik)) {
      setProfileError(
        "NIK harus 3 sampai 32 karakter (angka, huruf, titik, atau strip)."
      );
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          username: trimmedUsername || null,
          nik: trimmedNik || null,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: {
          name: string;
          email: string;
          username: string | null;
          nik: string | null;
        };
        error?: { message?: string } | string;
      } | null;

      if (!res.ok || !json?.ok) {
        const msg =
          typeof json?.error === "string"
            ? json.error
            : json?.error?.message || "Gagal memperbarui profil.";
        setProfileError(msg);
        toast.add({
          title: "Gagal menyimpan profil",
          description: msg,
          type: "error",
        });
        return;
      }

      const nextSaved = {
        name: json.data?.name ?? trimmedName,
        email: json.data?.email ?? trimmedEmail,
        username: json.data?.username ?? "",
        nik: json.data?.nik ?? "",
      };
      setSavedProfile(nextSaved);
      setNameInput(nextSaved.name);
      setEmailInput(nextSaved.email);
      setUsernameInput(nextSaved.username);
      setNikInput(nextSaved.nik);
      router.refresh();
      toast.add({
        title: "Profil diperbarui",
        description: "Perubahan identitas akun kamu sudah tersimpan.",
        type: "success",
      });
    } catch {
      setProfileError("Terjadi kesalahan jaringan. Silakan coba lagi.");
      toast.add({ title: "Terjadi kesalahan jaringan", type: "error" });
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <h1 className="sr-only">Pengaturan Akun NSOC PULSE</h1>

      <div className="grid min-h-[540px] grid-cols-1 lg:grid-cols-[264px_1fr] lg:divide-x lg:divide-border">
        {/* Left Settings Rail */}
        <aside className="flex flex-col border-b border-border bg-[var(--pulse-surface-2)]/50 lg:border-b-0">
          <div className="flex items-center gap-3 border-b border-border px-5 py-5">
            <div
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold text-foreground">
                {savedProfile.name}
              </p>
              <p className="m-0 truncate text-xs text-muted-foreground">
                {profile.roles.join(", ")}
              </p>
            </div>
          </div>

          <nav aria-label="Kategori Pengaturan" className="p-2.5 lg:p-3">
            <div
              role="tablist"
              aria-label="Navigasi Pengaturan"
              className="flex gap-1.5 overflow-x-auto lg:flex-col lg:gap-1"
            >
              {SETTINGS_TABS.map((tab, index) => {
                const active = activeTab === tab.key;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`settings-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls={`settings-panel-${tab.key}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setActiveTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={`relative flex min-h-[44px] shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full ${
                      active
                        ? "bg-[var(--pulse-bad-bg)] text-[var(--pulse-bad-text)] before:hidden lg:before:absolute lg:before:inset-y-2.5 lg:before:left-0 lg:before:block lg:before:w-[3px] lg:before:rounded-r-full lg:before:bg-primary"
                        : "text-foreground/80 hover:bg-muted/70 hover:text-foreground"
                    }`}
                  >
                    <Icon
                      aria-hidden="true"
                      className={`size-4 shrink-0 ${
                        active
                          ? "text-[var(--pulse-bad-text)]"
                          : "text-muted-foreground"
                      }`}
                    />
                    <span className="min-w-0">
                      <span
                        className={`block text-[13px] leading-tight whitespace-nowrap ${
                          active ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {tab.label}
                      </span>
                      <span className="mt-0.5 hidden truncate text-[11px] font-normal text-muted-foreground lg:block">
                        {tab.hint}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </aside>

        {/* Right Active Workspace Pane */}
        <div className="min-w-0 p-5 sm:p-8">
          {activeTab === "profile" && (
            <section
              id="settings-panel-profile"
              role="tabpanel"
              aria-labelledby="settings-tab-profile"
              className="flex max-w-2xl flex-col gap-7"
            >
              <header className="border-b border-border pb-4">
                <h2 className="m-0 text-base font-semibold text-foreground">
                  Profil &amp; Hak Akses
                </h2>
                <p className="mt-1 mb-0 text-xs text-muted-foreground">
                  Kelola identitas akun kamu di NSOC PULSE. Perubahan email,
                  username, atau NIK langsung berlaku di seluruh sistem.
                </p>
              </header>

              <form
                onSubmit={handleSaveProfile}
                noValidate
                className="flex flex-col gap-5"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="settings-display-name"
                      className="text-xs font-medium text-foreground"
                    >
                      Nama Lengkap
                    </Label>
                    <Input
                      id="settings-display-name"
                      type="text"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (profileError) setProfileError(null);
                      }}
                      placeholder="Masukkan nama lengkap"
                      className="h-11 rounded-lg bg-background sm:h-10"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="settings-email"
                      className="text-xs font-medium text-foreground"
                    >
                      Email
                    </Label>
                    <Input
                      id="settings-email"
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => {
                        setEmailInput(e.target.value);
                        if (profileError) setProfileError(null);
                      }}
                      placeholder="nama@domain.com"
                      className="h-11 rounded-lg bg-background font-mono text-[13px] sm:h-10"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="settings-username"
                      className="text-xs font-medium text-foreground"
                    >
                      Username
                    </Label>
                    <Input
                      id="settings-username"
                      type="text"
                      autoComplete="username"
                      value={usernameInput}
                      onChange={(e) => {
                        setUsernameInput(e.target.value);
                        if (profileError) setProfileError(null);
                      }}
                      placeholder="username.login"
                      className="h-11 rounded-lg bg-background font-mono text-[13px] sm:h-10"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="settings-nik"
                      className="text-xs font-medium text-foreground"
                    >
                      NIK
                    </Label>
                    <Input
                      id="settings-nik"
                      type="text"
                      value={nikInput}
                      onChange={(e) => {
                        setNikInput(e.target.value);
                        if (profileError) setProfileError(null);
                      }}
                      placeholder="Masukkan NIK karyawan"
                      className="h-11 rounded-lg bg-background font-mono text-[13px] sm:h-10"
                    />
                  </div>
                </div>

                {profileError && (
                  <p
                    role="alert"
                    className="m-0 rounded-lg border border-[var(--pulse-bad)]/40 bg-[var(--pulse-bad-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--pulse-bad-text)]"
                  >
                    {profileError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    type="submit"
                    disabled={!isDirty || savingProfile}
                    className="pulse-btn-primary h-11 cursor-pointer rounded-lg px-5 text-sm font-semibold disabled:cursor-not-allowed sm:h-10"
                  >
                    {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                  </Button>
                  {isDirty && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={savingProfile}
                      onClick={handleResetProfile}
                      className="h-11 cursor-pointer rounded-lg px-3.5 text-xs sm:h-10"
                    >
                      Batal
                    </Button>
                  )}
                </div>
              </form>

              {/* Access scope (managed by Admin) */}
              <div className="border-t border-border pt-6">
                <h3 className="m-0 mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Hak Akses &amp; Cakupan Unit
                </h3>

                <dl className="m-0 divide-y divide-border/80">
                  <div className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <dt className="text-xs text-muted-foreground">
                      Peran Aktif
                    </dt>
                    <dd className="m-0 flex flex-wrap gap-1.5 sm:justify-end">
                      {profile.roles.map((role) => (
                        <span
                          key={role}
                          className="rounded-md bg-muted px-2.5 py-1 text-xs font-semibold text-foreground"
                        >
                          {role}
                        </span>
                      ))}
                    </dd>
                  </div>

                  <div className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <dt className="shrink-0 text-xs text-muted-foreground sm:pt-0.5">
                      Cakupan Unit Kerja
                    </dt>
                    <dd className="m-0 text-sm text-foreground sm:text-right">
                      {profile.hasAllUnitsAccess ? (
                        <span className="font-medium">
                          Seluruh unit operasional NSOC (L1, L2, Supporting)
                        </span>
                      ) : profile.unitLabels.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 sm:justify-end">
                          {profile.unitLabels.map((unit) => (
                            <span
                              key={unit}
                              className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-foreground"
                            >
                              {unit}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Belum ada unit kerja yang ditetapkan.
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          )}

          {activeTab === "security" && (
            <div
              id="settings-panel-security"
              role="tabpanel"
              aria-labelledby="settings-tab-security"
            >
              <ChangePasswordCard />
            </div>
          )}

          {activeTab === "appearance" && (
            <div
              id="settings-panel-appearance"
              role="tabpanel"
              aria-labelledby="settings-tab-appearance"
            >
              <ThemeSettingsCard />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
