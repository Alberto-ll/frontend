import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { FaEdit, FaEye, FaGift, FaTicketAlt, FaTrash } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import DeleteConfirm from '../../../components/DeleteConfirm';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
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
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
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
    <span className="admin-badge admin-badge--welcome">
      <FaGift aria-hidden="true" />
      <span>Bienvenida</span>
      <span className="admin-badge__state" style={{ color: meta.color }}>
        <span
          className="admin-badge__dot"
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
    return <span className="admin-badge admin-badge--neutral">Cupón Normal</span>;
  }

  return <WelcomeBadge state={getWelcomeState(coupon, activeWelcomeId, now)} />;
}

function StatusBadge({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { label, background, color } = getStatusInfo(coupon, now);

  return (
    <span className="admin-badge" style={{ backgroundColor: background, color }}>
      {label}
    </span>
  );
}

function ExpiryCell({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { date, expired, daysLeft } = getExpiryInfo(coupon.expiringDate, now);
  const hint = getExpiryHint(expired, daysLeft, Boolean(date));

  return (
    <div className="admin-expiry">
      <span className="admin-expiry__date">{formatDate(coupon.expiringDate)}</span>
      {hint && (
        <span
          className={`admin-expiry__hint ${
            hint.tone === 'expired' ? 'admin-expiry__hint--expired' : 'admin-expiry__hint--soon'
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

  const activeCount = coupons.filter((coupon) => getCouponGroup(coupon, now) < 2).length;

  const columns: AdminTableColumn<Coupon>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '80px',
      align: 'center',
      render: (coupon) => `#${coupon.id}`,
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (coupon) => (
        <CouponTypeBadge coupon={coupon} activeWelcomeId={activeWelcomeId} now={now} />
      ),
    },
    {
      key: 'discount',
      header: 'Descuento',
      align: 'center',
      render: (coupon) => <strong>{formatDiscount(coupon.discount)}</strong>,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (coupon) => <StatusBadge coupon={coupon} now={now} />,
    },
    {
      key: 'expiringDate',
      header: 'Vencimiento',
      render: (coupon) => <ExpiryCell coupon={coupon} now={now} />,
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (coupon) => (
        <div className="admin-row-actions">
          <Link
            to={`/admin/coupons/detail/${coupon.id}`}
            className="admin-icon-btn admin-icon-btn--view"
            title="Ver detalles"
            aria-label={`Ver detalles del cupón #${coupon.id}`}
          >
            <FaEye />
          </Link>
          <Link
            to={`/admin/coupons/update/${coupon.id}`}
            className="admin-icon-btn admin-icon-btn--edit"
            title="Editar cupón"
            aria-label={`Editar cupón #${coupon.id}`}
          >
            <FaEdit />
          </Link>
          <button
            type="button"
            onClick={() => handleDeleteClick(coupon)}
            className="admin-icon-btn admin-icon-btn--danger"
            title={`Eliminar cupón #${coupon.id}`}
            aria-label={`Eliminar cupón #${coupon.id}`}
          >
            <FaTrash />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page">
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

      <AdminPageHeader
        title="Gestión de Cupones"
        subtitle="Promociones, descuentos y vigencia de los beneficios para reservas."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Cupones' },
        ]}
        createButton={{ label: 'Nuevo Cupón', to: '/admin/coupons/add' }}
      />

      {!loading && !error && coupons.length > 0 && (
        <div className="admin-metrics-grid">
          <StatCard icon={<FaTicketAlt />} value={coupons.length} label="Cupones" tone="red" />
          <StatCard icon={<FaGift />} value={activeCount} label="Vigentes" tone="green" />
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={5} label="Cargando cupones" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={handleRetry} />
      ) : (
        <AdminTable<Coupon>
          columns={columns}
          data={sortedCoupons}
          stickyColumn="type"
          rowKey={(coupon) => coupon.id}
          ariaLabel="Listado de cupones"
          emptyState={
            <AdminEmptyState
              icon={<FaTicketAlt />}
              title="No hay cupones disponibles"
              message="Creá el primer cupón de descuento para tus reservas."
              action={
                <Link to="/admin/coupons/add" className="admin-btn admin-btn--primary">
                  Nuevo Cupón
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
}
