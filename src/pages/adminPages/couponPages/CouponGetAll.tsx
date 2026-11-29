import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import '../../../static/css/users/usersGetAll.css';
import '../../../static/css/coupons/couponGetAll.css';
import DeleteConfirm from '../../../components/DeleteConfirm';
import { couponService } from '../../../services';
import { errorHandler } from '../../../utils/errorHandler';
import {
  WELCOME_STATE_META,
  getExpiryHint,
  getExpiryInfo,
  getStatusInfo,
  getWelcomeState,
  isWelcomeCoupon,
  parseExpiringDate,
} from '../../../utils/couponStatus';
import type { Coupon } from '../../../types/couponType';
import type { WelcomeState } from '../../../utils/couponStatus';

/**
 * Grupos de ordenamiento:
 *  0 → cupones de bienvenida activos (incluye "por expirar")
 *  1 → otros cupones activos
 *  2 → cupones expirados o no vigentes
 */
function getCouponGroup(coupon: Coupon, now: Date): number {
  const { expired } = getExpiryInfo(coupon.expiringDate, now);
  const normalizedStatus = (coupon.status ?? '').trim().toLowerCase();
  const statusActive = normalizedStatus === 'activo' || normalizedStatus === 'active';

  if (expired || !statusActive) return 2;
  return isWelcomeCoupon(coupon) ? 0 : 1;
}

