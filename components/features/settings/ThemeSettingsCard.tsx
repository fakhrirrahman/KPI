"use client";

import * as React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

const THEME_OPTIONS = [
  {
    value: "light",
    label: "Terang",
    description: "Latar terang alabaster dengan aksen merah NSOC PULSE",
    icon: Sun,
  },
  {
    value: "dark",
    label: "Gelap",
    description: "Latar gelap ruang kontrol NOC dengan kontras tinggi",
    icon: Moon,
  },
  {
    value: "system",
    label: "Ikuti Sistem",
    description: "Menyesuaikan preferensi tema perangkat secara otomatis",
    icon: Monitor,
  },
] as const;

const emptySubscribe = () => () => {};

export function ThemeSettingsCard() {
  const { theme, setTheme } = useTheme();
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeTheme = isClient ? (theme ?? "light") : "light";

  return (
    <section aria-label="Preferensi Tema Tampilan" className="pulse-card p-5">
      <div className="mb-4">
        <h2 className="m-0 text-[15px] font-semibold text-foreground">
          Tema Tampilan
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Pilih mode tampilan yang nyaman untuk pemantauan harian atau ruang
          operasi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {THEME_OPTIONS.map((opt) => {
          const isSelected = activeTheme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setTheme(opt.value)}
              className={`flex flex-col items-start gap-2 rounded-[14px] border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected
                  ? "border-primary bg-[var(--pulse-bad-bg)]"
                  : "border-border bg-[var(--pulse-surface-2)] hover:border-primary/60"
              }`}
            >
              <div
                className={`grid size-9 place-items-center rounded-[10px] ${
                  isSelected
                    ? "bg-[image:var(--pulse-grad)] text-white"
                    : "border border-border bg-card text-foreground"
                }`}
              >
                <opt.icon aria-hidden="true" className="size-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-foreground">
                  {opt.label}
                </div>
                <p className="mt-0.5 mb-0 text-xs leading-relaxed text-muted-foreground">
                  {opt.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
