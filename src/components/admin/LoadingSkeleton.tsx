export interface LoadingSkeletonProps {
  /** Cantidad de filas esqueleto. */
  rows?: number;
  /** Muestra un bloque circular al inicio de cada fila. */
  showAvatar?: boolean;
  /** Texto accesible del estado de carga. */
  label?: string;
  className?: string;
}

const LINE_WIDTHS = ['admin-skeleton__block--short', '', 'admin-skeleton__block--medium'];

export default function LoadingSkeleton({
  rows = 5,
  showAvatar = true,
  label = 'Cargando contenido',
  className,
}: LoadingSkeletonProps) {
  const skeletonClassName = ['admin-skeleton', className].filter(Boolean).join(' ');

  return (
    <div className={skeletonClassName} role="status" aria-live="polite">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div className="admin-skeleton__row" key={rowIndex}>
          {showAvatar && (
            <span className="admin-skeleton__block admin-skeleton__block--circle" />
          )}
          {LINE_WIDTHS.map((widthClass, lineIndex) => (
            <span
              key={lineIndex}
              className={['admin-skeleton__block', widthClass].filter(Boolean).join(' ')}
            />
          ))}
        </div>
      ))}
      <span className="admin-visually-hidden">{label}</span>
    </div>
  );
}
