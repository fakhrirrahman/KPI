import { BadRequestError } from "@/app/api/_http/errors";

export interface PaginationParams {
  isPaginated: boolean;
  page: number;
  pageSize: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export function parsePaginationParams(
  searchParams: URLSearchParams,
  defaultPageSize = 10,
  maxPageSize = 100
): PaginationParams {
  const rawPage = searchParams.get("page");
  const rawPageSize =
    searchParams.get("pageSize") ?? searchParams.get("perPage");

  const isPaginated = rawPage !== null || rawPageSize !== null;

  let page = 1;
  if (rawPage !== null && rawPage.trim() !== "") {
    if (!/^\d+$/.test(rawPage.trim())) {
      throw new BadRequestError("Parameter 'page' harus berupa angka positif.");
    }
    page = Number(rawPage.trim());
    if (!Number.isSafeInteger(page) || page < 1) {
      throw new BadRequestError("Parameter 'page' minimal 1.");
    }
  }

  let pageSize = defaultPageSize;
  if (rawPageSize !== null && rawPageSize.trim() !== "") {
    if (!/^\d+$/.test(rawPageSize.trim())) {
      throw new BadRequestError(
        "Parameter 'pageSize' harus berupa angka positif."
      );
    }
    pageSize = Number(rawPageSize.trim());
    if (
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > maxPageSize
    ) {
      throw new BadRequestError(
        `Parameter 'pageSize' harus antara 1 dan ${maxPageSize}.`
      );
    }
  }

  return { isPaginated, page, pageSize };
}

export function paginateItems<T>(
  allItems: readonly T[],
  params: PaginationParams
): { items: T[]; pagination: PaginationMeta } {
  const total = allItems.length;

  if (!params.isPaginated) {
    return {
      items: [...allItems],
      pagination: {
        page: 1,
        pageSize: total > 0 ? total : params.pageSize,
        total,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
    };
  }

  const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
  const safePage = Math.min(params.page, totalPages);
  const start = (safePage - 1) * params.pageSize;
  const items = allItems.slice(start, start + params.pageSize);

  return {
    items,
    pagination: {
      page: safePage,
      pageSize: params.pageSize,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
  };
}
