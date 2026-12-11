import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaCheck, FaEdit, FaStar, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import {
  businessService,
  localityService,
  userService,
} from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import { formatDateTimeInTZ } from "../../../utils/format";
import StarRating from "../../../components/StarRating";
import type { Locality } from "../../../types/localityType";
import type { User } from "../../../types/userType";
import type { Business } from "../../../types/businessType";
import "../../../static/css/adminUi.css";

const BusinessDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const [business, setBusiness] = useState<Business | null>(null);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isActivating, setIsActivating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean }>({ isOpen: false });
  const [activateConfirm, setActivateConfirm] = useState<{ isOpen: boolean }>({ isOpen: false });

  const fetchLocalities = async () => {
    try {
      const localitiesData = await localityService.getAll();
      const localitiesArray = Array.isArray(localitiesData)
        ? (localitiesData as unknown as Locality[])
        : [];
      setLocalities(localitiesArray);
    } catch (err) {
      console.error("Error cargando localidades:", err);
    }
  };

  const fetchOwners = async () => {
    try {
      const ownersData = await userService.findAll();
      const ownersArray = Array.isArray(ownersData)
        ? (ownersData as unknown as User[])
        : [];
      setOwners(ownersArray);
    } catch (err) {
      console.error("Error cargando usuarios:", err);
    }
  };

  const getLocalityName = (locality: Business["locality"]): string => {
    if (typeof locality === "object" && locality !== null) {
      return locality.name || `ID: ${locality.id}`;
    } else if (typeof locality === "number") {
      const foundLocality = localities.find((l) => l.id === locality);
      return foundLocality?.name || `ID: ${locality}`;
    }
    return "N/A";
  };

  const getOwnerName = (owner?: Business["owner"]): string => {
    if (typeof owner === "object" && owner !== null) {
      return (
        owner.name ||
        ("email" in owner ? owner.email : undefined) ||
        `ID: ${owner.id}`
      );
    } else if (typeof owner === "number") {
      const foundOwner = owners.find((o) => o.id === owner);
      return foundOwner?.name || foundOwner?.email || `ID: ${owner}`;
    }
    return "N/A";
  };

  useEffect(() => {
    const fetchBusiness = async () => {
      try {
        setLoading(true);
        setError(null);

        const fetchBusinessData = async () => {
          const responseData = await businessService.findOne(id!);
          const businessData = responseData as unknown as Business;
          setBusiness(businessData);
        };

        await Promise.all([
          fetchBusinessData(),
          fetchLocalities(),
          fetchOwners(),
        ]);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al cargar negocio",
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchBusiness();
    } else {
      setError("No se proporcionó ID de negocio");
      setLoading(false);
    }
  }, [id]);

  const handleDeleteClick = () => {
    setConfirmDelete({ isOpen: true });
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const handleDeleteConfirm = async () => {
    if (!business || isDeleting) return;

    try {
      setIsDeleting(true);
      await businessService.remove(business.id);
      showNotification("Negocio eliminado con éxito", "success");
      navigate("/admin/business/getAll");
    } catch (err) {
      setIsDeleting(false);
      const errorMsg = err instanceof Error ? err.message : "";
      if (
        errorMsg.includes("foreign key") ||
        errorMsg.includes("constraint") ||
        errorMsg.includes("FK")
      ) {
        showNotification(
          "No se puede eliminar el negocio porque tiene canchas asociadas. Elimine las canchas primero.",
          "error",
        );
      } else {
        showNotification(
          "Error al eliminar negocio: " + errorHandler(err),
          "error",
        );
      }
    }
  };

  const formatDepositPercentage = (percentage: number) => {
    return `${(percentage * 100).toFixed(1)}%`;
  };

  const handleActivate = async () => {
    if (!business) return;
    setActivateConfirm({ isOpen: true });
  };

  const handleActivateConfirm = async () => {
    if (!business || isActivating) return;

    try {
      setIsActivating(true);
      const updated = (await businessService.activate(
        business.id,
      )) as unknown as Business;
      setBusiness((prev) =>
        prev ? { ...prev, ...updated, active: true } : { ...updated, active: true },
      );
      setActivateConfirm({ isOpen: false });
      showNotification(
        "Negocio habilitado. El usuario deberá iniciar sesión nuevamente para acceder a funciones de dueño.",
        "success",
      );
    } catch (err) {
      setActivateConfirm({ isOpen: false });
      showNotification(
        "Error al habilitar negocio: " + errorHandler(err),
        "error",
      );
    } finally {
      setIsActivating(false);
    }
  };

  return (
    <div className="admin-page">
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        title="Confirmar Eliminación de Negocio"
        message="¿Estás seguro de que quieres eliminar este negocio? Esta acción no se puede deshacer. Las canchas asociadas deben eliminarse primero."
        type="danger"
        confirmText="Eliminar Negocio"
        cancelText="Cancelar"
        onConfirm={handleDeleteConfirm}
        onCancel={handleCancelDelete}
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <ConfirmDialog
        isOpen={activateConfirm.isOpen}
        title="Habilitar negocio"
        message="¿Estás seguro que quieres habilitar este negocio?"
        type="warning"
        onConfirm={handleActivateConfirm}
        onCancel={() => setActivateConfirm({ isOpen: false })}
        isLoading={isActivating}
      />

      <AdminPageHeader
        title="Detalle del Negocio"
        subtitle={business?.businessName}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Negocios', to: '/admin/business/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          business ? (
            <>
              {!business.active && (
                <button
                  type="button"
                  onClick={handleActivate}
                  className="admin-btn admin-btn--primary"
                  disabled={isActivating}
                >
                  <FaCheck /> {isActivating ? "Habilitando..." : "Habilitar"}
                </button>
              )}
              <Link to={`/admin/business/update/${business.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={6} label="Cargando negocio" />
      ) : error || !business ? (
        <ErrorBanner
          title="No se pudo cargar el negocio"
          message={error || "Negocio no encontrado"}
        />
      ) : (
        <div className="admin-detail-card">
          <div className="admin-detail-header">
            <h2 className="admin-detail-header__title">{business.businessName}</h2>
            <span
              className={`admin-badge ${
                business.active ? "admin-badge--success" : "admin-badge--danger"
              }`}
            >
              {business.active ? "Activo" : "Inactivo"}
            </span>
          </div>

          <div className="admin-detail-grid">
            <div className="admin-detail-row">
              <span className="admin-detail-label">ID</span>
              <span className="admin-detail-value">#{business.id}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Nombre del Negocio</span>
              <span className="admin-detail-value">{business.businessName}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Dirección</span>
              <span className="admin-detail-value">{business.address}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Localidad</span>
              <span className="admin-badge admin-badge--info">
                {getLocalityName(business.locality)}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Dueño</span>
              <span className="admin-badge admin-badge--info">{getOwnerName(business.owner)}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Rating Promedio</span>
              <span className="admin-row-actions">
                <StarRating rating={business.averageRating} size="medium" />
                <span className="admin-detail-value">
                  {business.averageRating?.toFixed(1) || "0.0"}
                </span>
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Depósito de Reserva</span>
              <span className="admin-detail-value">
                {formatDepositPercentage(business.reservationDepositPercentage)}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Estado</span>
              <span className="admin-detail-value">
                {business.active ? "Activo" : "Inactivo"}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Fecha de Activación</span>
              <span className="admin-detail-value">
                {business.activatedAt ? formatDateTimeInTZ(business.activatedAt) : ""}
              </span>
            </div>

            <div className="admin-detail-row admin-detail-row--full">
              <span className="admin-detail-label">Horarios de Atención</span>
              <div className="admin-schedule">
                {(() => {
                  const DAYS = [
                    { day: 1, name: "Lunes" },
                    { day: 2, name: "Martes" },
                    { day: 3, name: "Miércoles" },
                    { day: 4, name: "Jueves" },
                    { day: 5, name: "Viernes" },
                    { day: 6, name: "Sábado" },
                    { day: 7, name: "Domingo" },
                  ];
                  if (!business.schedule || business.schedule.length === 0) {
                    return (
                      <span className="admin-schedule__closed">
                        Sin horarios configurados
                      </span>
                    );
                  }
                  return DAYS.map(({ day, name }) => {
                    const item = business.schedule.find((s) => s.day === day);
                    const isOpen = item?.open !== null && item?.close !== null;
                    return (
                      <div key={day} className="admin-schedule__row">
                        <span className="admin-schedule__day">{name}</span>
                        {isOpen ? (
                          <span className="admin-schedule__hours">
                            {item?.open} - {item?.close}
                          </span>
                        ) : (
                          <span className="admin-schedule__closed">Cerrado</span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>

          <div className="admin-detail-section">
            <h3 className="admin-detail-section__title">Información Adicional</h3>
            <dl className="admin-info-list">
              <div className="admin-info-row">
                <dt>Días abiertos:</dt>
                <dd>
                  {business.schedule?.filter((s) => s.open !== null).length || 0} de 7 días
                </dd>
              </div>
              <div className="admin-info-row">
                <dt>Política de Depósito:</dt>
                <dd>
                  {formatDepositPercentage(business.reservationDepositPercentage)} por reserva
                </dd>
              </div>
              <div className="admin-info-row">
                <dt>Satisfacción de Clientes:</dt>
                <dd>
                  <FaStar aria-hidden="true" /> {business.averageRating?.toFixed(1) || "0.0"} / 5.0
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
};

export default BusinessDetail;
