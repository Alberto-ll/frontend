import { Link, useOutletContext } from "react-router";
import { useCallback, useState, useEffect } from "react";
import { FaCheck, FaEye, FaStore } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import type { BusinessData } from "../../../types/businessType";
import { localityService, userService, businessService } from '../../../services';
import { errorHandler } from '../../../utils/errorHandler';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { Locality } from '../../../types/localityType';
import type { User } from '../../../types/userType';

export default function InactiveBusinesses() {
    const [inactiveBusinesses, setInactiveBusinesses] = useState<BusinessData[]>([]);
    const [localities, setLocalities] = useState<Locality[]>([]);
    const [owners, setOwners] = useState<User[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<boolean>(false);
    const [activatingId, setActivatingId] = useState<number | null>(null);
    const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean; businessId?: number } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

    // Cargar localidades
    const fetchLocalities = async () => {
        try {
            const localitiesData = await localityService.getAll() as Locality[];
            setLocalities(localitiesData);
        } catch (error) {
            console.error('Error cargando localidades:', error);
        }
    };

    // Cargar usuarios
    const fetchOwners = async () => {
        try {
            const ownersData = await userService.findAll() as User[];
            setOwners(ownersData);
        } catch (error) {
            console.error('Error cargando usuarios:', error);
        }
    };

    // Función para obtener el nombre de la localidad
    const getLocalityName = (locality: number | { id: number; name?: string }): string => {
        if (typeof locality === 'object' && locality !== null) {
            return locality.name || 'N/A';
        } else if (typeof locality === 'number') {
            const foundLocality = localities.find(l => l.id === locality);
            return foundLocality?.name || `ID: ${locality}`;
        }
        return 'N/A';
    };

    // Función para obtener el nombre del dueño
    const getOwnerName = (owner: number | { id: number; name?: string } | undefined): string => {
        if (owner === undefined) return 'N/A';
        if (typeof owner === 'object' && owner !== null) {
            return owner.name || 'N/A';
        } else if (typeof owner === 'number') {
            const foundOwner = owners.find(o => o.id === owner);
            return foundOwner?.name || `ID: ${owner}`;
        }
        return 'N/A';
    };

    const getAll = useCallback(async () => {
        try {
            setLoading(true)

            // Cargar datos en paralelo
            await Promise.all([
                fetchBusinesses(),
                fetchLocalities(),
                fetchOwners()
            ]);

        } catch (error) {
            showNotification(errorHandler(error), 'error')
            setError(true)
        } finally {
            setLoading(false)
        }
    }, [showNotification])

    // El backend responde 404 cuando no hay negocios inactivos: se trata como lista vacía.
    const fetchBusinesses = async () => {
        try {
            const inactive = await businessService.findInactive() as BusinessData[];
            setInactiveBusinesses(inactive ?? []);
        } catch (err) {
            const status = typeof err === 'object' && err !== null && '_status' in err
                ? (err as { _status?: number })._status
                : undefined;
            if (status === 404) {
                setInactiveBusinesses([]);
                return;
            }
            throw err;
        }
    };

    useEffect(() => {
        if (!error) {
            getAll();
        }
    }, [error, getAll])

    // Activa el negocio mostrando estado de carga solo en su fila
    const activateBusiness = async (id: number) => {
        try {
            setActivatingId(id);

            await businessService.activate(id)

            // Ya no figura como inactivo: se retira de la lista sin recargar la tabla completa
            setInactiveBusinesses((prev) => prev.filter((business) => business.id !== id));

            showNotification('Negocio habilitado. El usuario deberá iniciar sesión nuevamente para acceder a funciones de dueño.', 'success');
        } catch (error) {
            showNotification('Error al habilitar negocio: ' + errorHandler(error), 'error');
        } finally {
            setActivatingId(null);
        }
    }

    const handleEnableConfirm = async () => {
        if (!confirmDialog?.businessId || isSubmitting) return;

        setIsSubmitting(true);
        try {
            await activateBusiness(confirmDialog.businessId);
            setConfirmDialog(null);
        } catch (error) {
            showNotification(errorHandler(error), 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleActivateSubmit = (businessId: number) => {
        setConfirmDialog({ isOpen: true, businessId });
    };

    // Función para formatear el porcentaje de depósito
    const formatDepositPercentage = (percentage: number) => {
        return `${(percentage * 100).toFixed(1)}%`;
    };

    const handleRetry = () => {
        setError(false);
    };

    const columns: AdminTableColumn<BusinessData>[] = [
        {
            key: 'id',
            header: 'ID',
            width: '70px',
            align: 'center',
        },
        {
            key: 'businessName',
            header: 'Nombre del Negocio',
            render: (business) => (
                <Link
                    to={`/admin/business/detail/${business.id}`}
                    className="admin-table-link"
                >
                    {business.businessName}
                </Link>
            ),
        },
        {
            key: 'owner',
            header: 'Dueño',
            render: (business) => (
                <div>
                    <strong>{getOwnerName(business.owner)}</strong>
                    <span className="admin-cell-sub">
                        ID: {typeof business.owner === 'object' ? business.owner?.id : business.owner}
                    </span>
                </div>
            ),
        },
        {
            key: 'locality',
            header: 'Localidad',
            render: (business) => (
                <div>
                    <strong>{getLocalityName(business.locality)}</strong>
                    <span className="admin-cell-sub">
                        ID: {typeof business.locality === 'object' ? business.locality.id : business.locality}
                    </span>
                </div>
            ),
        },
        {
            key: 'address',
            header: 'Dirección',
            render: (business) => business.address,
        },
        {
            key: 'schedule',
            header: 'Horario',
            align: 'center',
            render: (business) =>
                `${business.schedule?.filter(s => s.open !== null).length || 0} días abiertos`,
        },
        {
            key: 'reservationDepositPercentage',
            header: 'Depósito',
            align: 'center',
            render: (business) => formatDepositPercentage(business.reservationDepositPercentage),
        },
        {
            key: 'actions',
            header: 'Acciones',
            align: 'right',
            render: (business) => {
                const isActivating = business.id === activatingId;

                return (
                    <div className="admin-row-actions">
                        <Link
                            to={`/admin/business/detail/${business.id}`}
                            className="admin-icon-btn admin-icon-btn--view"
                            title="Ver detalles"
                            aria-label={`Ver detalles de ${business.businessName}`}
                        >
                            <FaEye />
                        </Link>
                        <button
                            type="button"
                            className="admin-btn admin-btn--primary"
                            onClick={() => handleActivateSubmit(business.id!)}
                            aria-label={isActivating
                                ? `Habilitando negocio ${business.businessName}`
                                : `Habilitar negocio ${business.businessName}`}
                            aria-busy={isActivating}
                            disabled={isActivating}
                        >
                            {isActivating ? (
                                <>
                                    <span className="admin-btn__spinner" aria-hidden="true" />
                                    Habilitando...
                                </>
                            ) : (
                                <>
                                    <FaCheck /> Habilitar
                                </>
                            )}
                        </button>
                    </div>
                );
            },
        },
    ];

    return (
        <div className="admin-page">
            <AdminPageHeader
                title="Habilitación de Negocios"
                subtitle="Revisión y activación de negocios pendientes de aprobación."
                breadcrumbs={[
                    { label: 'Dashboard', to: '/admin' },
                    { label: 'Negocios', to: '/admin/business/getAll' },
                    { label: 'Inactivos' },
                ]}
            />

            {!loading && !error && (
                <div className="admin-metrics-grid">
                    <StatCard icon={<FaStore />} value={inactiveBusinesses.length} label="Negocios inactivos" tone="red" />
                </div>
            )}

            {loading ? (
                <LoadingSkeleton rows={5} label="Cargando negocios inactivos" />
            ) : error ? (
                <ErrorBanner
                    title="No se pudieron cargar los negocios"
                    message="Ocurrió un problema al obtener el listado de negocios."
                    onRetry={handleRetry}
                />
            ) : (
                <AdminTable<BusinessData>
                    columns={columns}
                    data={inactiveBusinesses}
                    stickyColumn="businessName"
                    rowKey={(business) => business.id}
                    ariaLabel="Negocios inactivos pendientes de habilitación"
                    emptyState={
                        <AdminEmptyState
                            icon={<FaStore />}
                            title="No hay negocios inactivos"
                            message="Todos los negocios registrados se encuentran habilitados."
                        />
                    }
                />
            )}

            {confirmDialog && (
                <ConfirmDialog
                    isOpen={confirmDialog.isOpen}
                    title="Habilitar negocio"
                    message="¿Estás seguro que quieres habilitar este negocio?"
                    type="warning"
                    onConfirm={handleEnableConfirm}
                    onCancel={() => setConfirmDialog(null)}
                    isLoading={isSubmitting}
                />
            )}
        </div>
    );
}
