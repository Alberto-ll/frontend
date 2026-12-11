import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { FaEdit, FaEye, FaFutbol, FaStar, FaTrash } from 'react-icons/fa';
import type { Pitch } from '../../../types/pitchType';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import Toast from '../../../components/Toast';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import { pitchService } from '../../../services';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import '../../../static/css/adminUi.css';

const PitchRating = ({ rating }: { rating?: number }) => {
    const fullStars = Math.max(0, Math.floor(rating || 0));

    return (
        <span className="admin-rating" title={`${rating ?? 0} de 5`}>
            {Array.from({ length: fullStars }, (_, index) => (
                <FaStar key={index} aria-hidden="true" />
            ))}
            <span className="admin-rating__value">({rating ?? 0})</span>
        </span>
    );
};

export default function PitchGetAll() {
    const [data, setData] = useState<Pitch[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState({
        isVisible: false,
        message: '',
        type: 'success' as 'success' | 'error' | 'warning' | 'info'
    });
    const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id?: number; name?: string }>({ isOpen: false });
    const [isDeleting, setIsDeleting] = useState(false);

    const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info') => {
        setToast({ isVisible: true, message, type });
    };

    const hideToast = () => {
        setToast((prev) => ({ ...prev, isVisible: false }));
    };
    const getAll = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);

            const pitchesData = await pitchService.getAll();
            setData(pitchesData);
        } catch (error) {
            setError(error instanceof Error ? error.message : 'Error al cargar canchas');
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

    const handleDeleteClick = (pitchId: number, pitchName: string) => {
        setConfirmDelete({ isOpen: true, id: pitchId, name: pitchName });
    };

    const handleCancelDelete = () => {
        setConfirmDelete({ isOpen: false });
    };

    const handleConfirmDelete = async () => {
        if (!confirmDelete.id || isDeleting) return;

        setIsDeleting(true);

        try {
            await pitchService.remove(confirmDelete.id);

            setData((prev) => prev.filter((pitch) => pitch.id !== confirmDelete.id));
            setConfirmDelete({ isOpen: false });
            showToast('Cancha eliminada con éxito', 'success');
        } catch (err) {
            setConfirmDelete({ isOpen: false });
            showToast('Error al eliminar cancha: ' + (err instanceof Error ? err.message : 'Error desconocido'), 'error');
        } finally {
            setIsDeleting(false);
        }
    };

    const columns: AdminTableColumn<Pitch>[] = [
        {
            key: 'id',
            header: 'ID',
            width: '70px',
            align: 'center',
        },
        {
            key: 'business',
            header: 'Negocio',
            render: (pitch) =>
                typeof pitch.business === 'object' ? pitch.business?.id : pitch.business ?? 'N/A',
        },
        {
            key: 'rating',
            header: 'Rating',
            render: (pitch) => <PitchRating rating={pitch.rating} />,
        },
        {
            key: 'price',
            header: 'Precio',
            align: 'center',
            render: (pitch) => `$${pitch.price?.toLocaleString?.() ?? pitch.price ?? 'N/A'}`,
        },
        {
            key: 'size',
            header: 'Tamaño',
            render: (pitch) => pitch.size,
        },
        {
            key: 'groundType',
            header: 'Suelo',
            render: (pitch) => pitch.groundType,
        },
        {
            key: 'roof',
            header: 'Techo',
            render: (pitch) =>
                pitch.roof ? (
                    <span className="admin-badge admin-badge--success">Con techo</span>
                ) : (
                    <span className="admin-badge admin-badge--neutral">Sin techo</span>
                ),
        },
        {
            key: 'imageUrl',
            header: 'Imagen',
            align: 'center',
            render: (pitch) =>
                pitch.imageUrl ? (
                    <img
                        src={pitch.imageUrl}
                        alt={`Cancha ${pitch.id}`}
                        className="admin-thumb"
                    />
                ) : (
                    'Sin imagen'
                ),
        },
        {
            key: 'actions',
            header: 'Acciones',
            align: 'right',
            render: (pitch) => (
                <div className="admin-row-actions">
                    <Link
                        to={`/admin/pitches/detail/${pitch.id}`}
                        className="admin-icon-btn admin-icon-btn--view"
                        title="Ver detalles"
                        aria-label={`Ver detalles de la cancha ${pitch.id}`}
                    >
                        <FaEye />
                    </Link>
                    <Link
                        to={`/admin/pitches/update/${pitch.id}`}
                        className="admin-icon-btn admin-icon-btn--edit"
                        title="Editar cancha"
                        aria-label={`Editar cancha ${pitch.id}`}
                    >
                        <FaEdit />
                    </Link>
                    <button
                        type="button"
                        onClick={() => pitch.id && handleDeleteClick(pitch.id, `Cancha ${pitch.id}`)}
                        className="admin-icon-btn admin-icon-btn--danger"
                        title="Eliminar cancha"
                        aria-label={`Eliminar cancha ${pitch.id}`}
                    >
                        <FaTrash />
                    </button>
                </div>
            ),
        },
    ];

    return (
        <div className="admin-page">
            <Toast
                message={toast.message}
                type={toast.type}
                isVisible={toast.isVisible}
                onClose={hideToast}
                duration={4000}
            />
            <ConfirmDialog
                isOpen={confirmDelete.isOpen}
                type="danger"
                title="Confirmar Eliminación de Cancha"
                message={
                    confirmDelete.name
                        ? `¿Estás seguro de que quieres eliminar la cancha "${confirmDelete.name}"? Esta acción no se puede deshacer.`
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
                title="Gestión de Canchas"
                subtitle="Catálogo de canchas, superficies, techado y precios por hora."
                breadcrumbs={[
                    { label: 'Dashboard', to: '/admin' },
                    { label: 'Canchas' },
                ]}
                createButton={{ label: 'Nueva Cancha', to: '/admin/pitches/add' }}
            />

            {!loading && !error && data.length > 0 && (
                <div className="admin-metrics-grid">
                    <StatCard icon={<FaFutbol />} value={data.length} label="Canchas" tone="blue" />
                </div>
            )}

            {loading ? (
                <LoadingSkeleton rows={6} label="Cargando canchas" />
            ) : error ? (
                <ErrorBanner message={error} onRetry={handleRetry} />
            ) : (
                <AdminTable<Pitch>
                    columns={columns}
                    data={data}
                    stickyColumn="business"
                    rowKey={(pitch) => pitch.id}
                    ariaLabel="Listado de canchas"
                    emptyState={
                        <AdminEmptyState
                            icon={<FaFutbol />}
                            title="No hay canchas disponibles"
                            message="Todavía no se cargó ninguna cancha en el sistema."
                            action={
                                <Link to="/admin/pitches/add" className="admin-btn admin-btn--primary">
                                    Nueva Cancha
                                </Link>
                            }
                        />
                    }
                />
            )}
        </div>
    );
}
