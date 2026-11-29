import { useCallback, useEffect, useState } from "react";
import type { Coupon } from "../../../types/couponType";
import { useNavigate, useOutletContext } from "react-router";
import "../../../static/css/users/userCreate.css";
import "../../../static/css/coupons/couponGetAll.css";
import "../../../static/css/coupons/couponAdd.css";
import { errorHandler } from "../../../utils/errorHandler";
import { getStatusInfo } from "../../../utils/couponStatus";
import { couponService } from "../../../services";

const WELCOME_CONFLICT_MESSAGE =
  "Ya existe un cupón de bienvenida activo. Solo puede haber uno a la vez.";

const WELCOME_EXISTS_TOOLTIP =
  "Ya existe un cupón de bienvenida activo. Desactívelo o espere a que expire.";

type WelcomeInfo = {
  id: number | null;
  discount?: number;
  expiringDate?: string;
  coupon?: Coupon | null;
};

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null && "_status" in error) {
    const status = Number((error as { _status?: unknown })._status);
    return Number.isFinite(status) ? status : undefined;
  }
  return undefined;
}

/**
 * El backend devuelve { error: "Ya existe un cupón de bienvenida activo
 * (ID: 5, vence: 2026-12-01T00:00:00.000Z)" } con status 409. Se intenta
 * recuperar ID y vencimiento aunque falle el refetch del cupón existente.
 */
function parseConflictDetails(error: unknown): WelcomeInfo {
  let message = "";
  if (typeof error === "object" && error !== null) {
    const body = error as { error?: unknown; message?: unknown };
    if (typeof body.error === "string") message = body.error;
    else if (typeof body.message === "string") message = body.message;
  }

  const idMatch = /ID:\s*(\d+)/i.exec(message);
  const dateMatch = /vence:\s*([^)\s]+)/i.exec(message);

  return {
    id: idMatch ? Number(idMatch[1]) : null,
    expiringDate: dateMatch?.[1],
  };
}