function formatDiscount(discount: number): string {
  if (discount === undefined || discount === null) return '0%';
  return `${discount}%`;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return 'Sin fecha';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function WelcomeBadge({ state }: { state: WelcomeState }) {
  const meta = WELCOME_STATE_META[state];

  return (
    <span className="coupon-type-badge coupon-type-badge--welcome">
      <span aria-hidden="true">🎁</span>
      <span>Bienvenida</span>
      <span className="coupon-welcome-state" style={{ color: meta.color }}>
        <span
          className="coupon-welcome-dot"
          style={{ backgroundColor: meta.color }}
          aria-hidden="true"
        />
        {meta.label}
      </span>
    </span>
  );
}

function CouponTypeBadge({
  coupon,
  activeWelcomeId,
  now
}: {
  coupon: Coupon;
  activeWelcomeId: number | null;
  now: Date;
}) {
  if (!isWelcomeCoupon(coupon)) {
    return <span className="coupon-type-badge coupon-type-badge--normal">Cupón Normal</span>;
  }

  return <WelcomeBadge state={getWelcomeState(coupon, activeWelcomeId, now)} />;
}

function StatusBadge({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { label, background, color } = getStatusInfo(coupon, now);

  return (
    <span className="coupon-status-badge" style={{ backgroundColor: background, color }}>
      {label}
    </span>
  );
}

function ExpiryCell({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { date, expired, daysLeft } = getExpiryInfo(coupon.expiringDate, now);
  const hint = getExpiryHint(expired, daysLeft, Boolean(date));

  return (
    <div className="coupon-expiry">
      <span className="coupon-expiry-date">{formatDate(coupon.expiringDate)}</span>
      {hint && (
        <span
          className={`coupon-expiry-hint ${
            hint.tone === 'expired' ? 'is-expired' : 'is-soon'
          }`}
        >
          {hint.text}
        </span>
      )}
    </div>
  );
}

export default function CouponGetAll() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [activeWelcomeId, setActiveWelcomeId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados para el modal de confirmación
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [couponToDelete, setCouponToDelete] = useState<Coupon | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Contexto para notificaciones Toast
  const { showNotification } = useOutletContext<{
    showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void;
  }>();

  const getAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [data, activeWelcome] = await Promise.all([
        couponService.getAll(),
        couponService.getActiveWelcomeCoupon(),
      ]);

      setCoupons(Array.isArray(data) ? data : []);
      setActiveWelcomeId(activeWelcome?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar cupones');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    getAll();
  }, [getAll]);

  const handleRetry = () => {
    getAll();
  };

  const handleDeleteClick = (coupon: Coupon) => {
    setCouponToDelete(coupon);
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (!couponToDelete || !couponToDelete.id) return;

    setIsDeleting(true);
    try {
      await couponService.remove(couponToDelete.id);
      setCoupons(prev => prev.filter(c => c.id !== couponToDelete.id));
      setShowDeleteModal(false);
      setCouponToDelete(null);
      showNotification(`Cupón #${couponToDelete.id} eliminado con éxito`, 'success');
    } catch (err) {
      showNotification(errorHandler(err), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setShowDeleteModal(false);
    setCouponToDelete(null);
  };

  const now = new Date();

  // Orden: bienvenida activa → otros activos → expirados/no vigentes.
  // Dentro de cada grupo, por fecha de vencimiento ascendente.
  const sortedCoupons = [...coupons].sort((a, b) => {
    const groupDiff = getCouponGroup(a, now) - getCouponGroup(b, now);
    if (groupDiff !== 0) return groupDiff;

    const aTime = parseExpiringDate(a.expiringDate)?.getTime() ?? Number.POSITIVE_INFINITY;
    const bTime = parseExpiringDate(b.expiringDate)?.getTime() ?? Number.POSITIVE_INFINITY;
    if (aTime !== bTime) return aTime - bTime;

    return a.id - b.id;
  });

  if (loading) {
    return (
      <div className="users-getall-container">
        <div className="users-container">
          <h2 className="users-title">Lista de Cupones</h2>
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p className="loading-text">Cargando cupones...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="users-getall-container">
        <div className="users-container">
          <h2 className="users-title">Lista de Cupones</h2>
          <div className="error-container">
            <div className="error-message">
              <p>Error: {error}</p>
            </div>
            <button onClick={handleRetry} className="retry-button">
              Reintentar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="users-getall-container">
      <div className="users-container">
        <h2 className="users-title">Lista de Cupones</h2>

        {coupons.length === 0 ? (
          <div className="no-users-message">
            <p>No hay cupones disponibles.</p>
          </div>
        ) : (
          <>
            <div className="users-summary">
              Total de cupones: <strong>{coupons.length}</strong>
            </div>

            <div className="table-container">
              <table className="users-table">
                <thead className="table-header">
                  <tr>
                    <th>ID</th>
                    <th>Tipo</th>
                    <th>Descuento</th>
                    <th>Estado</th>
                    <th className="coupon-expiry-cell">Fecha de Vencimiento</th>
                    <th className="coupon-actions-cell">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedCoupons.map((coupon, index) => (
                    <tr key={coupon.id || index} className="table-row">
                      <td className="table-cell">#{coupon.id}</td>
                      <td className="table-cell">
                        <CouponTypeBadge
                          coupon={coupon}
                          activeWelcomeId={activeWelcomeId}
                          now={now}
                        />
                      </td>
                      <td className="table-cell">
                        <strong>{formatDiscount(coupon.discount)}</strong>
                      </td>
                      <td className="table-cell">
                        <StatusBadge coupon={coupon} now={now} />
                      </td>
                      <td className="table-cell coupon-expiry-cell">
                        <ExpiryCell coupon={coupon} now={now} />
                      </td>
                      <td className="table-cell coupon-actions-cell">
                        <div className="action-buttons">
                          <Link
                            to={`/admin/coupons/detail/${coupon.id}`}
                            className="action-button view-button"
                            title="Ver detalles"
                          >
                            Ver
                          </Link>
                          <Link
                            to={`/admin/coupons/update/${coupon.id}`}
                            className="action-button edit-button"
                            title="Editar cupón"
                          >
                            Editar
                          </Link>
                          <button
                            onClick={() => handleDeleteClick(coupon)}
                            className="action-button delete-button"
                            title={`Eliminar cupón #${coupon.id}`}
                          >
                            🗑️ Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <DeleteConfirm
        isOpen={showDeleteModal}
        title="Eliminar Cupón"
        message="¿Estás seguro de que quieres eliminar este cupón? Esta acción no se puede deshacer."
        itemName={couponToDelete ? `Cupón #${couponToDelete.id} (${formatDiscount(couponToDelete.discount)})` : undefined}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Cupón"
        cancelText="Cancelar"
        isLoading={isDeleting}
      />
    </div>
  );
}
