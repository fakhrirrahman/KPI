"use client";

import * as React from "react";
import { Building2, Layers } from "lucide-react";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { Checkbox } from "@/components/ui/checkbox";

interface UnitCheckboxListProps {
  units: UnitDto[];
  selectedUnitIds: number[];
  disabled?: boolean;
  onChange: (nextUnitIds: number[]) => void;
}

interface GroupedUnits {
  groupId: number;
  groupName: string;
  groupCode: string;
  units: UnitDto[];
}

export function UnitCheckboxList({
  units,
  selectedUnitIds,
  disabled = false,
  onChange,
}: UnitCheckboxListProps) {
  const groups = React.useMemo<GroupedUnits[]>(() => {
    const map = new Map<number, GroupedUnits>();
    for (const unit of units) {
      const groupId = unit.unitGroup?.id ?? unit.unitGroupId;
      let group = map.get(groupId);
      if (!group) {
        group = {
          groupId,
          groupName: unit.unitGroup?.name ?? "Lainnya",
          groupCode: unit.unitGroup?.code ?? "",
          units: [],
        };
        map.set(groupId, group);
      }
      group.units.push(unit);
    }
    return Array.from(map.values());
  }, [units]);

  const selectedSet = React.useMemo(
    () => new Set(selectedUnitIds),
    [selectedUnitIds]
  );

  function toggleUnit(unitId: number, checked: boolean) {
    if (checked) {
      if (!selectedSet.has(unitId)) {
        onChange([...selectedUnitIds, unitId]);
      }
      return;
    }
    onChange(selectedUnitIds.filter((id) => id !== unitId));
  }

  function toggleGroup(groupUnitIds: number[], checked: boolean) {
    if (checked) {
      const merged = new Set(selectedUnitIds);
      for (const id of groupUnitIds) {
        merged.add(id);
      }
      onChange(Array.from(merged));
      return;
    }
    const removeSet = new Set(groupUnitIds);
    onChange(selectedUnitIds.filter((id) => !removeSet.has(id)));
  }

  function toggleAll(selectAll: boolean) {
    if (selectAll) {
      onChange(units.map((u) => u.id));
      return;
    }
    onChange([]);
  }

  if (units.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
        Belum ada unit kerja aktif. Tambahkan unit terlebih dahulu di menu Unit
        &amp; Grup.
      </div>
    );
  }

  const allSelected = units.every((u) => selectedSet.has(u.id));
  const selectedGroupCount = groups.filter((g) =>
    g.units.some((u) => selectedSet.has(u.id))
  ).length;

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      {/* Summary & quick select bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs">
        <span className="text-muted-foreground">
          Dipilih:{" "}
          <strong className="font-mono text-foreground">
            {selectedUnitIds.length}/{units.length}
          </strong>{" "}
          unit ({selectedGroupCount} grup)
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => toggleAll(!allSelected)}
          className="font-medium text-primary hover:underline disabled:opacity-50"
        >
          {allSelected ? "Kosongkan semua" : "Pilih semua grup"}
        </button>
      </div>

      {/* Grouped unit list */}
      <div className="max-h-64 divide-y divide-border overflow-y-auto">
        {groups.map((group) => {
          const groupUnitIds = group.units.map((u) => u.id);
          const selectedInGroup = groupUnitIds.filter((id) =>
            selectedSet.has(id)
          ).length;
          const allInGroup =
            groupUnitIds.length > 0 && selectedInGroup === groupUnitIds.length;
          const someInGroup = selectedInGroup > 0 && !allInGroup;

          return (
            <div key={group.groupId} className="bg-card">
              {/* Group header checkbox — selects/deselects entire group */}
              <label className="flex cursor-pointer items-center justify-between gap-2 bg-muted/25 px-3 py-2 transition-colors hover:bg-muted/45">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Checkbox
                    checked={allInGroup}
                    indeterminate={someInGroup}
                    disabled={disabled}
                    onCheckedChange={(checked) =>
                      toggleGroup(groupUnitIds, Boolean(checked))
                    }
                  />
                  <Layers
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-primary"
                  />
                  <span className="truncate text-xs font-semibold text-foreground">
                    {group.groupName}
                  </span>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                    selectedInGroup > 0
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {selectedInGroup}/{groupUnitIds.length} unit
                </span>
              </label>

              {/* Individual units inside group */}
              <div className="grid grid-cols-1 gap-1 p-2 sm:grid-cols-2">
                {group.units.map((unit) => {
                  const isChecked = selectedSet.has(unit.id);

                  return (
                    <label
                      key={unit.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 transition-colors ${
                        isChecked
                          ? "border-primary/40 bg-primary/5"
                          : "border-transparent hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Checkbox
                          checked={isChecked}
                          disabled={disabled}
                          onCheckedChange={(checked) =>
                            toggleUnit(unit.id, Boolean(checked))
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-xs font-medium text-foreground">
                            <Building2
                              aria-hidden="true"
                              className="size-3 shrink-0 text-muted-foreground"
                            />
                            <span className="truncate">{unit.name}</span>
                          </div>
                          <p className="truncate font-mono text-[10px] text-muted-foreground">
                            {unit.code}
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
            </div>
          );
        })}
      </div>
    </div>
  );
}
