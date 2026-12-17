"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  FlaskConical,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import type { ScoringSchemeDto } from "@/app/api/scoring-schemes/payload/scoring-scheme.payload";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TablePagination } from "@/components/ui/table-pagination";
import { toast } from "@/components/ui/toast";
import { usePagination } from "@/hooks/use-pagination";
import {
  DIRECTION_LABELS,
  OPERATOR_LABELS,
  SCORING_ACHIEVEMENT_STATUSES,
  SCORING_DIRECTIONS,
  SCORING_OPERATORS,
  SCORING_VALUE_TYPES,
  VALUE_TYPE_LABELS,
  evaluateScoring,
  formatTierCondition,
  type ScoringAchievementStatus,
  type ScoringDirection,
  type ScoringOperator,
  type ScoringValueType,
} from "@/lib/kpi/scoring";

interface ScoringMasterWorkspaceProps {
  initialSchemes: ScoringSchemeDto[];
  isMockData?: boolean;
  canManage: boolean;
}

interface TierDraft {
  key: string;
  label: string;
  operator: ScoringOperator;
  minValue: string;
  maxValue: string;
  matchText: string;
  scoreRatioPercent: string;
  achievementStatus: ScoringAchievementStatus;
}

function buildPresetTiers(valueType: ScoringValueType): TierDraft[] {
  const prefix = `preset-${Date.now()}`;
  switch (valueType) {
    case "DURATION_MIN":
      return [
        {
          key: `${prefix}-1`,
          label: "<= 10 Menit",
          operator: "LTE",
          minValue: "",
          maxValue: "10",
          matchText: "",
          scoreRatioPercent: "100",
          achievementStatus: "ACHIEVED",
        },
        {
          key: `${prefix}-2`,
          label: "11 - 15 Menit",
          operator: "BETWEEN",
          minValue: "10.01",
          maxValue: "15",
          matchText: "",
          scoreRatioPercent: "50",
          achievementStatus: "ON_PROGRESS",
        },
        {
          key: `${prefix}-3`,
          label: "> 15 Menit",
          operator: "GT",
          minValue: "15",
          maxValue: "",
          matchText: "",
          scoreRatioPercent: "0",
          achievementStatus: "NOT_ACHIEVED",
        },
      ];
    case "DURATION_HR":
      return [
        {
          key: `${prefix}-1`,
          label: "< 8 Jam",
          operator: "LT",
          minValue: "",
          maxValue: "8",
          matchText: "",
          scoreRatioPercent: "100",
          achievementStatus: "ACHIEVED",
        },
        {
          key: `${prefix}-2`,
          label: "8 - 12 Jam",
          operator: "BETWEEN",
          minValue: "8",
          maxValue: "12",
          matchText: "",
          scoreRatioPercent: "50",
          achievementStatus: "ON_PROGRESS",
        },
        {
          key: `${prefix}-3`,
          label: "> 12 Jam",
          operator: "GT",
          minValue: "12",
          maxValue: "",
          matchText: "",
          scoreRatioPercent: "0",
          achievementStatus: "NOT_ACHIEVED",
        },
      ];
    case "COMPLIANCE":
      return [
        {
          key: `${prefix}-1`,
          label: "On Time",
          operator: "OPTION",
          minValue: "",
          maxValue: "",
          matchText: "On Time",
          scoreRatioPercent: "100",
          achievementStatus: "ACHIEVED",
        },
        {
          key: `${prefix}-2`,
          label: "Late 1-2",
          operator: "OPTION",
          minValue: "",
          maxValue: "",
          matchText: "Late 1-2",
          scoreRatioPercent: "50",
          achievementStatus: "ON_PROGRESS",
        },
        {
          key: `${prefix}-3`,
          label: "Late >2",
          operator: "OPTION",
          minValue: "",
          maxValue: "",
          matchText: "Late >2",
          scoreRatioPercent: "0",
          achievementStatus: "NOT_ACHIEVED",
        },
      ];
    case "COUNT":
      return [
        {
          key: `${prefix}-1`,
          label: ">= 4 Item",
          operator: "GTE",
          minValue: "4",
          maxValue: "",
          matchText: "",
          scoreRatioPercent: "100",
          achievementStatus: "ACHIEVED",
        },
        {
          key: `${prefix}-2`,
          label: "1 - 3 Item",
          operator: "BETWEEN",
          minValue: "1",
          maxValue: "3",
          matchText: "",
          scoreRatioPercent: "50",
          achievementStatus: "ON_PROGRESS",
        },
        {
          key: `${prefix}-3`,
          label: "0 Item",
          operator: "LTE",
          minValue: "",
          maxValue: "0",
          matchText: "",
          scoreRatioPercent: "0",
          achievementStatus: "NOT_ACHIEVED",
        },
      ];
    default:
      return [
        {
          key: `${prefix}-1`,
          label: ">= 97%",
          operator: "GTE",
          minValue: "97",
          maxValue: "",
          matchText: "",
          scoreRatioPercent: "100",
          achievementStatus: "ACHIEVED",
        },
        {
          key: `${prefix}-2`,
          label: "91% - 96.99%",
          operator: "BETWEEN",
          minValue: "91",
          maxValue: "96.99",
          matchText: "",
          scoreRatioPercent: "50",
          achievementStatus: "ON_PROGRESS",
        },
        {
          key: `${prefix}-3`,
          label: "< 91%",
          operator: "LT",
          minValue: "",
          maxValue: "91",
          matchText: "",
          scoreRatioPercent: "0",
          achievementStatus: "NOT_ACHIEVED",
        },
      ];
  }
}

