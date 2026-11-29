import type { ReactNode } from 'react';

export type StatCardTone = 'green' | 'blue' | 'orange' | 'purple' | 'red' | 'teal';

export interface StatCardProps {
  /** Icono mostrado dentro del recuadro tintado. */
  icon: ReactNode;
  /** Valor principal de la métrica. */
  value: ReactNode;
  /** Etiqueta en mayúsculas bajo el valor. */
  label: string;
  /** Color del icono. */
  tone?: StatCardTone;
  className?: string;
}

export default function StatCard({
  icon,
  value,
  label,
  tone = 'green',
  className,
}: StatCardProps) {
  const cardClassName = ['admin-metric-card', className].filter(Boolean).join(' ');

  return (
    <div className={cardClassName}>
      <div className={`admin-metric-icon ${tone}`} aria-hidden="true">
        {icon}
      </div>
      <div className="admin-metric-info">
        <span className="admin-metric-value">{value}</span>
        <span className="admin-metric-label">{label}</span>
      </div>
    </div>
  );
}
