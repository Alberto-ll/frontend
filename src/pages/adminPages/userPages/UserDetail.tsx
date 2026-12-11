import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaEdit, FaPlus, FaTicketAlt, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import AdminEmptyState from "../../../components/admin/AdminEmptyState";
import AdminTable from "../../../components/admin/AdminTable";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { couponService, userCouponService, userService } from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import { formatDateOnly, formatDateTimeInTZ, getTodayDateOnly } from "../../../utils/format";
import { extractDateOnly } from "../../../utils/date";
import type { AdminTableColumn } from "../../../components/admin/AdminTable";
import type { Coupon, UserCoupon } from "../../../types/couponType";
import type { User } from "../../../types/userType";
import "../../../static/css/adminUi.css";

type AssignModalState = {
  isOpen: boolean;
  isAssigning: boolean;
  selectedCouponId: string;
  error: string | null;
};

type RevokeModalState = {
  isOpen: boolean;
  isLoading: boolean;
  userCouponId: number | null;
  label: string;
};

const CLOSED_ASSIGN_MODAL: AssignModalState = {
  isOpen: false,
  isAssigning: false,
  selectedCouponId: "",
  error: null,
};

const CLOSED_REVOKE_MODAL: RevokeModalState = {
  isOpen: false,
  isLoading: false,
  userCouponId: null,
  label: "",
};

const USER_COUPON_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  active: { label: "Activo", className: "admin-badge--success" },
  used: { label: "Usado", className: "admin-badge--warning" },
  expired: { label: "Expirado", className: "admin-badge--danger" },
};

/**
 * Un cupón es asignable si está activo y vigente con el mismo criterio que el
 * backend (`validar()`): es válido durante todo el día de vencimiento inclusive,
 * por lo que un cupón que vence hoy sigue siendo asignable.
 *
 * `expiringDate` llega como ISO date-only (`YYYY-MM-DDT00:00:00.000Z`), así que
 * se compara su día calendario (`YYYY-MM-DD`) contra el día actual. No se usa el
 * Date parseado porque en America/Argentina/Buenos_Aires la medianoche UTC cae
 * el día anterior a las 21:00.
 */
function isAssignableCoupon(
  coupon: Coupon,
  today: string = getTodayDateOnly()
): boolean {
  const status = (coupon.status ?? "").trim().toLowerCase();
  const isActive = status === "activo" || status === "active";
  if (!coupon.expiringDate) return false;
  const expiryDay = extractDateOnly(coupon.expiringDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDay)) return false;
  return isActive && expiryDay >= today;
}

function UserCouponStatusBadge({ status }: { status: string }) {
  const meta = USER_COUPON_STATUS_META[status] ?? {
    label: status || "Desconocido",
    className: "admin-badge--neutral",
  };

  return <span className={`admin-badge ${meta.className}`}>{meta.label}</span>;
}

const UserDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  // Cupones asignados al usuario
  const [userCoupons, setUserCoupons] = useState<UserCoupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [couponsError, setCouponsError] = useState<string | null>(null);

  // Cupones candidatos para asignar (se cargan al abrir el modal)
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingAvailable, setLoadingAvailable] = useState(false);
  const [availableError, setAvailableError] = useState<string | null>(null);

  const [assignModal, setAssignModal] =
    useState<AssignModalState>(CLOSED_ASSIGN_MODAL);
  const [revokeModal, setRevokeModal] =
    useState<RevokeModalState>(CLOSED_REVOKE_MODAL);

  useEffect(() => {
    const fetchUser = async () => {
      try {
        setLoading(true);
        setError(null);

        const userData = (await userService.findOne(id!)) as User;

        setUser(userData);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al cargar usuario",
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchUser();
    } else {
      setError("No se proporcionó ID de usuario");
      setLoading(false);
    }
  }, [id]);

  const loadUserCoupons = useCallback(async (userId: number) => {
    try {
      setLoadingCoupons(true);
      setCouponsError(null);

      const data = await userCouponService.findByUser(userId);
      setUserCoupons(Array.isArray(data) ? data : []);
    } catch (err) {
      setCouponsError(errorHandler(err));
      setUserCoupons([]);
    } finally {
      setLoadingCoupons(false);
    }
  }, []);

  useEffect(() => {
    if (!id) {
      setLoadingCoupons(false);
      return;
    }

    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setCouponsError("ID de usuario inválido");
      setLoadingCoupons(false);
      return;
    }

    loadUserCoupons(numericId);
  }, [id, loadUserCoupons]);

  const handleDeleteClick = () => {
    setConfirmDelete({ isOpen: true });
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const handleConfirmDelete = async () => {
    if (!user || isDeleting) return;

    try {
      setIsDeleting(true);
      await userService.remove(user.id);
      setConfirmDelete({ isOpen: false });
      showNotification("Usuario eliminado con éxito", "success");
      navigate("/admin/users/getAll");
    } catch (err) {
      setConfirmDelete({ isOpen: false });
      showNotification(
        "Error al eliminar usuario: " + errorHandler(err),
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Función para obtener el nombre de la categoría
  const getCategoryDisplay = () => {
    if (!user) return "Sin categoría";
    if (user.categoryName) {
      return user.categoryName;
    }
    if (user.category?.usertype) {
      return user.category.usertype;
    }
    if (user.category?.name) {
      return user.category.name;
    }
    if (user.category?.id) {
      return `ID: ${user.category.id}`;
    }
    return "Sin categoría";
  };

  const assignedCouponIds = new Set(
    userCoupons
      .map((uc) => uc.coupon?.id)
      .filter((couponId): couponId is number => typeof couponId === "number"),
  );

  const availableCoupons = coupons
    .filter(
      (coupon) =>
        isAssignableCoupon(coupon) && !assignedCouponIds.has(coupon.id),
    )
    .sort(
      (a, b) =>
        new Date(a.expiringDate).getTime() - new Date(b.expiringDate).getTime(),
    );

  const openAssignModal = async () => {
    setAssignModal({
      isOpen: true,
      isAssigning: false,
      selectedCouponId: "",
      error: null,
    });
    setLoadingAvailable(true);
    setAvailableError(null);

    try {
      const data = await couponService.getAll();
      const list = Array.isArray(data) ? data : [];
      setCoupons(list);

      const assignedIds = new Set(
        userCoupons
          .map((uc) => uc.coupon?.id)
          .filter((couponId): couponId is number => typeof couponId === "number"),
      );
      const firstAvailable = list
        .filter(
          (coupon) =>
            isAssignableCoupon(coupon) && !assignedIds.has(coupon.id),
        )
        .sort(
          (a, b) =>
            new Date(a.expiringDate).getTime() -
            new Date(b.expiringDate).getTime(),
        )[0];

      if (firstAvailable) {
        setAssignModal((prev) => ({
          ...prev,
          selectedCouponId: String(firstAvailable.id),
        }));
      }
    } catch (err) {
      setCoupons([]);
      setAvailableError(errorHandler(err));
    } finally {
      setLoadingAvailable(false);
    }
  };

  const closeAssignModal = useCallback(() => {
    setAssignModal((prev) => {
      if (prev.isAssigning) return prev;
      return CLOSED_ASSIGN_MODAL;
    });
  }, []);

  useEffect(() => {
    if (!assignModal.isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeAssignModal();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [assignModal.isOpen, closeAssignModal]);

  const handleAssignCoupon = async () => {
    if (!user) return;

    const couponId = Number(assignModal.selectedCouponId);
    if (!Number.isInteger(couponId) || couponId <= 0) {
      setAssignModal((prev) => ({
        ...prev,
        error: "Seleccioná un cupón válido para asignar",
      }));
      return;
    }

    try {
      setAssignModal((prev) => ({ ...prev, isAssigning: true, error: null }));
      await userCouponService.assignCoupon(user.id, couponId);
      setAssignModal(CLOSED_ASSIGN_MODAL);
      showNotification(`Cupón #${couponId} asignado con éxito`, "success");
      await loadUserCoupons(user.id);
    } catch (err) {
      setAssignModal((prev) => ({
        ...prev,
        isAssigning: false,
        error: errorHandler(err),
      }));
    }
  };

  const openRevokeModal = (userCoupon: UserCoupon) => {
    setRevokeModal({
      isOpen: true,
      isLoading: false,
      userCouponId: userCoupon.id,
      label: `Cupón #${userCoupon.coupon?.id ?? userCoupon.coupon}`,
    });
  };

  const closeRevokeModal = () => {
    if (revokeModal.isLoading) return;
    setRevokeModal(CLOSED_REVOKE_MODAL);
  };

  const handleConfirmRevoke = async () => {
    if (!user || revokeModal.userCouponId === null || revokeModal.isLoading) return;

    try {
      setRevokeModal((prev) => ({ ...prev, isLoading: true }));
      await userCouponService.revokeCoupon(revokeModal.userCouponId);
      const couponId = revokeModal.userCouponId;
      setRevokeModal(CLOSED_REVOKE_MODAL);
      showNotification(
        `Asignación del cupón #${couponId} revocada con éxito`,
        "success",
      );
      await loadUserCoupons(user.id);
    } catch (err) {
      setRevokeModal((prev) => ({ ...prev, isLoading: false }));
      showNotification(
        "Error al revocar cupón: " + errorHandler(err),
        "error",
      );
    }
  };

  const couponColumns: AdminTableColumn<UserCoupon>[] = [
    {
      key: "coupon",
      header: "Cupón",
      render: (userCoupon) => (
        <div className="admin-expiry">
          <span className="admin-expiry__date">
            Cupón #{userCoupon.coupon?.id ?? "—"}
          </span>
          {userCoupon.coupon && (
            <span className="admin-expiry__hint">
              Descuento del cupón: {userCoupon.coupon.discount}% · vence{" "}
              {formatDateOnly(userCoupon.coupon.expiringDate, {
                day: "numeric",
                month: "short",
                year: "numeric",
              }) || "Sin fecha"}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "discountAtAssignment",
      header: "Descuento Asignado",
      align: "center",
      render: (userCoupon) => (
        <strong>
          {Number(userCoupon.discountAtAssignment).toLocaleString("es-ES")}%
        </strong>
      ),
    },
    {
      key: "status",
      header: "Estado",
      render: (userCoupon) => (
        <UserCouponStatusBadge status={userCoupon.status} />
      ),
    },
    {
      key: "assignedAt",
      header: "Fecha Asignación",
      render: (userCoupon) => formatDateTimeInTZ(userCoupon.assignedAt) || "Sin fecha",
    },
    {
      key: "actions",
      header: "Acciones",
      align: "right",
      render: (userCoupon) => (
        <div className="admin-row-actions">
          <button
            type="button"
            onClick={() => openRevokeModal(userCoupon)}
            className="admin-icon-btn admin-icon-btn--danger"
            title={`Revocar cupón #${userCoupon.coupon?.id ?? userCoupon.id}`}
            aria-label={`Revocar cupón #${userCoupon.coupon?.id ?? userCoupon.id}`}
          >
            <FaTrash />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        type="danger"
        title="Confirmar Eliminación de Usuario"
        message={
          user
            ? `¿Estás seguro de que quieres eliminar al usuario "${`${user.name} ${user.surname || ""}`.trim()}"? Esta acción no se puede deshacer.`
            : "¿Estás seguro de que quieres eliminar este usuario? Esta acción no se puede deshacer."
        }
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Usuario"
        cancelText="Cancelar"
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <ConfirmDialog
        isOpen={revokeModal.isOpen}
        type="danger"
        title="Revocar Cupón Asignado"
        message={
          revokeModal.label
            ? `¿Estás seguro de que quieres revocar la asignación del ${revokeModal.label}? El usuario dejará de tener el cupón.`
            : "¿Estás seguro de que quieres revocar esta asignación? El usuario dejará de tener el cupón."
        }
        onConfirm={handleConfirmRevoke}
        onCancel={closeRevokeModal}
        confirmText="Revocar Cupón"
        cancelText="Cancelar"
        isLoading={revokeModal.isLoading}
        loadingText="Revocando..."
      />

      <AdminPageHeader
        title="Detalle del Usuario"
        subtitle={user ? `${user.name} ${user.surname || ""}`.trim() : undefined}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Usuarios', to: '/admin/users/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          user ? (
            <>
              <Link to={`/admin/users/update/${user.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={5} label="Cargando usuario" />
      ) : error || !user ? (
        <ErrorBanner
          title="No se pudo cargar el usuario"
          message={error || "Usuario no encontrado"}
        />
      ) : (
        <>
          <div className="admin-detail-card">
            <div className="admin-detail-grid">
              <div className="admin-detail-row">
                <span className="admin-detail-label">ID</span>
                <span className="admin-detail-value">{user.id || "N/A"}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Nombre</span>
                <span className="admin-detail-value">{user.name || "N/A"}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Apellido</span>
                <span className="admin-detail-value">{user.surname || "N/A"}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Email</span>
                <span className="admin-detail-value">{user.email || "N/A"}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Teléfono</span>
                <span className="admin-detail-value">{user.phoneNumber || "No especificado"}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Categoría</span>
                <span className="admin-badge admin-badge--info">{getCategoryDisplay()}</span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Fecha de Registro</span>
                <span className="admin-detail-value">
                  {formatDateTimeInTZ(user.createdAt) || "N/A"}
                </span>
              </div>

              <div className="admin-detail-row">
                <span className="admin-detail-label">Última Actualización</span>
                <span className="admin-detail-value">
                  {formatDateTimeInTZ(user.updatedAt) || "Sin actualizaciones"}
                </span>
              </div>
            </div>
          </div>

          <div className="admin-detail-card">
            <div className="admin-detail-header">
              <h2 className="admin-detail-header__title">Cupones Asignados</h2>
              <button
                type="button"
                onClick={openAssignModal}
                className="admin-btn admin-btn--primary"
              >
                <FaPlus /> Asignar Cupón
              </button>
            </div>

            {loadingCoupons ? (
              <LoadingSkeleton rows={3} label="Cargando cupones asignados" />
            ) : couponsError ? (
              <ErrorBanner
                title="No se pudieron cargar los cupones"
                message={couponsError}
                onRetry={() => loadUserCoupons(user.id)}
              />
            ) : (
              <AdminTable<UserCoupon>
                columns={couponColumns}
                data={userCoupons}
                rowKey={(userCoupon) => userCoupon.id}
                ariaLabel="Cupones asignados al usuario"
                emptyState={
                  <AdminEmptyState
                    icon={<FaTicketAlt />}
                    title="Sin cupones asignados"
                    message="Este usuario todavía no tiene cupones. Usá «Asignar Cupón» para otorgarle uno existente."
                  />
                }
              />
            )}
          </div>
        </>
      )}

      {assignModal.isOpen && (
        <div
          className="admin-modal-overlay"
          onClick={() => {
            if (!assignModal.isAssigning) closeAssignModal();
          }}
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-coupon-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="admin-modal__header">
              <h2 id="assign-coupon-title" className="admin-modal__title">
                Asignar Cupón
              </h2>
              <button
                type="button"
                className="admin-modal__close"
                onClick={closeAssignModal}
                disabled={assignModal.isAssigning}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>

            <div className="admin-modal__body">
              {availableError ? (
                <div className="admin-alert admin-alert--danger" role="alert">
                  <span className="admin-alert__icon" aria-hidden="true">
                    ⚠️
                  </span>
                  <span>{availableError}</span>
                </div>
              ) : loadingAvailable ? (
                <LoadingSkeleton rows={2} label="Cargando cupones disponibles" />
              ) : availableCoupons.length === 0 ? (
                <div className="admin-alert admin-alert--info">
                  <span className="admin-alert__icon" aria-hidden="true">
                    ℹ️
                  </span>
                  <span>
                    No hay cupones activos y vigentes disponibles para asignar a
                    este usuario.
                  </span>
                </div>
              ) : (
                <>
                  <div className="admin-form-group">
                    <label htmlFor="couponId" className="admin-form-label">
                      Cupón *
                    </label>
                    <select
                      id="couponId"
                      className="admin-select"
                      value={assignModal.selectedCouponId}
                      onChange={(event) =>
                        setAssignModal((prev) => ({
                          ...prev,
                          selectedCouponId: event.target.value,
                          error: null,
                        }))
                      }
                      disabled={assignModal.isAssigning}
                    >
                      <option value="">Seleccioná un cupón…</option>
                      {availableCoupons.map((coupon) => (
                        <option key={coupon.id} value={coupon.id}>
                          Cupón #{coupon.id} — {coupon.discount}% — vence{" "}
                          {formatDateOnly(coupon.expiringDate, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          }) || "Sin fecha"}
                        </option>
                      ))}
                    </select>
                  </div>

                  {assignModal.selectedCouponId && (
                    <div className="admin-coupon-summary">
                      {(() => {
                        const selected = availableCoupons.find(
                          (coupon) =>
                            String(coupon.id) === assignModal.selectedCouponId,
                        );
                        if (!selected) return null;

                        return (
                          <>
                            <span>
                              Descuento al asignar:{" "}
                              <strong>{selected.discount}%</strong>
                            </span>
                            <span>
                              Vence:{" "}
                              <strong>
                                {formatDateOnly(selected.expiringDate, {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                }) || "Sin fecha"}
                              </strong>
                            </span>
                            {selected.isWelcome && (
                              <span>
                                Tipo: <strong>Cupón de bienvenida</strong>
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </>
              )}

              {assignModal.error && (
                <div className="admin-alert admin-alert--danger" role="alert">
                  <span className="admin-alert__icon" aria-hidden="true">
                    ⚠️
                  </span>
                  <span>{assignModal.error}</span>
                </div>
              )}
            </div>

            <div className="admin-modal__footer">
              <button
                type="button"
                className="admin-btn admin-btn--soft"
                onClick={closeAssignModal}
                disabled={assignModal.isAssigning}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                onClick={handleAssignCoupon}
                disabled={
                  assignModal.isAssigning ||
                  loadingAvailable ||
                  !assignModal.selectedCouponId
                }
              >
                {assignModal.isAssigning ? "Asignando..." : "Asignar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDetail;
