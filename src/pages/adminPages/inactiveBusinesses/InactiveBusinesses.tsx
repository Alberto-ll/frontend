import { useOutletContext } from "react-router";
import { useCallback, useState, useEffect } from "react";
import { FaCheck, FaStore } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import type { BusinessData } from "../../../types/businessType";
import { localityService, userService, businessService } from '../../../services';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { Locality } from '../../../types/localityType';
import type { User } from '../../../types/userType';

export default function InactiveBusinesses() {
    const [data, setData] = useState<BusinessData[]>([]);
    const [inactiveBusinesses, setInactiveBusinesses] = useState<BusinessData[]>([]);
    const [localities, setLocalities] = useState<Locality[]>([]);
    const [owners, setOwners] = useState<User[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<boolean>(false);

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
            showNotification('' + error, 'error')
            setError(true)
            setLoading(false)
        } finally {
            setLoading(false)
        }
    }, [showNotification])

    const fetchBusinesses = async () => {
        const businessesData = await businessService.findAll() as BusinessData[];
        setData(businessesData);

        // Filtrar negocios inactivos
        const inactive = businessesData.filter(business => !business.active);
        setInactiveBusinesses(inactive);
    };

    useEffect(() => {
        if (!error) {
            getAll();
        }
    }, [error, getAll])

    // Función simplificada para activar el negocio
    const activateBusiness = async (id: number) => {
        try {
            setLoading(true)

            await businessService.activate(id)

            showNotification('Negocio habilitado. El usuario deberá iniciar sesión nuevamente para acceder a funciones de dueño.', 'success');

            // Recargar los datos después de activar
            getAll();

        } catch (error) {
            showNotification('Error: ' + error, 'error');
            setLoading(false);
        }
    }

    const handleActivateSubmit = (businessId: number) => {
        if (confirm("¿Estás seguro que quieres habilitar este negocio?")) {
            activateBusiness(businessId);
        }
    };

    // Función para formatear el porcentaje de depósito
    const formatDepositPercentage = (percentage: number) => {
        return `${(percentage * 100).toFixed(1)}%`;
    };

    const handleRetry = () => {
        setError(false);
        getAll();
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
            render: (business) => <strong>{business.businessName}</strong>,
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
            render: (business) => (
                <button
                    type="button"
                    className="admin-btn admin-btn--primary"
                    onClick={() => handleActivateSubmit(business.id!)}
                    aria-label={`Habilitar negocio ${business.businessName}`}
                >
                    <FaCheck /> Habilitar
                </button>
            ),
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

            <div className="admin-metrics-grid">
                <StatCard icon={<FaStore />} value={data.length} label="Total de negocios" tone="blue" />
                <StatCard icon={<FaStore />} value={data.filter(b => b.active).length} label="Activos" tone="green" />
                <StatCard icon={<FaStore />} value={inactiveBusinesses.length} label="Inactivos" tone="red" />
            </div>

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
        </div>
    );
}
