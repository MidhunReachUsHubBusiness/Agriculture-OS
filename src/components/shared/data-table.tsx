"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
} from "@tanstack/react-table";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "./empty-state";
import { TableLoadingSkeleton } from "./loading-state";
import { cn } from "@/lib/utils";

export interface DataTableServerPagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onLimitChange?: (limit: number) => void;
}

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey?: string;
  searchPlaceholder?: string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  toolbarActions?: React.ReactNode;
  defaultPageSize?: number;
  serverPagination?: DataTableServerPagination;
  onSearchChange?: (value: string) => void;
  className?: string;
}

/**
 * Reusable TanStack Table wrapper supporting sorting, search filtering,
 * loading skeletons, empty states, and client or server-driven pagination.
 */
export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = "Filter records...",
  isLoading = false,
  emptyTitle = "No records found",
  emptyDescription = "Adjust your search or create a new record when available.",
  toolbarActions,
  defaultPageSize = 10,
  serverPagination,
  onSearchChange,
  className,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [localSearch, setLocalSearch] = React.useState("");

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnFilters,
    },
    initialState: {
      pagination: {
        pageSize: serverPagination?.limit ?? defaultPageSize,
      },
    },
    manualPagination: Boolean(serverPagination),
    pageCount: serverPagination?.totalPages ?? -1,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  });

  if (isLoading) {
    return <TableLoadingSkeleton rows={5} columns={Math.max(columns.length, 4)} />;
  }

  const handleSearchInput = (value: string) => {
    setLocalSearch(value);
    if (onSearchChange) {
      onSearchChange(value);
      return;
    }
    if (searchKey) {
      table.getColumn(searchKey)?.setFilterValue(value);
    }
  };

  const currentPage = serverPagination
    ? serverPagination.page
    : table.getState().pagination.pageIndex + 1;
  const totalPages = serverPagination
    ? serverPagination.totalPages
    : Math.max(1, table.getPageCount());
  const totalItems = serverPagination
    ? serverPagination.totalItems
    : table.getFilteredRowModel().rows.length;
  const currentLimit = serverPagination
    ? serverPagination.limit
    : table.getState().pagination.pageSize;

  const canPrev = serverPagination ? currentPage > 1 : table.getCanPreviousPage();
  const canNext = serverPagination
    ? currentPage < totalPages
    : table.getCanNextPage();

  return (
    <div className={cn("space-y-4", className)}>
      {(searchKey || onSearchChange || toolbarActions) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {(searchKey || onSearchChange) ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={localSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder={searchPlaceholder}
                className="pl-8"
                aria-label={searchPlaceholder}
              />
            </div>
          ) : (
            <div />
          )}
          {toolbarActions && (
            <div className="flex flex-wrap items-center gap-2">{toolbarActions}</div>
          )}
        </div>
      )}

      {table.getRowModel().rows.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
          <Table>
            <TableHeader className="bg-muted/40">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    return (
                      <TableHead key={header.id} className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1.5 hover:text-foreground"
                          >
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                            <ArrowUpDown className="size-3.5 opacity-60" />
                          </button>
                        ) : (
                          flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="px-4 py-3 text-sm">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          Showing <span className="font-medium text-foreground">{table.getRowModel().rows.length}</span> of{" "}
          <span className="font-medium text-foreground">{totalItems}</span> records
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span>Rows</span>
            <Select
              value={String(currentLimit)}
              onValueChange={(value) => {
                if (!value) return;
                const parsed = Number(value);
                if (serverPagination?.onLimitChange) {
                  serverPagination.onLimitChange(parsed);
                } else {
                  table.setPageSize(parsed);
                }
              }}
            >
              <SelectTrigger size="sm" className="w-[70px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!canPrev}
              aria-label="Previous page"
              onClick={() => {
                if (serverPagination) {
                  serverPagination.onPageChange(currentPage - 1);
                } else {
                  table.previousPage();
                }
              }}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={!canNext}
              aria-label="Next page"
              onClick={() => {
                if (serverPagination) {
                  serverPagination.onPageChange(currentPage + 1);
                } else {
                  table.nextPage();
                }
              }}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
