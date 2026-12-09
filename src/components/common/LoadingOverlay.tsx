import './LoadingOverlay.css';

export interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
}

/**
 * Overlay full-screen reutilizable para operaciones bloqueantes.
 * No renderiza nada cuando `visible` es false.
 */
export default function LoadingOverlay({
  visible,
  message = 'Cargando...',
}: LoadingOverlayProps) {
  if (!visible) return null;

  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-overlay__content">
        <div className="loading-overlay__spinner" aria-hidden="true" />
        <p className="loading-overlay__message">{message}</p>
      </div>
    </div>
  );
}
