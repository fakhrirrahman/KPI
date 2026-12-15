"use client";

import * as React from "react";
import { CalendarDays } from "lucide-react";
import type { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

interface DashboardDateRangeFilterProps {
  startDate: string;
  endDate: string;
  onRangeChange: (startDate: string, endDate: string) => void;
  disabled?: boolean;
}

function parseLocalIsoDate(iso: string): Date | undefined {
  const parts = iso.split("-");
  if (parts.length !== 3) return undefined;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  const monthLabel = SHORT_MONTHS_ID[Number(m) - 1] ?? m;
  return `${d} ${monthLabel} ${y}`;
}

const MIN_CALENDAR_MONTH = new Date(2020, 0);
const MAX_CALENDAR_MONTH = new Date(2035, 11);

export function DashboardDateRangeFilter({
  startDate,
  endDate,
  onRangeChange,
  disabled = false,
}: DashboardDateRangeFilterProps) {
  const [open, setOpen] = React.useState(false);

  const committedRange = React.useMemo<DateRange>(
    () => ({
      from: parseLocalIsoDate(startDate),
      to: parseLocalIsoDate(endDate),
    }),
    [startDate, endDate]
  );

  const [draftRange, setDraftRange] = React.useState<DateRange | undefined>(
    committedRange
  );

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setDraftRange(committedRange);
    }
    setOpen(nextOpen);
  }

  function handleApply() {
    if (!draftRange?.from) return;
    const nextStart = toLocalIsoDate(draftRange.from);
    const nextEnd = toLocalIsoDate(draftRange.to ?? draftRange.from);
    setOpen(false);
    onRangeChange(
      nextStart <= nextEnd ? nextStart : nextEnd,
      nextStart <= nextEnd ? nextEnd : nextStart
    );
  }

  const draftPreview = React.useMemo(() => {
    if (!draftRange?.from) return "Pilih rentang tanggal";
    const fromStr = formatDisplayDate(toLocalIsoDate(draftRange.from));
    if (!draftRange.to) return `${fromStr} - pilih tanggal selesai`;
    const toStr = formatDisplayDate(toLocalIsoDate(draftRange.to));
    return `${fromStr} - ${toStr}`;
  }, [draftRange]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            disabled={disabled}
            aria-label="Pilih rentang tanggal dashboard"
            className="h-10 gap-2 rounded-[10px] border-border bg-card px-3 font-normal hover:border-primary hover:bg-card hover:text-[var(--pulse-red-text)]"
          />
        }
      >
        <CalendarDays
          aria-hidden="true"
          className="size-4 text-muted-foreground"
        />
        <span className="font-mono text-xs font-medium tabular-nums">
          {formatDisplayDate(startDate)} - {formatDisplayDate(endDate)}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="range"
          numberOfMonths={1}
          captionLayout="dropdown"
          startMonth={MIN_CALENDAR_MONTH}
          endMonth={MAX_CALENDAR_MONTH}
          selected={draftRange}
          defaultMonth={draftRange?.from ?? committedRange.from}
          onSelect={setDraftRange}
        />
        <div className="flex flex-col gap-2 border-t px-3 py-2.5">
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {draftPreview}
          </span>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!draftRange?.from}
              onClick={handleApply}
            >
              Terapkan
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
