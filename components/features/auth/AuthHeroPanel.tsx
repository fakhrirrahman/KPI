"use client";

import * as React from "react";
import { Lightbulb, Monitor, Pause, Play, Star, TrendingUp } from "lucide-react";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import { NetworkCanvas } from "@/components/layouts/NetworkCanvas";

const HERO_FEATURES = [
  { icon: TrendingUp, label: "Skor KPI & SLA berbobot" },
  { icon: Star, label: "Tren & heatmap" },
  { icon: Lightbulb, label: "Analisa & rekomendasi otomatis" },
  { icon: Monitor, label: "Mode wallboard NOC" },
] as const;

export function AuthHeroPanel() {
  const [paused, setPaused] = React.useState(false);

  return (
    <aside
      aria-label="Ringkasan NSOC PULSE"
      className="relative hidden flex-col justify-between overflow-hidden bg-[image:var(--pulse-grad)] p-12 text-white lg:flex xl:p-14"
    >
      <NetworkCanvas
        color="255,255,255"
        paused={paused}
        className="opacity-55"
      />

      <div className="relative z-10 flex items-start justify-between gap-4">
        <BrandLogo size="lg" inverted />
        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-label={paused ? "Jalankan animasi latar" : "Jeda animasi latar"}
          title={paused ? "Jalankan animasi" : "Jeda animasi"}
          className="grid size-9 place-items-center rounded-[10px] border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          {paused ? (
            <Play aria-hidden="true" className="size-4" />
          ) : (
            <Pause aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>

      <div className="relative z-10 my-8">
        <p className="m-0 max-w-[560px] text-4xl leading-[1.1] font-bold xl:text-[44px]">
          Seluruh KPI,{" "}
          <em className="not-italic text-[#FFD3DA]">satu denyut.</em>
        </p>
        <p className="mt-4 max-w-[520px] text-sm leading-[1.7] font-light text-white/90">
          Visibilitas real-time kinerja NSOC Service Delivery untuk Telkomsel:
          skor KPI berbobot, analisa tren, dan insight otomatis dalam satu pusat
          kendali.
        </p>

        <div className="mt-7 grid max-w-[560px] grid-cols-2 gap-3">
          {HERO_FEATURES.map((feat) => (
            <div
              key={feat.label}
              className="flex items-center gap-2.5 rounded-[12px] border border-white/20 bg-white/12 px-3.5 py-3 text-[13px] text-white backdrop-blur-[6px]"
            >
              <feat.icon aria-hidden="true" className="size-[18px] shrink-0" />
              <span>{feat.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 text-xs text-white/80">
        &copy; 2026 NSOC Service Delivery &middot; Telkomsel Network Operations
      </div>
    </aside>
  );
}
