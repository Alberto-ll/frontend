import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { FaEdit, FaEye, FaLayerGroup, FaTrash, FaUserShield } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import { categoryService } from '../../../services';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { Category } from '../../../types/categoryType';

const CategoryGetAll = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Estados para el modal de confirmación
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; id?: number; name?: string }>({ isOpen: false });
  const [isDeleting, setIsDeleting] = useState(false);

  // Contexto para usar la funcion del Toast
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const getAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const categoryData = await categoryService.getAll() as Category[];
      setCategories(categoryData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar categorías');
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

  const handleDeleteClick = (category: Category) => {
    setConfirmDelete({
      isOpen: true,
      id: category.id,
      name: `${category.description} (${category.usertype})`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete.id || isDeleting) return;

    setIsDeleting(true);

    try {
      await categoryService.remove(confirmDelete.id);

      setCategories(prevCategories =>
        prevCategories.filter(category => category.id !== confirmDelete.id)
      );

      setConfirmDelete({ isOpen: false });

      showNotification(
        `Categoría "${confirmDelete.name}" eliminada con éxito`,
        'success'
      );

    } catch (err) {
      console.error('Error al eliminar categoría:', err);

      setConfirmDelete({ isOpen: false });

      const errorMessage = err instanceof Error ? err.message : 'Error desconocido';

      showNotification(
        `Error al eliminar categoría: ${errorMessage}`,
        'error'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDelete = () => {
    setConfirmDelete({ isOpen: false });
  };

  const usertypeCount = useMemo(
    () => new Set(categories.map((category) => category.usertype).filter(Boolean)).size,
    [categories]
  );

  const columns: AdminTableColumn<Category>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '70px',
      align: 'center',
    },
    {
      key: 'description',
      header: 'Descripción',
      render: (category) => category.description,
    },
    {
      key: 'usertype',
      header: 'Tipo de Usuario',
      render: (category) => (
        <span className="admin-badge admin-badge--info">{category.usertype}</span>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (category) => (
        <div className="admin-row-actions">
          <Link
            to={`/admin/categories/detail/${category.id}`}
            className="admin-icon-btn admin-icon-btn--view"
            title="Ver detalles"
            aria-label={`Ver detalles de ${category.description}`}
          >
            <FaEye />
          </Link>
          <Link
            to={`/admin/categories/update/${category.id}`}
            className="admin-icon-btn admin-icon-btn--edit"
            title="Editar categoría"
            aria-label={`Editar categoría ${category.description}`}
          >
            <FaEdit />
          </Link>
          <button
            type="button"
            onClick={() => handleDeleteClick(category)}
            className="admin-icon-btn admin-icon-btn--danger"
            title={`Eliminar categoría: ${category.description}`}
            aria-label={`Eliminar categoría ${category.description}`}
            disabled={!category.id}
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
        title="Eliminar Categoría"
        message={
          confirmDelete.name
            ? `¿Estás seguro de que quieres eliminar la categoría "${confirmDelete.name}"? Esta acción afectará a todos los usuarios asociados.`
            : "¿Estás seguro de que quieres eliminar esta categoría? Esta acción afectará a todos los usuarios asociados."
        }
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Categoría"
        cancelText="Cancelar"
        isLoading={isDeleting}
        loadingText="Eliminando..."
      />

      <AdminPageHeader
        title="Gestión de Categorías"
        subtitle="Definición de roles y privilegios de acceso para los usuarios del sistema."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Categorías' },
        ]}
        createButton={{ label: 'Nueva Categoría', to: '/admin/categories/create' }}
      />

      {!loading && !error && categories.length > 0 && (
        <div className="admin-metrics-grid">
          <StatCard icon={<FaLayerGroup />} value={categories.length} label="Categorías" tone="teal" />
          <StatCard icon={<FaUserShield />} value={usertypeCount} label="Tipos de usuario" tone="green" />
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={5} label="Cargando categorías" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={handleRetry} />
      ) : (
        <AdminTable<Category>
          columns={columns}
          data={categories}
          stickyColumn="description"
          rowKey={(category) => category.id}
          ariaLabel="Listado de categorías"
          emptyState={
            <AdminEmptyState
              title="No hay categorías disponibles"
              message="Todavía no se definió ninguna categoría de usuario."
              action={
                <Link to="/admin/categories/create" className="admin-btn admin-btn--primary">
                  Nueva Categoría
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
};

export default CategoryGetAll;
