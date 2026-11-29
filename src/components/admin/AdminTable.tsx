import type { Key, ReactNode } from 'react';

export type AdminTableAlign = 'left' | 'center' | 'right';

export interface AdminTableColumn<T> {
  /** Identificador único de la columna; también se usa como clave del dato. */
  key: string;
  /** Contenido del encabezado. */
  header: ReactNode;
  /** Render personalizado de la celda. Si se omite, se usa `row[key]`. */
  render?: (row: T, rowIndex: number) => ReactNode;
  /** Ancho CSS de la columna (ej. "80px", "20%"). */
  width?: string;
  align?: AdminTableAlign;
  className?: string;
}

export interface AdminTableProps<T> {
  columns: AdminTableColumn<T>[];
  data: T[];
  /** Key de la columna que debe quedar fija al hacer scroll horizontal. */
  stickyColumn?: string;
  /** Key estable por fila; por defecto se usa el índice. */
  rowKey?: (row: T, rowIndex: number) => Key;
  /** Estado a mostrar cuando no hay datos. */
  emptyState?: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export default function AdminTable<T>({
  columns,
  data,
  stickyColumn,
  rowKey,
  emptyState,
  className,
  ariaLabel,
}: AdminTableProps<T>) {
  if (data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  const effectiveStickyColumn = stickyColumn ?? columns[0]?.key;
  const wrapperClassName = ['admin-table-wrapper', className].filter(Boolean).join(' ');

  const getCellClassName = (column: AdminTableColumn<T>): string | undefined => {
    const classes = [
      column.key === effectiveStickyColumn ? 'admin-data-table__cell--sticky' : '',
      column.align && column.align !== 'left' ? `admin-data-table__cell--${column.align}` : '',
      column.className ?? '',
    ].filter(Boolean);

    return classes.length > 0 ? classes.join(' ') : undefined;
  };

  return (
    <div className={wrapperClassName}>
      <table className="admin-data-table" aria-label={ariaLabel}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={getCellClassName(column)}
                style={column.width ? { width: column.width } : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, rowIndex) => (
            <tr key={rowKey ? rowKey(row, rowIndex) : rowIndex}>
              {columns.map((column) => {
                const rawValue = (row as unknown as Record<string, unknown>)[column.key];

                return (
                  <td key={column.key} className={getCellClassName(column)}>
                    {column.render
                      ? column.render(row, rowIndex)
                      : (rawValue as ReactNode) ?? ''}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
