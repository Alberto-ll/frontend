import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaEdit, FaGift, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import DeleteConfirm from "../../../components/DeleteConfirm";
import { couponService, userCouponService } from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import {
  WELCOME_STATE_META,
  getExpiryInfo,
  getStatusInfo,
  getWelcomeState,
  isWelcomeCoupon,
} from "../../../utils/couponStatus";
import type { Coupon } from "../../../types/couponType";
import "../../../static/css/adminUi.css";

function formatDiscount(discount?: number): string {
  if (discount === undefined || discount === null) return "0%";
  return `${discount}%`;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "Sin fecha";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/**
 * Indicador relativo de vencimiento para la vista de detalle.
 * A diferencia de la lista (que solo muestra el aviso cuando está por
 * expirar), aquí siempre se indica la distancia respecto de hoy.
 */
function getRelativeExpiry(
  expiringDate: string | undefined,
  now: Date
): { text: string; tone: "expired" | "soon" | "neutral" } | null {
  const { date, expired, daysLeft } = getExpiryInfo(expiringDate, now);
  if (!date || daysLeft === null) return null;

  if (expired) {
    const days = Math.abs(daysLeft);
    return {
      text: `Venció hace ${days} ${days === 1 ? "día" : "días"}`,
      tone: "expired",
    };
  }

  if (daysLeft === 0) return { text: "Vence hoy", tone: "soon" };
  if (daysLeft === 1) return { text: "Vence mañana", tone: "soon" };
  if (daysLeft <= 7) return { text: `Vence en ${daysLeft} días`, tone: "soon" };

  return { text: `Vence en ${daysLeft} días`, tone: "neutral" };
}

function CouponTypeBadge({
  coupon,
  activeWelcomeId,
  now,
}: {
  coupon: Coupon;
  activeWelcomeId: number | null;
  now: Date;
}) {
  if (!isWelcomeCoupon(coupon)) {
    return <span className="admin-badge admin-badge--neutral">Cupón Normal</span>;
  }

  const meta = WELCOME_STATE_META[getWelcomeState(coupon, activeWelcomeId, now)];

  return (
    <span className="admin-badge admin-badge--welcome">
      <FaGift aria-hidden="true" />
      <span>Cupón de Bienvenida</span>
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

function CouponStatusBadge({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { label, background, color } = getStatusInfo(coupon, now);

  return (
    <span
      className="admin-badge"
      style={{ backgroundColor: background, color }}
    >
      {label}
    </span>
  );
}

export default function CouponGetOne() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();

  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [activeWelcomeId, setActiveWelcomeId] = useState<number | null>(null);
  const [assignmentCount, setAssignmentCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchId, setSearchId] = useState("");
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    isLoading: false,
  });

  const loadAssignmentCount = useCallback(async (couponId: number) => {
    try {
      const assignments = await userCouponService.getAll();
      const list = Array.isArray(assignments) ? assignments : [];
      const count = list.filter((uc) => {
        const ref = uc.coupon as unknown;
        const assignedCouponId =
          typeof ref === "number"
            ? ref
            : (ref as { id?: number } | null | undefined)?.id;
        return assignedCouponId === couponId;
      }).length;
      setAssignmentCount(count);
    } catch {
      // El contador es información opcional: si no está disponible se oculta.
      setAssignmentCount(null);
    }
  }, []);

  const fetchCoupon = useCallback(
    async (targetId: string | number) => {
      try {
        setLoading(true);
        setError(null);
        setAssignmentCount(null);

        const [data, activeWelcome] = await Promise.all([
          couponService.getOne(targetId),
          couponService.getActiveWelcomeCoupon(),
        ]);

        setCoupon(data);
        setActiveWelcomeId(activeWelcome?.id ?? null);
        loadAssignmentCount(data.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar cupón");
        setCoupon(null);
      } finally {
        setLoading(false);
      }
    },
    [loadAssignmentCount],
  );

  useEffect(() => {
    if (id) {
      fetchCoupon(id);
    }
  }, [id, fetchCoupon]);

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchId.trim()) {
      fetchCoupon(searchId.trim());
    }
  };

  const handleDeleteClick = () => {
    setDeleteModal({ isOpen: true, isLoading: false });
  };

  const handleCancelDelete = () => {
    setDeleteModal({ isOpen: false, isLoading: false });
  };

  const handleConfirmDelete = async () => {
    if (!coupon) return;

    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await couponService.remove(coupon.id);
      showNotification(`Cupón #${coupon.id} eliminado con éxito`, "success");
      navigate("/admin/coupons/getAll");
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
      showNotification(errorHandler(err), "error");
    }
  };

  // Vista de búsqueda manual cuando no hay ID en la URL ni cupón cargado.
  if (!id && !coupon) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          title="Buscar Cupón por ID"
          subtitle="Ingresá el identificador del cupón que querés consultar."
          breadcrumbs={[
            { label: 'Dashboard', to: '/admin' },
            { label: 'Cupones', to: '/admin/coupons/getAll' },
            { label: 'Buscar' },
          ]}
        />

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleManualSearch} className="admin-form">
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label htmlFor="searchId" className="admin-form-label">ID del Cupón</label>
              <input
                id="searchId"
                type="number"
                className="admin-input"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Ingrese ID (ej: 1)"
                required
              />
            </div>
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-btn admin-btn--primary">
              Buscar
            </button>
          </div>
        </form>

        {loading && <LoadingSkeleton rows={4} label="Cargando cupón" />}
      </div>
    );
  }

  const now = new Date();
  const welcome = coupon ? isWelcomeCoupon(coupon) : false;
  const isActiveWelcome = coupon !== null && activeWelcomeId !== null && coupon.id === activeWelcomeId;
  const relativeExpiry = coupon ? getRelativeExpiry(coupon.expiringDate, now) : null;

  return (
    <div className="admin-page">
      <DeleteConfirm
        isOpen={deleteModal.isOpen}
        title="Confirmar Eliminación de Cupón"
        message="¿Estás seguro de que quieres eliminar este cupón? Esta acción no se puede deshacer."
        itemName={coupon ? `Cupón #${coupon.id} (${formatDiscount(coupon.discount)})` : undefined}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Cupón"
        cancelText="Cancelar"
        isLoading={deleteModal.isLoading}
      />

      <AdminPageHeader
        title="Detalle del Cupón"
        subtitle={coupon ? `Cupón #${coupon.id}` : undefined}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Cupones', to: '/admin/coupons/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          coupon ? (
            <>
              <Link to={`/admin/coupons/update/${coupon.id}`} className="admin-btn admin-btn--primary">
                <FaEdit /> Editar
              </Link>
              <button type="button" onClick={handleDeleteClick} className="admin-btn admin-btn--danger">
                <FaTrash /> Eliminar
              </button>
            </>
          ) : undefined
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} label="Cargando cupón" />
      ) : error || !coupon ? (
        <ErrorBanner
          title="No se pudo cargar el cupón"
          message={error || "Cupón no encontrado"}
        />
      ) : (
        <>
          <div className="admin-detail-card">
            <div className="admin-detail-grid">
              <div className="admin-detail-row">
                <span className="admin-detail-label">ID</span>
                <span className="admin-detail-value">#{coupon.id}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Tipo</span>
                <span>
                  <CouponTypeBadge
                    coupon={coupon}
                    activeWelcomeId={activeWelcomeId}
                    now={now}
                  />
                </span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Descuento</span>
                <span className="admin-detail-value">{formatDiscount(coupon.discount)}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Estado</span>
                <span>
                  <CouponStatusBadge coupon={coupon} now={now} />
                </span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Fecha de Vencimiento</span>
                <div className="admin-expiry">
                  <span className="admin-expiry__date">
                    {formatDate(coupon.expiringDate)}
                  </span>
                  {relativeExpiry && (
                    <span
                      className={`admin-expiry__hint ${
                        relativeExpiry.tone === "expired"
                          ? "admin-expiry__hint--expired"
                          : relativeExpiry.tone === "soon"
                            ? "admin-expiry__hint--soon"
                            : ""
                      }`}
                    >
                      {relativeExpiry.text}
                    </span>
                  )}
                </div>
              </div>

              {assignmentCount !== null && (
                <div className="admin-detail-row">
                  <span className="admin-detail-label">Asignaciones</span>
                  <span className="admin-detail-value">
                    {assignmentCount}{" "}
                    {assignmentCount === 1 ? "asignación" : "asignaciones"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {welcome && (
            <div className="admin-alert admin-alert--info">
              <FaGift className="admin-alert__icon" aria-hidden="true" />
              <div>
                <strong>Cupón de bienvenida</strong>
                <p>Se asigna automáticamente a nuevos registros.</p>
                {isActiveWelcome ? (
                  <p>Este es el cupón de bienvenida actual.</p>
                ) : (
                  <p>No es el cupón de bienvenida vigente en este momento.</p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const CouponDetail = CouponGetOne;
