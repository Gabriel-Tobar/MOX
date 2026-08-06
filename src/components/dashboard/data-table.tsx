import { EmptyState } from "@/components/common";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  render: (row: T) => React.ReactNode;
}

const alignCls = { left: "text-left", right: "text-right", center: "text-center" } as const;

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  emptyLabel,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  emptyLabel?: string;
}) {
  if (rows.length === 0) return <EmptyState label={emptyLabel ?? "Nada por aqui ainda."} />;

  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[560px] text-left text-[0.84rem]">
        <thead>
          <tr className="border-b border-line">
            {columns.map((c) => (
              <th
                key={c.key}
                className={cn(
                  "whitespace-nowrap px-2.5 py-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-dim",
                  alignCls[c.align ?? "left"],
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.id} className="transition-colors hover:bg-surface-2">
              {columns.map((c) => (
                <td key={c.key} className={cn("whitespace-nowrap px-2.5 py-3 text-text", alignCls[c.align ?? "left"])}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
