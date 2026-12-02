import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router";
import { FaEdit, FaEye, FaTrash, FaUserTag, FaUsers } from "react-icons/fa";
import '../../../static/css/adminUi.css';
import { userService } from '../../../services';
import DeleteConfirm from '../../../components/DeleteConfirm';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import AdminTable from '../../../components/admin/AdminTable';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import StatCard from '../../../components/admin/StatCard';
import { errorHandler } from '../../../utils/errorHandler';
import { formatDateInTZ } from '../../../utils/format';
import type { AdminTableColumn } from '../../../components/admin/AdminTable';
import type { User } from '../../../types/userType';

const getCategoryLabel = (user: User): string =>
  user.categoryName || user.category?.usertype || user.category?.name || 'Sin categoría';

const UserGetAll = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    userId: null as number | null,
    userName: '',
    isLoading: false
  });

  const getAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const userData = await userService.findAll() as User[];
      setUsers(userData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar usuarios');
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

  const handleDeleteClick = (userId: number, userName: string) => {
    setDeleteModal({
      isOpen: true,
      userId,
      userName,
      isLoading: false,
    });
  };

  const handleCancelDelete = () => {
    setDeleteModal({
      isOpen: false,
      userId: null,
      userName: '',
      isLoading: false,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.userId) return;

    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));

      await userService.remove(deleteModal.userId);

      setUsers((prev) => prev.filter((user) => user.id !== deleteModal.userId));
      handleCancelDelete();
      showNotification('Usuario eliminado con éxito', 'success');
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
      showNotification('Error al eliminar usuario: ' + errorHandler(err), 'error');
    }
  };

  const categoryCount = useMemo(
    () => new Set(users.map(getCategoryLabel)).size,
    [users]
  );

  const columns: AdminTableColumn<User>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '70px',
      align: 'center',
    },
    {
      key: 'name',
      header: 'Nombre',
      render: (user) => user.name,
    },
    {
      key: 'surname',
      header: 'Apellido',
      render: (user) => user.surname || '—',
    },
    {
      key: 'email',
      header: 'Email',
      render: (user) => user.email,
    },
    {
      key: 'phoneNumber',
      header: 'Teléfono',
      render: (user) => user.phoneNumber || 'No especificado',
    },
    {
      key: 'category',
      header: 'Categoría',
      render: (user) => (
        <span className="admin-badge admin-badge--info">{getCategoryLabel(user)}</span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Registro',
      render: (user) =>
        user.createdAt ? formatDateInTZ(user.createdAt) : 'N/A',
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (user) => (
        <div className="admin-row-actions">
          <Link
            to={`/admin/users/detail/${user.id}`}
            className="admin-icon-btn admin-icon-btn--view"
            title="Ver detalles"
            aria-label={`Ver detalles de ${user.name} ${user.surname}`}
          >
            <FaEye />
          </Link>
          <Link
            to={`/admin/users/update/${user.id}`}
            className="admin-icon-btn admin-icon-btn--edit"
            title="Editar usuario"
            aria-label={`Editar usuario ${user.name} ${user.surname}`}
          >
            <FaEdit />
          </Link>
          <button
            type="button"
            onClick={() => user.id && handleDeleteClick(user.id, `${user.name} ${user.surname}`)}
            className="admin-icon-btn admin-icon-btn--danger"
            title="Eliminar usuario"
            aria-label={`Eliminar usuario ${user.name} ${user.surname}`}
          >
            <FaTrash />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="admin-page">
      <DeleteConfirm
        isOpen={deleteModal.isOpen}
        title="Confirmar Eliminación de Usuario"
        message="¿Estás seguro de que quieres eliminar este usuario?"
        itemName={deleteModal.userName}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Usuario"
        cancelText="Cancelar"
        isLoading={deleteModal.isLoading}
      />

      <AdminPageHeader
        title="Gestión de Usuarios"
        subtitle="Consulta, edita y administra las cuentas registradas en la plataforma."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Usuarios' },
        ]}
        createButton={{ label: 'Crear Usuario', to: '/admin/users/createUser' }}
      />

      {!loading && !error && users.length > 0 && (
        <div className="admin-metrics-grid">
          <StatCard icon={<FaUsers />} value={users.length} label="Usuarios registrados" tone="orange" />
          <StatCard icon={<FaUserTag />} value={categoryCount} label="Categorías asignadas" tone="teal" />
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={6} label="Cargando usuarios" />
      ) : error ? (
        <ErrorBanner message={error} onRetry={handleRetry} />
      ) : (
        <AdminTable<User>
          columns={columns}
          data={users}
          stickyColumn="name"
          rowKey={(user) => user.id}
          ariaLabel="Listado de usuarios"
          emptyState={
            <AdminEmptyState
              title="No hay usuarios disponibles"
              message="Todavía no se registró ningún usuario. Podés crear el primero desde el botón superior."
              action={
                <Link to="/admin/users/createUser" className="admin-btn admin-btn--primary">
                  Crear Usuario
                </Link>
              }
            />
          }
        />
      )}
    </div>
  );
};

export const UsersGetAll = UserGetAll;
export default UserGetAll;
