import type { ReactNode } from 'react';
import { FaInbox } from 'react-icons/fa';

export interface AdminEmptyStateProps {
  /** Título del estado vacío. */
  title: string;
  /** Mensaje explicativo opcional. */
  message?: string;
  /** Icono personalizado; por defecto un buzón. */
  icon?: ReactNode;
  /** Acción sugerida (por ejemplo, un botón para crear). */
  action?: ReactNode;
  className?: string;
}

export default function AdminEmptyState({
  title,
  message,
  icon,
  action,
  className,
}: AdminEmptyStateProps) {
  const stateClassName = ['admin-empty', className].filter(Boolean).join(' ');

  return (
    <div className={stateClassName}>
      <div className="admin-empty__icon" aria-hidden="true">
        {icon ?? <FaInbox />}
      </div>
      <h3 className="admin-empty__title">{title}</h3>
      {message && <p className="admin-empty__message">{message}</p>}
      {action && <div className="admin-empty__action">{action}</div>}
    </div>
  );
}
