import type { Pitch } from "../../../types/pitchType";
import { useEffect, useState, useCallback } from "react";
import { useNavigate, useOutletContext, useParams, Link } from "react-router";
import { FaEdit, FaStar, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { errorHandler } from "../../../utils/errorHandler";
import { pitchService } from "../../../services";
import "../../../static/css/adminUi.css";

export default function PitchGetOne() {
  const [data, setData] = useState<Pitch | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchId, setSearchId] = useState<string>("");
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();

  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();

  const getOne = useCallback(
    async (pitchId: string) => {
      try {
        setLoading(true);
        setError(null);
        const json = await pitchService.getOne(pitchId);
        setData(json);
      } catch (err) {
        setError(errorHandler(err));
        showNotification(errorHandler(err), "error");
      } finally {
        setLoading(false);
      }
    },
    [showNotification],
  );

  useEffect(() => {
    if (id) {
      getOne(id);
    }
  }, [id, getOne]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (searchId.trim()) {
      getOne(searchId.trim());
    }
  };

  const handleDeleteClick = () => {
    setConfirmDelete({ isOpen: true });
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const handleConfirmDelete = async () => {
    if (!data || isDeleting) return;

    try {
      setIsDeleting(true);
      await pitchService.remove(data.id);
      setConfirmDelete({ isOpen: false });
      showNotification("Cancha eliminada con éxito", "success");
      navigate("/admin/pitches/getAll");
    } catch (err) {
      setConfirmDelete({ isOpen: false });
      showNotification(
        "Error al eliminar cancha: " + errorHandler(err),
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const businessDisplay = data
    ? typeof data.business === "object" && data.business !== null
      ? "name" in data.business
        ? (data.business as { name: string }).name
        : `ID: ${data.business.id}`
      : data.business
        ? `ID: ${data.business}`
        : "N/A"
    : "N/A";

  // Vista de búsqueda si no viene ID en la URL y no se ha cargado data
  if (!id && !data) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          title="Buscar Cancha por ID"
          subtitle="Ingresá el identificador de la cancha que querés consultar."
          breadcrumbs={[
            { label: 'Dashboard', to: '/admin' },
            { label: 'Canchas', to: '/admin/pitches/getAll' },
            { label: 'Buscar' },
          ]}
        />

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleSubmit} className="admin-form">
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label htmlFor="searchPitchId" className="admin-form-label">ID de la Cancha</label>
              <input
                id="searchPitchId"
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

        {loading && <LoadingSkeleton rows={3} label="Buscando cancha" />}
      </div>
    );
  }

  return (
    <div className="admin-page">
      <ConfirmDialog
        isOpen={confirmDelete.isOpen}
        type="danger"
        title="Confirmar Eliminación de Cancha"
        message={
          data
            ? `¿Estás seguro de que quieres eliminar la cancha #${data.id}? Esta acción no se puede deshacer.`
            : "¿Estás seguro de que quieres eliminar esta cancha? Esta acción no se puede deshacer."
        }
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Cancha"
        cancelText="Cancelar"
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <AdminPageHeader
        title="Detalle de la Cancha"
        subtitle={data ? `Cancha #${data.id}` : undefined}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Canchas', to: '/admin/pitches/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          data ? (
            <>
              <Link to={`/admin/pitches/update/${data.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={5} label="Cargando cancha" />
      ) : error || !data ? (
        <ErrorBanner
          title="No se pudo cargar la cancha"
          message={error || "Cancha no encontrada"}
        />
      ) : (
        <div className="admin-detail-card">
          <div className="admin-detail-grid">
            <div className="admin-detail-row">
              <span className="admin-detail-label">ID</span>
              <span className="admin-detail-value">#{data.id}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Negocio</span>
              <span className="admin-badge admin-badge--info">{businessDisplay}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Rating</span>
              <span className="admin-rating" title={`${data.rating ?? 0} de 5`}>
                {Array.from({ length: Math.floor(data.rating || 0) }, (_, index) => (
                  <FaStar key={index} aria-hidden="true" />
                ))}
                <span className="admin-rating__value">({data.rating ?? 0})</span>
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Precio</span>
              <span className="admin-detail-value">
                ${data.price?.toLocaleString?.() ?? data.price}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Tamaño</span>
              <span className="admin-detail-value">{data.size || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Tipo de Suelo</span>
              <span className="admin-detail-value">{data.groundType || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Techo</span>
              <span className={`admin-badge ${data.roof ? "admin-badge--success" : "admin-badge--neutral"}`}>
                {data.roof ? "Techado" : "Sin techo"}
              </span>
            </div>

            {data.imageUrl && (
              <div className="admin-detail-row admin-detail-row--full">
                <span className="admin-detail-label">Imagen</span>
                <img
                  src={data.imageUrl}
                  alt={`Cancha ${data.id}`}
                  className="admin-detail-image"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
