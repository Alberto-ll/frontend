import { useCallback, useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { FaEdit, FaEye, FaStore, FaTrash } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import { localityService, userService, businessService } from '../../../services';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { Locality } from '../../../types/localityType';
import type { User } from '../../../types/userType';
import type { Business } from '../../../types/businessType';

const BusinessGetAll = () => {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados para el modal de confirmación
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id?: number; name?: string }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const getLocalityName = (locality: Business['locality']): string => {
    if (typeof locality === 'object' && locality !== null) {
      return locality.name || 'N/A';
    } else if (typeof locality === 'number') {
      const foundLocality = localities.find(l => l.id === locality);
      return foundLocality?.name || 'N/A';
    }
    return 'N/A';
  };

  const getOwnerName = (owner?: Business['owner']): string => {
    if (typeof owner === 'object' && owner !== null) {
      return owner.name || ('email' in owner ? owner.email : undefined) || 'N/A';
    } else if (typeof owner === 'number') {
      const foundOwner = owners.find(o => o.id === owner);
      return foundOwner?.name || foundOwner?.email || 'N/A';
    }
    return 'N/A';
  };

  const fetchLocalities = async () => {
    try {
      const localitiesData = await localityService.getAll();
      const localitiesArray = Array.isArray(localitiesData) ? localitiesData as unknown as Locality[] : [];
      setLocalities(localitiesArray);
    } catch (err) {
      console.error('Error cargando localidades:', err);
    }
  };

  const fetchOwners = async () => {
    try {
      const ownersData = await userService.findAll();
      const ownersArray = Array.isArray(ownersData) ? ownersData as unknown as User[] : [];
      setOwners(ownersArray);
    } catch (err) {
      console.error('Error cargando usuarios:', err);
    }
  };

  const getAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [businessesResponseData] = await Promise.all([
        businessService.findAll(),
        fetchLocalities(),
        fetchOwners()
      ]);

      let businessData: Business[] = [];

      if (Array.isArray(businessesResponseData)) {
        businessData = businessesResponseData as unknown as Business[];
      }

      setBusinesses(businessData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar negocios');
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

  const handleDeleteClick = (business: Business) => {
    setConfirmDelete({
      isOpen: true,
      id: business.id,
      name: `${business.businessName} (${getLocalityName(business.locality)})`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.id || isDeleting) return;

    setIsDeleting(true);

    try {
      await businessService.remove(confirmDelete.id);

      setBusinesses(prevBusinesses =>
        prevBusinesses.filter(business => business.id !== confirmDelete.id)
      );

      setConfirmDelete({ isOpen: false });

      showNotification(
        `Negocio "${confirmDelete.name}" eliminado con éxito`,
        'success'
      );

    } catch (err) {
      console.error('Error al eliminar negocio:', err);

      setConfirmDelete({ isOpen: false });

      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';

      showNotification(
        `Error al eliminar negocio: ${errorMessage}`,
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const formatActiveStatus = (active: boolean) => {
    return active ? (
      <span className="admin-badge admin-badge--success">Activo</span>
    ) : (
      <span className="admin-badge admin-badge--danger">Inactivo</span>
    );
  };

  const formatPercentage = (percentage: number) => {
    return `${(percentage * 100).toFixed(2)}%`;
  };

  const activeCount = businesses.filter((business) => business.active).length;

  const columns: AdminTableColumn<Business>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '70px',
      align: 'center',
    },
    {
      key: 'businessName',
      header: 'Negocio',
      render: (business) => <strong>{business.businessName}</strong>,
    },
    {
      key: 'address',
      header: 'Dirección',
      render: (business) => business.address,
    },
    {
      key: 'locality',
      header: 'Localidad',
      render: (business) => getLocalityName(business.locality),
    },
    {
      key: 'owner',
      header: 'Dueño',
      render: (business) => getOwnerName(business.owner),
    },
    {
      key: 'averageRating',
      header: 'Rating',
      align: 'center',
      render: (business) => business.averageRating?.toFixed(1) || '0.0',
    },
    {
      key: 'reservationDepositPercentage',
      header: 'Depósito',
      align: 'center',
      render: (business) => formatPercentage(business.reservationDepositPercentage),
    },
    {
      key: 'schedule',
      header: 'Horario',
      align: 'center',
      render: (business) =>
        `${business.schedule?.filter(s => s.open !== null).length || 0} días`,
    },
    {
      key: 'active',
      header: 'Estado',
      render: (business) => formatActiveStatus(business.active),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (business) => (
        <div className="admin-row-actions">
          <Link
            to={`/admin/business/detail/${business.id}`}
            className="admin-icon-btn admin-icon-btn--view"
            title="Ver detalles"
            aria-label={`Ver detalles de ${business.businessName}`}
          >
            <FaEye />
          </Link>
          <Link
            to={`/admin/business/update/${business.id}`}
            className="admin-icon-btn admin-icon-btn--edit"
            title="Editar negocio"
            aria-label={`Editar negocio ${business.businessName}`}
          >
            <FaEdit />
          </Link>
          <button
            type="button"
            onClick={() => handleDeleteClick(business)}
            className="admin-icon-btn admin-icon-btn--danger"
            title={`Eliminar negocio: ${business.businessName}`}
            aria-label={`Eliminar negocio ${business.businessName}`}
            disabled={!business.id}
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
        title="Eliminar Negocio"
        message={
          confirmDelete.name
            ? `¿Estás seguro de que quieres eliminar el negocio "${confirmDelete.name}"? Esta acción afectará a todas las canchas asociadas y no se puede deshacer.`
            : "¿Estás seguro de que quieres eliminar este negocio? Esta acción afectará a todas las canchas asociadas y no se puede deshacer."
        }
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Negocio"
        cancelText="Cancelar"
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <AdminPageHeader
        title="Gestión de Negocios"
        subtitle="Predios deportivos, dueños, direcciones y estado de habilitación."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Negocios' },
        ]}
        createButton={{ label: 'Nuevo Negocio', to: '/admin/business/create' }}
      />

      {!loading && !error && businesses.length > 0 && (
        <div className="admin-metrics-grid">
          <StatCard icon={<FaStore />} value={businesses.length} label="Negocios" tone="green" />
          <StatCard icon={<FaStore />} value={activeCount} label="Activos" tone="blue" />
          <StatCard icon={<FaStore />} value={businesses.length - activeCount} label="Inactivos" tone="red" />
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={6} label="Cargando negocios" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={handleRetry} />
      ) : (
        <AdminTable<Business>
          columns={columns}
          data={businesses}
          stickyColumn="businessName"
          rowKey={(business) => business.id}
          ariaLabel="Listado de negocios"
          emptyState={
            <AdminEmptyState
              icon={<FaStore />}
              title="No hay negocios disponibles"
              message="Todavía no se registró ningún negocio en la plataforma."
              action={
                <Link to="/admin/business/create" className="admin-btn admin-btn--primary">
                  Nuevo Negocio
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
};

export default BusinessGetAll;
