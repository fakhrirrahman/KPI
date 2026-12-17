"use client";

import * as React from "react";

export function usePagination<T>(
  items: readonly T[],
  defaultPageSize = 10
) {
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(defaultPageSize);

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const paginatedItems = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  function handlePageChange(nextPage: number) {
    setPage(Math.min(Math.max(1, nextPage), totalPages));
  }

  function handlePageSizeChange(nextSize: number) {
    setPageSize(nextSize);
    setPage(1);
  }

  return {
    page: safePage,
    pageSize,
    total,
    totalPages,
    items: paginatedItems,
    setPage: handlePageChange,
    setPageSize: handlePageSizeChange,
  };
}
