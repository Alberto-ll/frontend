import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaEdit, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { localityService } from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import { formatDateTimeInTZ } from "../../../utils/format";
import type { Locality } from "../../../types/localityType";
import "../../../static/css/adminUi.css";

const LocalityDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const [locality, setLocality] = useState<Locality | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fetchLocality = async () => {
      try {
        setLoading(true);
        setError(null);

        const localityData = await localityService.getOne(id!);

        setLocality(localityData as Locality);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al cargar localidad",
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchLocality();
    } else {
      setError("No se proporcionó ID de localidad");
      setLoading(false);
    }
  }, [id]);

  const handleDeleteClick = () => {
    setConfirmDelete({ isOpen: true });
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const handleConfirmDelete = async () => {
    if (!locality || isDeleting) return;

    try {
      setIsDeleting(true);
      await localityService.remove(locality.id);
      setConfirmDelete({ isOpen: false });
      showNotification("Localidad eliminada con éxito", "success");
      navigate("/admin/localities/getAll");
    } catch (err) {
      setConfirmDelete({ isOpen: false });
      showNotification(
        "Error al eliminar localidad: " + errorHandler(err),
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="admin-page">
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        type="danger"
        title="Confirmar Eliminación de Localidad"
        message={
          locality?.name
            ? `¿Estás seguro de que quieres eliminar la localidad "${locality.name}"? Esta acción no se puede deshacer.`
            : "¿Estás seguro de que quieres eliminar esta localidad? Esta acción no se puede deshacer."
        }
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Localidad"
        cancelText="Cancelar"
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <AdminPageHeader
        title="Detalle de la Localidad"
        subtitle={locality?.name}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Localidades', to: '/admin/localities/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          locality ? (
            <>
              <Link to={`/admin/localities/update/${locality.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={4} label="Cargando localidad" />
      ) : error || !locality ? (
        <ErrorBanner
          title="No se pudo cargar la localidad"
          message={error || "Localidad no encontrada"}
        />
      ) : (
        <div className="admin-detail-card">
          <div className="admin-detail-grid">
            <div className="admin-detail-row">
              <span className="admin-detail-label">ID</span>
              <span className="admin-detail-value">{locality.id || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Nombre</span>
              <span className="admin-detail-value">{locality.name || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Código Postal</span>
              <span className="admin-detail-value">{locality.postal_code || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Provincia</span>
              <span className="admin-detail-value">{locality.province || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Fecha de Creación</span>
              <span className="admin-detail-value">
                {locality.createdAt ? formatDateTimeInTZ(locality.createdAt) : "N/A"}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Última Actualización</span>
              <span className="admin-detail-value">
                {locality.updatedAt
                  ? formatDateTimeInTZ(locality.updatedAt)
                  : "Sin actualizaciones"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocalityDetail;
