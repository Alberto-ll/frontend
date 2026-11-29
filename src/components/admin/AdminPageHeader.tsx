import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { FaPlus } from 'react-icons/fa';

export interface AdminBreadcrumb {
  label: string;
  to?: string;
}

export interface AdminCreateAction {
  label: string;
  to: string;
  icon?: ReactNode;
}

export interface AdminPageHeaderProps {
  /** Título principal de la página. */
  title: string;
  /** Texto secundario bajo el título. */
  subtitle?: ReactNode;
  /** Ruta de navegación; el último elemento se marca como actual. */
  breadcrumbs?: AdminBreadcrumb[];
  /** Contenido de la píldora del header (por ejemplo, "Modo Administrador"). */
  badge?: ReactNode;
  /** Acción destacada de creación. */
  createButton?: AdminCreateAction;
  /** Acciones adicionales a la derecha del header. */
  actions?: ReactNode;
  className?: string;
}

export default function AdminPageHeader({
  title,
  subtitle,
  breadcrumbs,
  badge,
  createButton,
  actions,
  className,
}: AdminPageHeaderProps) {
  const heroClassName = ['admin-hero', className].filter(Boolean).join(' ');
  const hasAside = Boolean(badge || createButton || actions);

  return (
    <header className={heroClassName}>
      <div className="admin-hero__content">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="admin-hero__breadcrumbs" aria-label="Ruta de navegación">
            {breadcrumbs.map((breadcrumb, index) => (
              <span key={`${breadcrumb.label}-${index}`} className="admin-hero__breadcrumb">
                {index > 0 && (
                  <span className="admin-hero__breadcrumb-separator" aria-hidden="true">
                    /
                  </span>
                )}
                {breadcrumb.to ? (
                  <Link to={breadcrumb.to}>{breadcrumb.label}</Link>
                ) : (
                  <span aria-current="page">{breadcrumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}

        <h1 className="admin-hero__title">{title}</h1>
        {subtitle && <p className="admin-hero__subtitle">{subtitle}</p>}
      </div>

      {hasAside && (
        <div className="admin-hero__aside">
          {badge && <span className="admin-hero__badge">{badge}</span>}
          {actions}
          {createButton && (
            <Link to={createButton.to} className="admin-btn admin-btn--primary">
              {createButton.icon ?? <FaPlus />} {createButton.label}
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
