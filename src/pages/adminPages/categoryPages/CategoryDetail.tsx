import { useEffect, useState } from "react";
import { useParams, useNavigate, Link, useOutletContext } from "react-router";
import { FaEdit, FaTrash } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import DeleteConfirm from "../../../components/DeleteConfirm";
import { categoryService } from "../../../services";
import { errorHandler } from "../../../utils/errorHandler";
import type { Category } from "../../../types/categoryType";
import "../../../static/css/adminUi.css";

const CategoryDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    isLoading: false,
  });

  useEffect(() => {
    const fetchCategory = async () => {
      try {
        setLoading(true);
        setError(null);

        const responseData = await categoryService.getOne(id!);
        const categoryData = responseData as unknown as Category;
        setCategory(categoryData);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Error al cargar categoría",
        );
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchCategory();
    } else {
      setError("No se proporcionó ID de categoría");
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
    if (!category) return;

    try {
      setDeleteModal((prev) => ({ ...prev, isLoading: true }));
      await categoryService.remove(category.id);
      showNotification("Categoría eliminada con éxito", "success");
      navigate("/admin/categories/getAll");
    } catch (err) {
      setDeleteModal((prev) => ({ ...prev, isLoading: false }));
      const errorMsg = err instanceof Error ? err.message : "";
      if (
        errorMsg.includes("foreign key") ||
        errorMsg.includes("constraint") ||
        errorMsg.includes("FK")
      ) {
        showNotification(
          "No se puede eliminar la categoría porque tiene usuarios asociados. Reasigne los usuarios a otra categoría primero.",
          "error",
        );
      } else {
        showNotification(
          "Error al eliminar categoría: " + errorHandler(err),
          "error",
        );
      }
    }
  };

  return (
    <div className="admin-page">
      <DeleteConfirm
        isOpen={deleteModal.isOpen}
        title="Confirmar Eliminación de Categoría"
        message="¿Estás seguro de que quieres eliminar esta categoría? Los usuarios asignados a esta categoría deben ser reasignados primero."
        itemName={category?.description}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Eliminar Categoría"
        cancelText="Cancelar"
        isLoading={deleteModal.isLoading}
      />

      <AdminPageHeader
        title="Detalle de la Categoría"
        subtitle={category?.description}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Categorías', to: '/admin/categories/getAll' },
          { label: 'Detalle' },
        ]}
        actions={
          category ? (
            <>
              <Link to={`/admin/categories/update/${category.id}`} className="admin-btn admin-btn--primary">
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
        <LoadingSkeleton rows={3} label="Cargando categoría" />
      ) : error || !category ? (
        <ErrorBanner
          title="No se pudo cargar la categoría"
          message={error || "Categoría no encontrada"}
        />
      ) : (
        <div className="admin-detail-card">
          <div className="admin-detail-grid">
            <div className="admin-detail-row">
              <span className="admin-detail-label">ID</span>
              <span className="admin-detail-value">#{category.id}</span>
            </div>

            <div className="admin-detail-row">
              <span className="admin-detail-label">Tipo de Usuario</span>
              <span className="admin-badge admin-badge--info">{category.usertype}</span>
            </div>

            <div className="admin-detail-row admin-detail-row--full">
              <span className="admin-detail-label">Descripción</span>
              <span className="admin-detail-value">{category.description}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoryDetail;