// Las fechas del cupón llegan como ISO ("2026-12-01T00:00:00.000Z") o como
// "YYYY-MM-DD". Se usa la parte de fecha para evitar corrimientos por zona
// horaria (UTC vs local) al mostrarla.
function formatDate(value?: string): string {
  if (!value) return "Sin fecha";

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function WelcomeCouponPanel({
  info,
  variant,
}: {
  info: WelcomeInfo;
  variant: "info" | "conflict";
}) {
  const status = info.coupon ? getStatusInfo(info.coupon, new Date()) : null;
  const isConflict = variant === "conflict";

  return (
    <div
      className={`coupon-welcome-panel${
        isConflict ? " coupon-welcome-panel--conflict" : ""
      }`}
    >
      <div className="coupon-welcome-panel-header">
        <span className="coupon-type-badge coupon-type-badge--welcome">
          <span aria-hidden="true">🎁</span>
          {isConflict
            ? "Cupón de bienvenida existente"
            : "Cupón de bienvenida activo"}
        </span>
        {status && (
          <span
            className="coupon-status-badge"
            style={{ backgroundColor: status.background, color: status.color }}
          >
            {status.label}
          </span>
        )}
      </div>

      <div className="coupon-welcome-details">
        <div className="coupon-welcome-detail">
          <span className="coupon-welcome-detail-label">ID</span>
          <span className="coupon-welcome-detail-value">
            {info.id !== null ? `#${info.id}` : "Desconocido"}
          </span>
        </div>
        <div className="coupon-welcome-detail">
          <span className="coupon-welcome-detail-label">Descuento</span>
          <span className="coupon-welcome-detail-value">
            {info.discount !== undefined ? `${info.discount}%` : "No disponible"}
          </span>
        </div>
        <div className="coupon-welcome-detail">
          <span className="coupon-welcome-detail-label">Vencimiento</span>
          <span className="coupon-welcome-detail-value">
            {info.expiringDate ? formatDate(info.expiringDate) : "No disponible"}
          </span>
        </div>
      </div>

      {isConflict ? (
        <p className="coupon-welcome-panel-note">
          Solo puede haber un cupón de bienvenida activo a la vez. Desactívelo
          o espere a que expire para crear otro.
        </p>
      ) : (
        <p className="coupon-welcome-panel-note">
          Desactívelo o espere a que expire para poder crear otro cupón de
          bienvenida.
        </p>
      )}
    </div>
  );
}

export default function CouponAdd() {
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingWelcome, setLoadingWelcome] = useState(true);
  const [welcomeLoadError, setWelcomeLoadError] = useState<string | null>(null);
  const [activeWelcome, setActiveWelcome] = useState<Coupon | null>(null);
  const [conflict, setConflict] = useState<WelcomeInfo | null>(null);

  const [formData, setFormData] = useState({
    discount: "",
    status: "activo",
    expiringDate: "",
    isWelcome: false,
  });

  // Al montar se consulta el cupón de bienvenida vigente. Un 404 significa
  // "no hay cupón activo" y se traduce a null; otros errores se muestran
  // como advertencia sin bloquear el formulario (el backend revalida).
  const loadActiveWelcome = useCallback(async () => {
    try {
      setLoadingWelcome(true);
      setWelcomeLoadError(null);
      const active = await couponService.getActiveWelcomeCouponStrict();
      setActiveWelcome(active);
      if (active) {
        setFormData((prev) => ({ ...prev, isWelcome: false }));
      }
    } catch (err) {
      setActiveWelcome(null);
      setWelcomeLoadError(errorHandler(err));
    } finally {
      setLoadingWelcome(false);
    }
  }, []);

  useEffect(() => {
    loadActiveWelcome();
  }, [loadActiveWelcome]);

  const welcomeBlocked = activeWelcome !== null;

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "isWelcome" && e.target instanceof HTMLInputElement) {
      const checked = e.target.checked;
      // Defensa ante estado desactualizado: si ya hay un cupón vigente no se
      // permite marcarlo como bienvenida.
      if (checked && welcomeBlocked) {
        setError(WELCOME_CONFLICT_MESSAGE);
        showNotification(WELCOME_CONFLICT_MESSAGE, "error");
        return;
      }
      setFormData((prev) => ({
        ...prev,
        isWelcome: checked,
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const getCalculatedDiscountDisplay = () => {
    const val = parseFloat(formData.discount);
    if (isNaN(val)) return "0%";
    return `${val}%`;
  };

  const buildPayload = (): Partial<Coupon> => {
    const parsedDiscount = parseFloat(formData.discount);
    if (isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
      throw new Error("El descuento debe ser un número entre 0 y 100");
    }

    if (!formData.expiringDate) {
      throw new Error("La fecha de vencimiento es obligatoria");
    }

    return {
      discount: parsedDiscount,
      status: formData.status.trim() || "activo",
      expiringDate: formData.expiringDate,
      isWelcome: formData.isWelcome,
    };
  };

  const showConflict = (info: WelcomeInfo) => {
    setConflict(info);
    setError(WELCOME_CONFLICT_MESSAGE);
    // El cupón de bienvenida no puede crearse en este estado: se desmarca
    // para que el usuario pueda continuar con un cupón normal si lo desea.
    setFormData((prev) => ({ ...prev, isWelcome: false }));
    showNotification(WELCOME_CONFLICT_MESSAGE, "error");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError(null);
      setConflict(null);

      const payload = buildPayload();

      // Validación previa de unicidad: antes de crear un cupón de bienvenida
      // se confirma contra el backend que no exista otro activo.
      if (payload.isWelcome) {
        const existing = await couponService.getActiveWelcomeCouponStrict();

        if (existing) {
          setActiveWelcome(existing);
          showConflict({
            id: existing.id,
            discount: existing.discount,
            expiringDate: existing.expiringDate,
            coupon: existing,
          });
          return;
        }

        setActiveWelcome(null);
      }

      await couponService.add(payload);
      showNotification("Cupón creado con éxito!", "success");
      navigate("/admin/coupons/getAll");
    } catch (err) {
      // 409 Conflict: otro cupón de bienvenida se creó (o seguía activo).
      // Se intenta recuperar la información real para mostrarla al usuario.
      if (getHttpStatus(err) === 409) {
        let existing: Coupon | null = null;
        try {
          existing = await couponService.getActiveWelcomeCoupon();
        } catch {
          existing = null;
        }

        if (existing) setActiveWelcome(existing);

        const fallback = parseConflictDetails(err);
        showConflict(
          existing
            ? {
                id: existing.id,
                discount: existing.discount,
                expiringDate: existing.expiringDate,
                coupon: existing,
              }
            : fallback,
        );
        return;
      }

      const msg = errorHandler(err);
      setError(msg);
      showNotification(msg, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate("/admin/coupons/getAll");
  };

  const handleDismissConflictAndUnmark = () => {
    setConflict(null);
    setError(null);
    setFormData((prev) => ({ ...prev, isWelcome: false }));
  };

  const canSubmit =
    !saving && Boolean(formData.discount) && Boolean(formData.expiringDate);

  return (
    <div className="user-create-container">
      <div className="user-create-header">
        <h2>Crear Nuevo Cupón</h2>
        <p className="user-create-subtitle">
          Complete el formulario para dar de alta un cupón de descuento
        </p>
      </div>

      {error && (
        <div className="error-message">
          <p> {error}</p>
        </div>
      )}

      {conflict && (
        <div className="coupon-welcome-conflict">
          <WelcomeCouponPanel info={conflict} variant="conflict" />
          <div className="coupon-welcome-actions">
            {conflict.id !== null && (
              <button
                type="button"
                className="coupon-welcome-view-button"
                onClick={() =>
                  navigate(`/admin/coupons/detail/${conflict.id}`)
                }
              >
                Ver cupón existente
              </button>
            )}
            <button
              type="button"
              className="save-button"
              onClick={handleDismissConflictAndUnmark}
            >
              Crear cupón normal
            </button>
            <button
              type="button"
              className="cancel-button"
              onClick={handleCancel}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="user-create-form">
        <div className="form-section">
          <div className="form-group">
            <label htmlFor="discount">Descuento *</label>
            <input
              type="number"
              id="discount"
              name="discount"
              value={formData.discount}
              onChange={handleInputChange}
              step="0.01"
              min="0"
              max="100"
              placeholder="Ej: 20"
              required
              className="form-input"
            />
            <small className="form-help">
              {formData.discount ? (
                <span className="input-valid">
                  ✓ Descuento resultante: {getCalculatedDiscountDisplay()}
                </span>
              ) : (
                <span className="input-help">Ingresa el porcentaje (ej: 20 = 20%)</span>
              )}
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="status">Estado *</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleInputChange}
              required
              className="form-input"
            >
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
              <option value="expirado">Expirado</option>
            </select>
            <small className="form-help">
              <span className="input-help">
                Estado de disponibilidad del cupón
              </span>
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="expiringDate">Fecha de Vencimiento *</label>
            <input
              type="date"
              id="expiringDate"
              name="expiringDate"
              value={formData.expiringDate}
              onChange={handleInputChange}
              required
              className="form-input"
            />
            <small className="form-help">
              <span className="input-help">
                Fecha límite para utilizar el cupón
              </span>
            </small>
          </div>

          <div className="form-group">
            <label
              htmlFor="isWelcome"
              title={welcomeBlocked ? WELCOME_EXISTS_TOOLTIP : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.6rem",
                cursor:
                  welcomeBlocked || loadingWelcome ? "not-allowed" : "pointer",
                fontWeight: 600,
              }}
            >
              <input
                type="checkbox"
                id="isWelcome"
                name="isWelcome"
                checked={formData.isWelcome}
                onChange={handleInputChange}
                disabled={loadingWelcome || welcomeBlocked || saving}
                aria-describedby="isWelcome-help"
                title={welcomeBlocked ? WELCOME_EXISTS_TOOLTIP : undefined}
                style={{
                  width: "1.1rem",
                  height: "1.1rem",
                  accentColor: "var(--primary-color)",
                  cursor:
                    welcomeBlocked || loadingWelcome
                      ? "not-allowed"
                      : "pointer",
                }}
              />
              <span>🎁 Cupón de bienvenida</span>
            </label>

            <small id="isWelcome-help" className="form-help">
              <span className="coupon-welcome-help-line">
                Solo puede haber un cupón de bienvenida activo a la vez
              </span>
              <span className="coupon-welcome-help-line">
                El cupón se asignará automáticamente a nuevos registros
              </span>
              {loadingWelcome && (
                <span className="coupon-welcome-help-line">
                  Verificando cupón de bienvenida...
                </span>
              )}
              {!loadingWelcome && welcomeBlocked && (
                <span className="coupon-welcome-help-line coupon-welcome-disabled-hint">
                  {WELCOME_EXISTS_TOOLTIP}
                </span>
              )}
              {welcomeLoadError && (
                <span className="coupon-welcome-help-line coupon-welcome-load-error">
                  No se pudo verificar el cupón vigente: {welcomeLoadError}. Se
                  validará nuevamente al crear.
                </span>
              )}
            </small>

            {activeWelcome && !conflict && (
              <div className="coupon-welcome-active">
                <WelcomeCouponPanel
                  info={{
                    id: activeWelcome.id,
                    discount: activeWelcome.discount,
                    expiringDate: activeWelcome.expiringDate,
                    coupon: activeWelcome,
                  }}
                  variant="info"
                />
              </div>
            )}
          </div>
        </div>

        {formData.discount && formData.expiringDate && (
          <div className="form-preview">
            <h3>Vista previa del cupón:</h3>
            <div className="preview-card">
              <p>
                <strong>Descuento:</strong> {getCalculatedDiscountDisplay()}
              </p>
              <p>
                <strong>Estado:</strong> {formData.status}
              </p>
              <p>
                <strong>Vencimiento:</strong> {formData.expiringDate}
              </p>
              <p>
                <strong>Tipo:</strong>{" "}
                {formData.isWelcome ? "Cupón de bienvenida" : "Cupón normal"}
              </p>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button
            type="button"
            onClick={handleCancel}
            className="cancel-button"
            disabled={saving}
          >
            Cancelar
          </button>
          <button type="submit" className="save-button" disabled={!canSubmit}>
            {saving ? "Creando..." : "Crear Cupón"}
          </button>
        </div>
      </form>
    </div>
  );
}

export const CouponCreate = CouponAdd;
