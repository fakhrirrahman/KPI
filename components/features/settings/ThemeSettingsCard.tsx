"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { useTheme } from "next-themes";

type ThemeValue = "light" | "dark" | "system";

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemeValue;
  label: string;
  description: string;
}> = [
  {
    value: "light",
    label: "Terang",
    description: "Latar terang untuk ruang kerja dengan pencahayaan penuh.",
  },
  {
    value: "dark",
    label: "Gelap",
    description: "Kontras tinggi untuk layar pemantauan NOC.",
  },
  {
    value: "system",
    label: "Ikuti Sistem",
    description: "Menyesuaikan otomatis dengan tema perangkat.",
  },
];

function ThemePreviewThumbnail({ mode }: { mode: ThemeValue }) {
  if (mode === "light") {
    return (
      <div
        aria-hidden="true"
        className="flex h-24 w-full overflow-hidden rounded-lg border border-[#e6e8ef] bg-[#f4f5f9]"
      >
        <div className="flex w-10 flex-col border-r border-[#e6e8ef] bg-white">
          <div className="h-3.5 bg-[#e4002b]" />
          <div className="space-y-1.5 p-1.5">
            <div className="h-1.5 w-5 rounded-sm bg-[#e4002b]/25" />
            <div className="h-1.5 w-6 rounded-sm bg-[#d8dce6]" />
            <div className="h-1.5 w-4 rounded-sm bg-[#d8dce6]" />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-2.5">
          <div className="h-2 w-16 rounded-sm bg-[#151823]/20" />
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-8 rounded border border-[#e6e8ef] bg-white" />
            <div className="h-8 rounded border border-[#e6e8ef] bg-white" />
          </div>
          <div className="h-3 rounded border border-[#e6e8ef] bg-white" />
        </div>
      </div>
    );
  }

  if (mode === "dark") {
    return (
      <div
        aria-hidden="true"
        className="flex h-24 w-full overflow-hidden rounded-lg border border-[#252b3b] bg-[#0a0c13]"
      >
        <div className="flex w-10 flex-col border-r border-[#252b3b] bg-[#131722]">
          <div className="h-3.5 bg-[#e4002b]" />
          <div className="space-y-1.5 p-1.5">
            <div className="h-1.5 w-5 rounded-sm bg-[#ff4d67]/40" />
            <div className="h-1.5 w-6 rounded-sm bg-[#2f374c]" />
            <div className="h-1.5 w-4 rounded-sm bg-[#2f374c]" />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2 p-2.5">
          <div className="h-2 w-16 rounded-sm bg-[#eceef5]/25" />
          <div className="grid grid-cols-2 gap-1.5">
            <div className="h-8 rounded border border-[#252b3b] bg-[#131722]" />
            <div className="h-8 rounded border border-[#252b3b] bg-[#131722]" />
          </div>
          <div className="h-3 rounded border border-[#252b3b] bg-[#131722]" />
        </div>
      </div>
    );
  }

  // Split light + dark miniature preview for "Ikuti Sistem"
  return (
    <div
      aria-hidden="true"
      className="grid h-24 w-full grid-cols-2 overflow-hidden rounded-lg border border-border"
    >
      <div className="flex flex-col gap-2 bg-[#f4f5f9] p-2.5">
        <div className="h-2.5 w-full rounded-sm bg-[#e4002b]" />
        <div className="h-6 rounded border border-[#e6e8ef] bg-white" />
        <div className="h-3 rounded border border-[#e6e8ef] bg-white" />
      </div>
      <div className="flex flex-col gap-2 border-l border-[#252b3b] bg-[#0a0c13] p-2.5">
        <div className="h-2.5 w-full rounded-sm bg-[#e4002b]" />
        <div className="h-6 rounded border border-[#252b3b] bg-[#131722]" />
        <div className="h-3 rounded border border-[#252b3b] bg-[#131722]" />
      </div>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function ThemeSettingsCard() {
  const { theme, setTheme } = useTheme();
  const isClient = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const activeTheme = isClient ? (theme ?? "system") : "system";

  return (
    <section aria-label="Preferensi Tampilan" className="flex max-w-2xl flex-col gap-6">
      <header className="border-b border-border pb-4">
        <h2 className="m-0 text-base font-semibold text-foreground">
          Preferensi Tampilan
        </h2>
        <p className="mt-1 mb-0 text-xs text-muted-foreground">
          Pilih mode warna antarmuka untuk sesi kerja harian. Pengaturan
          tersimpan otomatis di browser ini.
        </p>
      </header>

      <div
        role="radiogroup"
        aria-label="Pilihan tema tampilan"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        {THEME_OPTIONS.map((opt) => {
          const isSelected = activeTheme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setTheme(opt.value)}
              className={`group flex cursor-pointer flex-col gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isSelected
                  ? "border-primary bg-[var(--pulse-bad-bg)]/50"
                  : "border-border bg-background/50 hover:border-muted-foreground/50"
              }`}
            >
              <ThemePreviewThumbnail mode={opt.value} />

              <div className="flex items-start justify-between gap-2 px-0.5">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">
                    {opt.label}
                  </div>
                  <p className="mt-0.5 mb-0 text-[11.5px] leading-relaxed text-muted-foreground">
                    {opt.description}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-transparent"
                  }`}
                >
                  <Check className="size-3" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
