import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaEdit, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import DeleteConfirm from "../../../components/DeleteConfirm";
import { userService } from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import type { User } from "../../../types/userType";
import "../../../static/css/adminUi.css";

const UserDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    isLoading: false,
  });

  useEffect(() => {
    const fetchUser = async () => {
      try {
        setLoading(true);
        setError(null);

        const userData = (await userService.findOne(id!)) as User;

        setUser(userData);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al cargar usuario",
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchUser();
    } else {
      setError("No se proporcionó ID de usuario");
      setLoading(false);
    }
  }, [id]);

  const handleDeleteClick = () => {
    setDeleteModal({ isOpen: true, isLoading: false });
  };

  const handleCancelDelete = () => {
    setDeleteModal({ isOpen: false, isLoading: false });
  };

  const handleConfirmDelete = async () => {
    if (!user) return;

    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await userService.remove(user.id);
      showNotification("Usuario eliminado con éxito", "success");
      navigate("/admin/users/getAll");
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
      showNotification(
        "Error al eliminar usuario: " + errorHandler(err),
        "error",
      );
    }
  };

  // Función para obtener el nombre de la categoría
  const getCategoryDisplay = () => {
    if (!user) return "Sin categoría";
    if (user.categoryName) {
      return user.categoryName;
    }
    if (user.category?.usertype) {
      return user.category.usertype;
    }
    if (user.category?.name) {
      return user.category.name;
    }
    if (user.category?.id) {
      return `ID: ${user.category.id}`;
    }
    return "Sin categoría";
  };

  return (
    <div className="admin-page">
      <DeleteConfirm
        isOpen={deleteModal.isOpen}
        title="Confirmar Eliminación de Usuario"
        message="¿Estás seguro de que quieres eliminar este usuario? Esta acción no se puede deshacer."
        itemName={user ? `${user.name} ${user.surname || ""}`.trim() : undefined}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Usuario"
        cancelText="Cancelar"
        isLoading={deleteModal.isLoading}
      />

      <AdminPageHeader
        title="Detalle del Usuario"
        subtitle={user ? `${user.name} ${user.surname || ""}`.trim() : undefined}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Usuarios', to: '/admin/users/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          user ? (
            <>
              <Link to={`/admin/users/update/${user.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={5} label="Cargando usuario" />
      ) : error || !user ? (
        <ErrorBanner
          title="No se pudo cargar el usuario"
          message={error || "Usuario no encontrado"}
        />
      ) : (
        <div className="admin-detail-card">
          <div className="admin-detail-grid">
            <div className="admin-detail-row">
              <span className="admin-detail-label">ID</span>
              <span className="admin-detail-value">{user.id || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Nombre</span>
              <span className="admin-detail-value">{user.name || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Apellido</span>
              <span className="admin-detail-value">{user.surname || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Email</span>
              <span className="admin-detail-value">{user.email || "N/A"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Teléfono</span>
              <span className="admin-detail-value">{user.phoneNumber || "No especificado"}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Categoría</span>
              <span className="admin-badge admin-badge--info">{getCategoryDisplay()}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Fecha de Registro</span>
              <span className="admin-detail-value">
                {user.createdAt
                  ? new Date(user.createdAt).toLocaleString()
                  : "N/A"}
              </span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Última Actualización</span>
              <span className="admin-detail-value">
                {user.updatedAt
                  ? new Date(user.updatedAt).toLocaleString()
                  : "Sin actualizaciones"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDetail;
