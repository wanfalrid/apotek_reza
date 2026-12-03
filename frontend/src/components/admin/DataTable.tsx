import type { ReactNode } from 'react'
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type OnChangeFn,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'

/** TanStack Table v9: features are declared once, statically. */
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic, datetime: sortFn_datetime, text: sortFn_text },
  columnMeta: {} as { align?: 'right' },
})
type Features = typeof features

export const columnHelper = <T extends RowData>() => createColumnHelper<Features, T>()

type Props<T extends RowData> = {
  data: T[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<Features, T, any>[]
  caption: string
  empty: string
  /** Server-side sorting when both are given; otherwise columns sort in the browser. */
  sorting?: SortingState
  onSortingChange?: OnChangeFn<SortingState>
  getRowId?: (row: T) => string
  footer?: ReactNode
  busy?: boolean
}

/** TanStack Table with the panel's look: scrolls sideways on small screens, sortable headers are buttons. */
export function DataTable<T extends RowData>({ data, columns, caption, empty, sorting, onSortingChange, getRowId, footer, busy }: Props<T>) {
  const manual = !!onSortingChange
  const table = useTable({
    features,
    data,
    columns,
    getRowId: getRowId ? (row: T) => getRowId(row) : undefined,
    ...(manual ? { manualSorting: true, state: { sorting }, onSortingChange } : {}),
  })

  return (
    <div className={`overflow-hidden rounded-2xl bg-white ring-1 ring-line transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-[0.92rem]">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-surface-2 text-[0.8rem] text-ink-mute">
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const dir = header.column.getIsSorted()
                  const meta = header.column.columnDef.meta
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                      className={`px-4 py-3 font-semibold whitespace-nowrap ${meta?.align === 'right' ? 'text-right' : ''}`}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={`inline-flex items-center gap-1 hover:text-ink ${dir ? 'text-ink' : ''}`}
                        >
                          <table.FlexRender header={header} />
                          <span aria-hidden="true" className="text-[0.7rem]">
                            {dir === 'asc' ? '▲' : dir === 'desc' ? '▼' : '↕'}
                          </span>
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-line">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-ink-soft">
                  {empty}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-2/60">
                  {row.getAllCells().map((cell) => {
                    const meta = cell.column.columnDef.meta
                    return (
                      <td key={cell.id} className={`px-4 py-3 align-middle ${meta?.align === 'right' ? 'text-right tabular-nums' : ''}`}>
                        <table.FlexRender cell={cell} />
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
          {footer && <tfoot className="border-t-2 border-line bg-surface-2 font-semibold">{footer}</tfoot>}
        </table>
      </div>
    </div>
  )
}

export function Pager({ page, lastPage, total, onPage }: { page: number; lastPage: number; total?: number; onPage: (p: number) => void }) {
  if (lastPage <= 1) return total !== undefined ? <p className="mt-3 text-[0.88rem] text-ink-mute">{total} data</p> : null
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      {total !== undefined && <p className="text-[0.88rem] text-ink-mute">{total} data</p>}
      <div className="ml-auto flex items-center gap-3">
        <button type="button" className="btn btn-ghost min-h-10" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Sebelumnya
        </button>
        <span className="text-[0.9rem] text-ink-soft tabular-nums">
          {page} / {lastPage}
        </span>
        <button type="button" className="btn btn-ghost min-h-10" disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
          Berikutnya
        </button>
      </div>
    </div>
  )
}

export const selectClass =
  'h-10 rounded-xl border border-line bg-white px-3 text-[0.92rem] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'
export const inputClass =
  'h-10 rounded-xl border border-line bg-white px-3 text-[0.92rem] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'