function createEmptyTier(index: number, valueType: ScoringValueType): TierDraft {
  const isCompliance = valueType === "COMPLIANCE";
  return {
    key: `tier-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    label: isCompliance ? "On Time" : index === 0 ? "Target Tercapai" : "Tier Baru",
    operator: isCompliance ? "OPTION" : index === 0 ? "GTE" : "BETWEEN",
    minValue: isCompliance ? "" : index === 0 ? "95" : "85",
    maxValue: isCompliance ? "" : index === 0 ? "" : "94.99",
    matchText: isCompliance ? "On Time" : "",
    scoreRatioPercent: index === 0 ? "100" : index === 1 ? "50" : "0",
    achievementStatus:
      index === 0 ? "ACHIEVED" : index === 1 ? "ON_PROGRESS" : "NOT_ACHIEVED",
  };
}

function getTierChipClass(status: string): string {
  if (status === "ACHIEVED") return "pulse-chip-good";
  if (status === "NOT_ACHIEVED") return "pulse-chip-bad";
  return "pulse-chip-warn";
}

function getStatusLabel(status: string): string {
  if (status === "ACHIEVED") return "Tercapai";
  if (status === "NOT_ACHIEVED") return "Tidak Tercapai";
  return "Perhatian";
}

function getDefaultUnitLabel(valueType: ScoringValueType): string {
  switch (valueType) {
    case "PERCENTAGE":
      return "%";
    case "DURATION_MIN":
      return "Menit";
    case "DURATION_HR":
      return "Jam";
    case "COUNT":
      return "Item";
    default:
      return "";
  }
}

export function ScoringMasterWorkspace({
  initialSchemes,
  isMockData = false,
  canManage,
}: ScoringMasterWorkspaceProps) {
  const [schemes, setSchemes] =
    React.useState<ScoringSchemeDto[]>(initialSchemes);
  const [mockMode, setMockMode] = React.useState(isMockData);
  const [filterType, setFilterType] = React.useState<string>("all");
  const [search, setSearch] = React.useState("");

  // Create / Edit Dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ScoringSchemeDto | null>(null);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [valueType, setValueType] =
    React.useState<ScoringValueType>("PERCENTAGE");
  const [direction, setDirection] =
    React.useState<ScoringDirection>("HIGHER_BETTER");
  const [unitLabel, setUnitLabel] = React.useState("%");
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);
  const [tiers, setTiers] = React.useState<TierDraft[]>([]);
  const [saving, setSaving] = React.useState(false);

  // Simulator Dialog state
  const [simScheme, setSimScheme] = React.useState<ScoringSchemeDto | null>(
    null
  );
  const [simWeight, setSimWeight] = React.useState("4");
  const [simActual, setSimActual] = React.useState("");

  async function refreshSchemes() {
    try {
      const res = await fetch("/api/scoring-schemes");
      const json = (await res.json()) as {
        ok: boolean;
        data?: ScoringSchemeDto[];
      };
      if (json.ok && json.data && json.data.length > 0) {
        setSchemes(json.data);
        setMockMode(false);
      }
    } catch {
      // Keep current state on network failure
    }
  }

  function openCreate() {
    setEditing(null);
    setCode("");
    setName("");
    setDescription("");
    setValueType("PERCENTAGE");
    setDirection("HIGHER_BETTER");
    setUnitLabel("%");
    setSortOrder(String(schemes.length + 1));
    setIsActive(true);
    setTiers(buildPresetTiers("PERCENTAGE"));
    setDialogOpen(true);
  }

  function openEdit(scheme: ScoringSchemeDto) {
    setEditing(scheme);
    setCode(scheme.code);
    setName(scheme.name);
    setDescription(scheme.description ?? "");
    setValueType((scheme.valueType as ScoringValueType) || "PERCENTAGE");
    setDirection((scheme.direction as ScoringDirection) || "HIGHER_BETTER");
    setUnitLabel(scheme.unitLabel ?? "");
    setSortOrder(String(scheme.sortOrder));
    setIsActive(scheme.isActive);
    setTiers(
      scheme.tiers.map((tier, idx) => ({
        key: `edit-${tier.id}-${idx}`,
        label: tier.label,
        operator: (tier.operator as ScoringOperator) || "GTE",
        minValue: tier.minValue !== null ? String(tier.minValue) : "",
        maxValue: tier.maxValue !== null ? String(tier.maxValue) : "",
        matchText: tier.matchText ?? "",
        scoreRatioPercent: String(Math.round(tier.scoreRatio * 100)),
        achievementStatus:
          (tier.achievementStatus as ScoringAchievementStatus) || "ACHIEVED",
      }))
    );
    setDialogOpen(true);
  }

  function openSimulator(scheme: ScoringSchemeDto) {
    setSimScheme(scheme);
    setSimWeight("4");
    const firstTier = scheme.tiers[0];
    if (scheme.valueType === "COMPLIANCE") {
      setSimActual(firstTier?.matchText || firstTier?.label || "On Time");
    } else if (firstTier?.minValue !== null && firstTier?.minValue !== undefined) {
      setSimActual(String(firstTier.minValue));
    } else if (firstTier?.maxValue !== null && firstTier?.maxValue !== undefined) {
      setSimActual(String(firstTier.maxValue));
    } else {
      setSimActual("");
    }
  }

  function handleValueTypeChange(nextType: ScoringValueType) {
    setValueType(nextType);
    setUnitLabel(getDefaultUnitLabel(nextType));
    if (nextType === "COMPLIANCE") {
      setDirection("EXACT");
    } else if (nextType === "DURATION_MIN" || nextType === "DURATION_HR") {
      setDirection("LOWER_BETTER");
    } else {
      setDirection("HIGHER_BETTER");
    }
    if (!editing) {
      setTiers(buildPresetTiers(nextType));
    }
  }

  function updateTier(index: number, patch: Partial<TierDraft>) {
    setTiers((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item))
    );
  }

  function addTier() {
    if (tiers.length >= 10) return;
    setTiers((prev) => [...prev, createEmptyTier(prev.length, valueType)]);
  }

  function removeTier(index: number) {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    const parsedTiers = tiers.map((tier, idx) => {
      const ratioPct = Number(tier.scoreRatioPercent);
      return {
        label: tier.label.trim(),
        operator: tier.operator,
        minValue:
          tier.operator === "GTE" ||
          tier.operator === "GT" ||
          tier.operator === "EQ" ||
          tier.operator === "BETWEEN"
            ? tier.minValue.trim() === ""
              ? null
              : Number(tier.minValue)
            : null,
        maxValue:
          tier.operator === "LTE" ||
          tier.operator === "LT" ||
          tier.operator === "BETWEEN"
            ? tier.maxValue.trim() === ""
              ? null
              : Number(tier.maxValue)
            : null,
        matchText:
          tier.operator === "OPTION"
            ? tier.matchText.trim() || tier.label.trim()
            : null,
        scoreRatio: Number.isFinite(ratioPct) ? ratioPct / 100 : 0,
        achievementStatus: tier.achievementStatus,
        sortOrder: idx + 1,
      };
    });

    const payload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim() || null,
      valueType,
      direction,
      unitLabel: unitLabel.trim() || null,
      sortOrder: Number(sortOrder) || 0,
      isActive,
      tiers: parsedTiers,
    };

    function applyLocalMockSave() {
      const now = new Date().toISOString();
      if (editing) {
        setSchemes((prev) =>
          prev.map((s) =>
            s.id === editing.id
              ? {
                  ...s,
                  ...payload,
                  tiers: parsedTiers.map((t, idx) => ({
                    ...t,
                    id: editing.id * 100 + idx + 1,
                    scoringSchemeId: editing.id,
                  })),
                  updatedAt: now,
                }
              : s
          )
        );
      } else {
        const nextId = Math.max(0, ...schemes.map((s) => s.id)) + 1;
        setSchemes((prev) => [
          ...prev,
          {
            id: nextId,
            ...payload,
            kpiCount: 0,
            tiers: parsedTiers.map((t, idx) => ({
              ...t,
              id: nextId * 100 + idx + 1,
              scoringSchemeId: nextId,
            })),
            createdAt: now,
            updatedAt: now,
          },
        ]);
      }
      toast.add({
        title: editing
          ? "Master Scoring diperbarui (Mode Presentasi)"
          : "Master Scoring ditambahkan (Mode Presentasi)",
        type: "success",
      });
      setDialogOpen(false);
    }

    if (mockMode) {
      applyLocalMockSave();
      return;
    }

    setSaving(true);
    try {
      const url = editing
        ? `/api/scoring-schemes/${editing.id}`
        : "/api/scoring-schemes";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string } | string;
      };
      const errorMsg =
        typeof json.error === "string" ? json.error : json.error?.message;
      if (!res.ok || !json.ok) {
        toast.add({
          title: "Gagal menyimpan Master Scoring",
          description: errorMsg ?? "Periksa kembali isian tier dan kode.",
          type: "error",
        });
        return;
      }

      toast.add({
        title: editing
          ? "Master Scoring diperbarui"
          : "Master Scoring ditambahkan",
        type: "success",
      });
      setDialogOpen(false);
      await refreshSchemes();
    } catch {
      applyLocalMockSave();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(scheme: ScoringSchemeDto) {
    if (scheme.kpiCount > 0) {
      toast.add({
        title: "Skema sedang digunakan",
        description: `${scheme.kpiCount} Master KPI masih terhubung ke '${scheme.code}'. Lepaskan relasi dulu atau nonaktifkan skema.`,
        type: "error",
      });
      return;
    }

    if (!confirm(`Hapus Master Scoring '${scheme.code}' (${scheme.name})?`)) {
      return;
    }

    if (mockMode) {
      setSchemes((prev) => prev.filter((s) => s.id !== scheme.id));
      toast.add({
        title: "Master Scoring dihapus (Mode Presentasi)",
        type: "info",
      });
      return;
    }

    try {
      const res = await fetch(`/api/scoring-schemes/${scheme.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as {
          error?: { message?: string } | string;
        } | null;
        const errorMsg =
          typeof json?.error === "string" ? json.error : json?.error?.message;
        toast.add({
          title: "Gagal menghapus Master Scoring",
          description: errorMsg ?? "Skema tidak dapat dihapus.",
          type: "error",
        });
        return;
      }

      toast.add({ title: "Master Scoring dihapus", type: "info" });
      await refreshSchemes();
    } catch {
      toast.add({ title: "Terjadi kesalahan jaringan", type: "error" });
    }
  }

  const filteredSchemes = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return schemes.filter((item) => {
      if (filterType !== "all" && item.valueType !== filterType) return false;
      if (q) {
        const hit =
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          (item.description ?? "").toLowerCase().includes(q) ||
          item.tiers.some((t) => t.label.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [schemes, filterType, search]);

  const activeCount = schemes.filter((s) => s.isActive).length;
  const totalLinkedKpi = schemes.reduce((acc, s) => acc + s.kpiCount, 0);
  const totalTiers = schemes.reduce((acc, s) => acc + s.tiers.length, 0);
  const schemePagination = usePagination(filteredSchemes, 6);

  const simResult = React.useMemo(() => {
    if (!simScheme) return null;
    const numericWeight = Number(simWeight);
    const safeWeight = Number.isFinite(numericWeight) ? numericWeight : 0;
    return evaluateScoring(simScheme, simActual, safeWeight);
  }, [simScheme, simWeight, simActual]);

  return (
    <div className="flex flex-col gap-5">
      {/* Header strip */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {mockMode && (
            <span className="pulse-chip-warn inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
              <FlaskConical aria-hidden="true" className="size-3.5" />
              Data Mock (Presentasi)
            </span>
          )}
          <span className="text-xs leading-relaxed text-muted-foreground">
            Setiap skema memakai rasio bobot (`scoreRatio`), sehingga 1 aturan
            bisa dipakai lintas KPI dengan bobot berbeda.
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/kpi/master" />}
            className="h-10 rounded-[10px] px-3.5 whitespace-nowrap"
          >
            <span>Lihat Master KPI</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
          {canManage && (
            <Button
              type="button"
              onClick={openCreate}
              className="pulse-btn-primary h-10 rounded-[10px] border-0 px-4 whitespace-nowrap"
            >
              <Plus aria-hidden="true" className="size-4" />
              <span>Tambah Master Scoring</span>
            </Button>
          )}
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total Skema Scoring
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {schemes.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {activeCount} skema aktif digunakan
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Total Aturan Tier
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {totalTiers}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Rata-rata {schemes.length ? (totalTiers / schemes.length).toFixed(1) : "0"}{" "}
            tier per skema
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            KPI Terhubung
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-foreground">
            {totalLinkedKpi}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tersambung ke Master KPI List
          </p>
        </div>

        <div className="pulse-card p-4">
          <p className="text-xs font-medium text-muted-foreground">
            Formula Skor Otomatis
          </p>
          <p className="mt-1.5 font-mono text-base font-bold text-foreground">
            Weight x scoreRatio
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Snapshot tersimpan di setiap realisasi
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="pulse-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama skema, atau label tier..."
              aria-label="Cari Master Scoring"
              className="h-10 pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={filterType}
              onValueChange={(v) => setFilterType(v ?? "all")}
            >
              <SelectTrigger
                className="h-10 w-full sm:w-56"
                aria-label="Filter tipe penilaian"
              >
                <SelectValue>
                  {filterType === "all"
                    ? "Semua Tipe Penilaian"
                    : (VALUE_TYPE_LABELS[filterType as ScoringValueType] ??
                      filterType)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tipe Penilaian</SelectItem>
                {SCORING_VALUE_TYPES.map((vt) => (
                  <SelectItem key={vt} value={vt}>
                    {VALUE_TYPE_LABELS[vt]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Scheme cards grid */}
      {filteredSchemes.length === 0 ? (
        <div className="pulse-card flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
          <SlidersHorizontal
            aria-hidden="true"
            className="size-8 text-muted-foreground"
          />
          <p className="text-sm font-semibold text-foreground">
            Belum ada Master Scoring yang cocok
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            Ubah kata kunci pencarian atau tambahkan skema scoring baru untuk
            menghitung nilai KPI secara otomatis.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {schemePagination.items.map((scheme) => {
            const typeLabel =
              VALUE_TYPE_LABELS[scheme.valueType as ScoringValueType] ??
              scheme.valueType;
            const dirLabel =
              DIRECTION_LABELS[scheme.direction as ScoringDirection] ??
              scheme.direction;

            return (
              <div
                key={scheme.id}
                className="pulse-card flex flex-col justify-between gap-4 p-5"
              >
                <div className="flex flex-col gap-3">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                          {scheme.code}
                        </span>
                        <span className="pulse-chip-neutral rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                          {typeLabel}
                        </span>
                        <span
                          className={
                            scheme.isActive
                              ? "pulse-chip-good rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                              : "pulse-chip-neutral rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                          }
                        >
                          {scheme.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <h2 className="mt-2 text-base font-bold text-foreground">
                        {scheme.name}
                      </h2>
                      {scheme.description && (
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {scheme.description}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => openSimulator(scheme)}
                        className="h-9 rounded-lg px-2.5 text-xs"
                      >
                        <Calculator aria-hidden="true" className="size-3.5" />
                        <span>Simulasi</span>
                      </Button>

                      {canManage && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Aksi untuk ${scheme.name}`}
                              />
                            }
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(scheme)}>
                              <Pencil className="size-4" />
                              Edit Skema & Tier
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => openSimulator(scheme)}
                            >
                              <Calculator className="size-4" />
                              Uji Simulasi Skor
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => handleDelete(scheme)}
                            >
                              <Trash2 className="size-4" />
                              Hapus Skema
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>

                  {/* Tiers visual list */}
                  <div className="rounded-[10px] border border-border bg-muted/40 p-3">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      <span>Aturan Tier ({scheme.tiers.length})</span>
                      <span>Arah: {dirLabel}</span>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {scheme.tiers.map((tier, idx) => (
                        <div
                          key={tier.id ?? idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs shadow-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                              T{idx + 1}
                            </span>
                            <span className="font-semibold text-foreground">
                              {tier.label}
                            </span>
                            <span className="font-mono text-[11px] text-muted-foreground">
                              ({formatTierCondition(tier, scheme.unitLabel)})
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold tabular-nums text-foreground">
                              {Math.round(tier.scoreRatio * 100)}%
                            </span>
                            <span
                              className={`${getTierChipClass(tier.achievementStatus)} rounded-full px-2 py-0.5 text-[10.5px] font-semibold`}
                            >
                              {getStatusLabel(tier.achievementStatus)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Footer meta */}
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>
                    Digunakan oleh{" "}
                    <strong className="font-mono font-semibold text-foreground">
                      {scheme.kpiCount}
                    </strong>{" "}
                    Master KPI
                  </span>
                  {scheme.unitLabel && (
                    <span>
                      Satuan:{" "}
                      <strong className="font-mono text-foreground">
                        {scheme.unitLabel}
                      </strong>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          </div>
          <div className="pulse-card overflow-hidden">
            <TablePagination
              page={schemePagination.page}
              pageSize={schemePagination.pageSize}
              total={schemePagination.total}
              totalPages={schemePagination.totalPages}
              pageSizeOptions={[6, 10, 20]}
              itemLabel="skema"
              onPageChange={schemePagination.setPage}
              onPageSizeChange={schemePagination.setPageSize}
            />
          </div>
        </div>
      )}

      {/* Create / Edit Scheme Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Master Scoring" : "Tambah Master Scoring"}
            </DialogTitle>
            <DialogDescription>
              Definisikan pola ambang batas dan rasio skor (%) agar bisa dipakai
              ulang oleh banyak KPI di Master KPI List.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="scheme-code">Kode Skema</Label>
                <Input
                  id="scheme-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="MTTO_MIN_10_15"
                  required
                  className="font-mono"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="scheme-name">Nama Skema</Label>
                <Input
                  id="scheme-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="MTTO Durasi Menit (<=10 / 11-15 / >15)"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>Tipe Nilai</Label>
                <Select
                  value={valueType}
                  onValueChange={(v) =>
                    handleValueTypeChange((v as ScoringValueType) ?? "PERCENTAGE")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{VALUE_TYPE_LABELS[valueType]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SCORING_VALUE_TYPES.map((vt) => (
                      <SelectItem key={vt} value={vt}>
                        {VALUE_TYPE_LABELS[vt]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label>Arah Penilaian</Label>
                <Select
                  value={direction}
                  onValueChange={(v) =>
                    setDirection((v as ScoringDirection) ?? "HIGHER_BETTER")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{DIRECTION_LABELS[direction]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SCORING_DIRECTIONS.map((dir) => (
                      <SelectItem key={dir} value={dir}>
                        {DIRECTION_LABELS[dir]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="scheme-unit-label">Satuan (Opsional)</Label>
                <Input
                  id="scheme-unit-label"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  placeholder="%, Menit, Jam, Item"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="scheme-desc">Deskripsi Penggunaan</Label>
              <Input
                id="scheme-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Penjelasan singkat kapan skema scoring ini digunakan"
              />
            </div>

            {/* Dynamic Tier Builder */}
            <div className="flex flex-col gap-2.5 rounded-[12px] border border-border bg-muted/30 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Daftar Tier Penilaian
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Urutkan dari kondisi terbaik (100%) ke terendah (0%).
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addTier}
                  disabled={tiers.length >= 10}
                >
                  <Plus aria-hidden="true" className="size-3.5" />
                  Tambah Tier
                </Button>
              </div>

              <div className="flex flex-col gap-2.5">
                {tiers.map((tier, idx) => (
                  <div
                    key={tier.key}
                    className="flex flex-col gap-2.5 rounded-[10px] border border-border bg-card p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-muted-foreground">
                        Tier #{idx + 1}
                      </span>
                      {tiers.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeTier(idx)}
                          className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          Hapus
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="flex flex-col gap-1 sm:col-span-4">
                        <Label className="text-xs">Label Tier</Label>
                        <Input
                          value={tier.label}
                          onChange={(e) =>
                            updateTier(idx, { label: e.target.value })
                          }
                          placeholder="On Time / <= 10 Menit"
                          required
                        />
                      </div>

                      <div className="flex flex-col gap-1 sm:col-span-4">
                        <Label className="text-xs">Operator</Label>
                        <Select
                          value={tier.operator}
                          onValueChange={(v) =>
                            updateTier(idx, {
                              operator: (v as ScoringOperator) ?? "GTE",
                            })
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {OPERATOR_LABELS[tier.operator]}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {SCORING_OPERATORS.map((op) => (
                              <SelectItem key={op} value={op}>
                                {OPERATOR_LABELS[op]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex flex-col gap-1 sm:col-span-4">
                        <Label className="text-xs">Status Capaian</Label>
                        <Select
                          value={tier.achievementStatus}
                          onValueChange={(v) =>
                            updateTier(idx, {
                              achievementStatus:
                                (v as ScoringAchievementStatus) ?? "ACHIEVED",
                            })
                          }
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>
                              {getStatusLabel(tier.achievementStatus)}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {SCORING_ACHIEVEMENT_STATUSES.map((st) => (
                              <SelectItem key={st} value={st}>
                                {getStatusLabel(st)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      {tier.operator === "OPTION" ? (
                        <div className="flex flex-col gap-1 sm:col-span-8">
                          <Label className="text-xs">Teks Pilihan Cocok</Label>
                          <Input
                            value={tier.matchText}
                            onChange={(e) =>
                              updateTier(idx, { matchText: e.target.value })
                            }
                            placeholder="On Time"
                            required
                          />
                        </div>
                      ) : (
                        <>
                          {(tier.operator === "GTE" ||
                            tier.operator === "GT" ||
                            tier.operator === "EQ" ||
                            tier.operator === "BETWEEN") && (
                            <div className="flex flex-col gap-1 sm:col-span-4">
                              <Label className="text-xs">
                                {tier.operator === "BETWEEN"
                                  ? "Batas Bawah (Min)"
                                  : "Nilai Ambang"}
                              </Label>
                              <Input
                                type="number"
                                step="any"
                                value={tier.minValue}
                                onChange={(e) =>
                                  updateTier(idx, { minValue: e.target.value })
                                }
                                required
                                className="font-mono"
                              />
                            </div>
                          )}

                          {(tier.operator === "LTE" ||
                            tier.operator === "LT" ||
                            tier.operator === "BETWEEN") && (
                            <div className="flex flex-col gap-1 sm:col-span-4">
                              <Label className="text-xs">
                                {tier.operator === "BETWEEN"
                                  ? "Batas Atas (Maks)"
                                  : "Batas Maksimal"}
                              </Label>
                              <Input
                                type="number"
                                step="any"
                                value={tier.maxValue}
                                onChange={(e) =>
                                  updateTier(idx, { maxValue: e.target.value })
                                }
                                required
                                className="font-mono"
                              />
                            </div>
                          )}
                        </>
                      )}

                      <div className="flex flex-col gap-1 sm:col-span-4">
                        <Label className="text-xs">Rasio Skor (%)</Label>
                        <Input
                          type="number"
                          min={0}
                          max={200}
                          step={1}
                          value={tier.scoreRatioPercent}
                          onChange={(e) =>
                            updateTier(idx, {
                              scoreRatioPercent: e.target.value,
                            })
                          }
                          required
                          className="font-mono"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="scheme-sort">Urutan Tampil</Label>
                <Input
                  id="scheme-sort"
                  type="number"
                  min={0}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="font-mono"
                />
              </div>

              <div className="flex items-center justify-between rounded-[10px] border border-border p-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Skema Aktif
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tampil pada pilihan Master KPI List
                  </p>
                </div>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="pulse-btn-primary border-0"
              >
                {saving ? "Menyimpan..." : "Simpan Master Scoring"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Interactive Score Simulator Dialog */}
      <Dialog
        open={simScheme !== null}
        onOpenChange={(open) => {
          if (!open) setSimScheme(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Simulasi Perhitungan Skor</DialogTitle>
            <DialogDescription>
              Uji skema{" "}
              <span className="font-mono font-semibold text-foreground">
                {simScheme?.code}
              </span>{" "}
              dengan bobot KPI dan nilai realisasi aktual.
            </DialogDescription>
          </DialogHeader>

          {simScheme && (
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sim-weight">Bobot KPI (Weight)</Label>
                  <Input
                    id="sim-weight"
                    type="number"
                    step="0.5"
                    min={0}
                    value={simWeight}
                    onChange={(e) => setSimWeight(e.target.value)}
                    className="font-mono"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="sim-actual">Nilai Realisasi Aktual</Label>
                  {simScheme.valueType === "COMPLIANCE" ? (
                    <Select
                      value={simActual}
                      onValueChange={(v) => setSimActual(v ?? "")}
                    >
                      <SelectTrigger id="sim-actual" className="w-full">
                        <SelectValue>
                          {simScheme.tiers.find(
                            (t) => (t.matchText || t.label) === simActual
                          )?.label || "Pilih hasil compliance"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {simScheme.tiers.map((tier, idx) => {
                          const val = tier.matchText || tier.label;
                          return (
                            <SelectItem key={tier.id ?? idx} value={val}>
                              {tier.label}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="sim-actual"
                      value={simActual}
                      onChange={(e) => setSimActual(e.target.value)}
                      placeholder={
                        simScheme.unitLabel
                          ? `Contoh: 12 ${simScheme.unitLabel}`
                          : "Masukkan nilai"
                      }
                      className="font-mono"
                    />
                  )}
                </div>
              </div>

              {simResult && (
                <div className="rounded-[12px] border border-border bg-muted/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Hasil Evaluasi
                    </span>
                    <span
                      className={`${getTierChipClass(simResult.achievementStatus)} inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold`}
                    >
                      <CheckCircle2 aria-hidden="true" className="size-3.5" />
                      {simResult.matched
                        ? getStatusLabel(simResult.achievementStatus)
                        : "Tidak cocok tier"}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    <div className="rounded-lg bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Tier Cocok
                      </p>
                      <p className="mt-0.5 truncate text-xs font-bold text-foreground">
                        {simResult.tier?.label ?? "-"}
                      </p>
                    </div>
                    <div className="rounded-lg bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Rasio Skor
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-foreground">
                        {Math.round(simResult.scoreRatio * 100)}%
                      </p>
                    </div>
                    <div className="rounded-lg bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Skor Akhir
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[var(--pulse-red-text)]">
                        {simResult.earnedScore} / {Number(simWeight) || 0}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSimScheme(null)}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
