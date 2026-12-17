"use client";

import { Building2 } from "lucide-react";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { Checkbox } from "@/components/ui/checkbox";

interface UnitCheckboxListProps {
  units: UnitDto[];
  selectedUnitIds: number[];
  disabled?: boolean;
  onChange: (nextUnitIds: number[]) => void;
}

export function UnitCheckboxList({
  units,
  selectedUnitIds,
  disabled = false,
  onChange,
}: UnitCheckboxListProps) {
  function toggleUnit(unitId: number, checked: boolean) {
    if (checked) {
      if (!selectedUnitIds.includes(unitId)) {
        onChange([...selectedUnitIds, unitId]);
      }
      return;
    }
    onChange(selectedUnitIds.filter((id) => id !== unitId));
  }

  if (units.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
        Belum ada unit kerja aktif. Tambahkan unit terlebih dahulu di menu Unit
        &amp; Grup.
      </div>
    );
  }

  return (
    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2.5">
      {units.map((unit) => {
        const isChecked = selectedUnitIds.includes(unit.id);

        return (
          <label
            key={unit.id}
            className="flex cursor-pointer items-center justify-between gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Checkbox
                checked={isChecked}
                disabled={disabled}
                onCheckedChange={(checked) =>
                  toggleUnit(unit.id, Boolean(checked))
                }
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Building2
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground"
                  />
                  <span className="truncate">{unit.name}</span>
                </div>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {unit.code}
                  {unit.unitGroup?.name ? ` · ${unit.unitGroup.name}` : ""}
                </p>
              </div>
            </div>

            <span className="pulse-chip-na shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold">
              {unit.level}
            </span>
          </label>
        );
      })}
    </div>
  );
}
