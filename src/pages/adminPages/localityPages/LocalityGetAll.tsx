import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { FaEdit, FaEye, FaMapMarkerAlt, FaTrash } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import { localityService } from '../../../services';
import { errorHandler } from '../../../utils/errorHandler';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { Locality } from '../../../types/localityType';

const LocalityGetAll = () => {
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id?: number; name?: string }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  const getAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const localityData = await localityService.getAll();
      setLocalities(localityData as Locality[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar localidades');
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

  const handleDeleteClick = (localityId: number, localityName: string) => {
    setConfirmDelete({ isOpen: true, id: localityId, name: localityName });
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.id || isDeleting) return;

    setIsDeleting(true);

    try {
      await localityService.remove(confirmDelete.id);

      setLocalities(prev => prev.filter(locality => locality.id !== confirmDelete.id));
      setConfirmDelete({ isOpen: false });
      showNotification('Localidad eliminada con éxito', 'success');
    } catch (err) {
      setConfirmDelete({ isOpen: false });
      showNotification('Error al eliminar localidad: ' + errorHandler(err), 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const provinceCount = useMemo(
    () => new Set(localities.map((locality) => locality.province).filter(Boolean)).size,
    [localities]
  );

  const columns: AdminTableColumn<Locality>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '70px',
      align: 'center',
    },
    {
      key: 'name',
      header: 'Nombre',
      render: (locality) => locality.name,
    },
    {
      key: 'postal_code',
      header: 'Código Postal',
      render: (locality) => locality.postal_code || '—',
    },
    {
      key: 'province',
      header: 'Provincia',
      render: (locality) =>
        locality.province ? (
          <span className="admin-badge admin-badge--info">{locality.province}</span>
        ) : (
          '—'
        ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (locality) => (
        <div className="admin-row-actions">
          <Link
            to={`/admin/localities/getOne/${locality.id}`}
            className="admin-icon-btn admin-icon-btn--view"
            title="Ver detalles"
            aria-label={`Ver detalles de ${locality.name}`}
          >
            <FaEye />
          </Link>
          <Link
            to={`/admin/localities/update/${locality.id}`}
            className="admin-icon-btn admin-icon-btn--edit"
            title="Editar localidad"
            aria-label={`Editar localidad ${locality.name}`}
          >
            <FaEdit />
          </Link>
          <button
            type="button"
            onClick={() => locality.id && handleDeleteClick(locality.id, locality.name)}
            className="admin-icon-btn admin-icon-btn--danger"
            title="Eliminar localidad"
            aria-label={`Eliminar localidad ${locality.name}`}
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
        title="Confirmar Eliminación de Localidad"
        message={
          confirmDelete.name
            ? `¿Estás seguro de que quieres eliminar la localidad "${confirmDelete.name}"? Esta acción no se puede deshacer.`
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
        title="Gestión de Localidades"
        subtitle="Ciudades, códigos postales y provincias disponibles para los negocios."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Localidades' },
        ]}
        createButton={{ label: 'Nueva Localidad', to: '/admin/localities/create' }}
      />

      {!loading && !error && localities.length > 0 && (
        <div className="admin-metrics-grid">
          <StatCard icon={<FaMapMarkerAlt />} value={localities.length} label="Localidades" tone="purple" />
          <StatCard icon={<FaMapMarkerAlt />} value={provinceCount} label="Provincias" tone="blue" />
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={5} label="Cargando localidades" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={handleRetry} />
      ) : (
        <AdminTable<Locality>
          columns={columns}
          data={localities}
          stickyColumn="name"
          rowKey={(locality) => locality.id}
          ariaLabel="Listado de localidades"
          emptyState={
            <AdminEmptyState
              title="No hay localidades disponibles"
              message="Todavía no se cargó ninguna localidad en el sistema."
              action={
                <Link to="/admin/localities/create" className="admin-btn admin-btn--primary">
                  Nueva Localidad
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
};

export const LocalitiesGetAll = LocalityGetAll;
export default LocalityGetAll;
