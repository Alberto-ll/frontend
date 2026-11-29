import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import "../../../static/css/users/userDetail.css";
import "../../../static/css/coupons/couponGetAll.css";
import "../../../static/css/coupons/couponGetOne.css";
import { couponService, userCouponService } from "../../../services";
import DeleteConfirm from "../../../components/DeleteConfirm";
import { errorHandler } from "../../../utils/errorHandler";
import {
  WELCOME_STATE_META,
  getExpiryInfo,
  getStatusInfo,
  getWelcomeState,
  isWelcomeCoupon,
} from "../../../utils/couponStatus";
import type { Coupon } from "../../../types/couponType";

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
    return (
      <span className="coupon-type-badge coupon-type-badge--normal">
        Cupón Normal
      </span>
    );
  }

  const meta = WELCOME_STATE_META[getWelcomeState(coupon, activeWelcomeId, now)];

  return (
    <span className="coupon-type-badge coupon-type-badge--welcome">
      <span aria-hidden="true">🎁</span>
      <span>Cupón de Bienvenida</span>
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

function CouponStatusBadge({ coupon, now }: { coupon: Coupon; now: Date }) {
  const { label, background, color } = getStatusInfo(coupon, now);

  return (
    <span
      className="coupon-status-badge"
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

  if (loading) {
    return (
      <div className="detail-container">
        <h2 className="detail-title">Detalle del Cupón</h2>
        <p className="loading-text">Cargando información del cupón...</p>
      </div>
    );
  }

  if (!id && !coupon) {
    return (
      <div className="detail-container">
        <h2 className="detail-title">🎟️ Buscar Cupón por ID</h2>
        <form
          onSubmit={handleManualSearch}
          style={{ maxWidth: "400px", marginTop: "1.5rem" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <label htmlFor="searchId" style={{ fontWeight: 600 }}>
              ID del Cupón:
            </label>
            <div style={{ display: "flex", gap: "8px" }}>
              <input
                id="searchId"
                type="number"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Ingrese ID (ej: 1)"
                required
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: "6px",
                  border: "1px solid #bdc3c7",
                }}
              />
              <button
                type="submit"
                style={{
                  padding: "8px 16px",
                  backgroundColor: "#2ecc71",
                  color: "white",
                  border: "none",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Buscar
              </button>
            </div>
          </div>
        </form>
        {error && (
          <div className="error-message" style={{ marginTop: "1rem" }}>
            <p>❌ {error}</p>
          </div>
        )}
      </div>
    );
  }

  if (error || !coupon) {
    return (
      <div className="detail-container">
        <h2 className="detail-title">Detalle del Cupón</h2>
        <div className="error-message">
          <p>❌ Error: {error || "Cupón no encontrado"}</p>
        </div>
        <button
          onClick={() => navigate("/admin/coupons/getAll")}
          className="back-button"
        >
          Volver a la lista
        </button>
      </div>
    );
  }

  const now = new Date();
  const welcome = isWelcomeCoupon(coupon);
  const isActiveWelcome = activeWelcomeId !== null && coupon.id === activeWelcomeId;
  const relativeExpiry = getRelativeExpiry(coupon.expiringDate, now);

  return (
    <div className="detail-container">
      <DeleteConfirm
        isOpen={deleteModal.isOpen}
        title="Confirmar Eliminación de Cupón"
        message="¿Estás seguro de que quieres eliminar este cupón? Esta acción no se puede deshacer."
        itemName={`Cupón #${coupon.id} (${formatDiscount(coupon.discount)})`}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Cupón"
        cancelText="Cancelar"
        isLoading={deleteModal.isLoading}
      />

      <div className="detail-top-bar">
        <button
          onClick={() => navigate("/admin/coupons/getAll")}
          className="back-nav-button"
        >
          ← Volver a la lista
        </button>
      </div>

      <h2 className="detail-title">🎟️ Detalle del Cupón</h2>

      <div className="detail-card">
        <div className="detail-grid">
          <div className="detail-item">
            <label>ID:</label>
            <span>#{coupon.id}</span>
          </div>

          <div className="detail-item">
            <label>Tipo:</label>
            <div>
              <CouponTypeBadge
                coupon={coupon}
                activeWelcomeId={activeWelcomeId}
                now={now}
              />
            </div>
          </div>

          <div className="detail-item">
            <label>Descuento:</label>
            <span
              style={{
                fontSize: "1.25rem",
                fontWeight: "bold",
                color: "#38bdf8",
              }}
            >
              {formatDiscount(coupon.discount)}
            </span>
          </div>

          <div className="detail-item">
            <label>Estado:</label>
            <div>
              <CouponStatusBadge coupon={coupon} now={now} />
            </div>
          </div>

          <div className="detail-item">
            <label>Fecha de Vencimiento:</label>
            <div className="coupon-expiry">
              <span className="coupon-expiry-date">
                {formatDate(coupon.expiringDate)}
              </span>
              {relativeExpiry && (
                <span
                  className={`coupon-expiry-hint ${
                    relativeExpiry.tone === "expired"
                      ? "is-expired"
                      : relativeExpiry.tone === "soon"
                        ? "is-soon"
                        : ""
                  }`}
                >
                  {relativeExpiry.text}
                </span>
              )}
            </div>
          </div>

          {assignmentCount !== null && (
            <div className="detail-item">
              <label>Asignaciones:</label>
              <span>
                {assignmentCount}{" "}
                {assignmentCount === 1 ? "asignación" : "asignaciones"}
              </span>
            </div>
          )}
        </div>
      </div>

      {welcome && (
        <div className="coupon-detail-note">
          <p className="coupon-detail-note-title">🎁 Cupón de bienvenida</p>
          <p>Se asigna automáticamente a nuevos registros.</p>
          {isActiveWelcome ? (
            <p className="coupon-detail-note-active">
              ✅ Este es el cupón de bienvenida actual.
            </p>
          ) : (
            <p className="coupon-detail-note-inactive">
              ⚠️ No es el cupón de bienvenida vigente en este momento.
            </p>
          )}
        </div>
      )}

      <div className="detail-actions">
        <Link to={`/admin/coupons/update/${coupon.id}`} className="edit-button">
          ✏️ Editar Cupón
        </Link>
        <button onClick={handleDeleteClick} className="delete-button">
          🗑️ Eliminar Cupón
        </button>
      </div>
    </div>
  );
}

export const CouponDetail = CouponGetOne;
