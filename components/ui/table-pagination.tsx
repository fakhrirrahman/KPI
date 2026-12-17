"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface TablePaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages?: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: readonly number[];
  loading?: boolean;
  itemLabel?: string;
}

function buildPageNumbers(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(totalPages - 1, current + 1);

  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push("ellipsis");
  pages.push(totalPages);

  return pages;
}

export function TablePagination({
  page,
  pageSize,
  total,
  totalPages: totalPagesProp,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 20, 50],
  loading = false,
  itemLabel = "data",
}: TablePaginationProps) {
  const totalPages = Math.max(
    1,
    totalPagesProp ?? Math.ceil(total / Math.max(1, pageSize))
  );
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = total === 0 ? 0 : Math.min(safePage * pageSize, total);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-border bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          Menampilkan{" "}
          <strong className="font-mono font-semibold tabular-nums text-foreground">
            {startIndex}-{endIndex}
          </strong>{" "}
          dari{" "}
          <strong className="font-mono font-semibold tabular-nums text-foreground">
            {total}
          </strong>{" "}
          {itemLabel}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span>Per halaman:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                const parsed = Number(v);
                if (Number.isFinite(parsed) && parsed > 0) {
                  onPageSizeChange(parsed);
                }
              }}
              disabled={loading}
            >
              <SelectTrigger
                aria-label="Jumlah data per halaman"
                size="sm"
                className="h-8 w-[72px] rounded-lg bg-card font-mono text-xs"
              >
                <SelectValue>{pageSize}</SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Halaman sebelumnya"
          className="h-8 rounded-lg px-2.5 text-xs"
        >
          <ChevronLeft aria-hidden="true" className="size-3.5" />
          <span className="hidden sm:inline">Sebelumnya</span>
        </Button>

        <div className="flex items-center gap-1">
          {pageNumbers.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                className="px-1.5 font-mono text-xs text-muted-foreground"
              >
                ...
              </span>
            ) : (
              <Button
                key={item}
                type="button"
                variant={item === safePage ? "default" : "outline"}
                size="sm"
                disabled={loading}
                onClick={() => onPageChange(item)}
                aria-label={`Halaman ${item}`}
                aria-current={item === safePage ? "page" : undefined}
                className={
                  item === safePage
                    ? "pulse-btn-primary h-8 min-w-8 rounded-lg border-0 px-2 font-mono text-xs"
                    : "h-8 min-w-8 rounded-lg px-2 font-mono text-xs"
                }
              >
                {item}
              </Button>
            )
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Halaman berikutnya"
          className="h-8 rounded-lg px-2.5 text-xs"
        >
          <span className="hidden sm:inline">Berikutnya</span>
          <ChevronRight aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
