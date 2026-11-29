import { FaExclamationTriangle } from 'react-icons/fa';

export interface ErrorBannerProps {
  /** Detalle del error. */
  message: string;
  /** Título opcional; por defecto "Ocurrió un error". */
  title?: string;
  /** Si se provee, muestra el botón de reintento. */
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export default function ErrorBanner({
  message,
  title = 'Ocurrió un error',
  onRetry,
  retryLabel = 'Reintentar',
  className,
}: ErrorBannerProps) {
  const errorClassName = ['admin-error', className].filter(Boolean).join(' ');

  return (
    <div className={errorClassName} role="alert">
      <div className="admin-error__icon" aria-hidden="true">
        <FaExclamationTriangle />
      </div>
      <h3 className="admin-error__title">{title}</h3>
      <p className="admin-error__message">{message}</p>
      {onRetry && (
        <button type="button" className="admin-btn admin-btn--danger" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
