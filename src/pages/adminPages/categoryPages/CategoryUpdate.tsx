import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router";
import { FaCheck } from "react-icons/fa";
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { categoryService } from '../../../services';
import type { Category } from '../../../types/categoryType';
import '../../../static/css/adminUi.css';

const CategoryUpdate = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el formulario
  const [formData, setFormData] = useState({
    description: '',
    usertype: ''
  });

  // Cargar categoría
  useEffect(() => {
    const fetchCategory = async () => {
      try {
        setLoading(true);
        setError(null);

        const responseData = await categoryService.getOne(id!);
        const category = responseData as unknown as Category;

        setCategory(category);

        setFormData({
          description: category.description || '',
          usertype: category.usertype || ''
        });

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar datos');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchCategory();
    }
  }, [id]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError(null);

      const updateData = {
        description: formData.description.trim(),
        usertype: formData.usertype.trim()
      };

      await categoryService.update(id!, updateData);

      showNotification('Categoría actualizada con éxito', 'success');
      navigate(`/admin/categories/detail/${id}`);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar categoría');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/admin/categories/detail/${id}`);
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={category ? `Actualizar Categoría: ${category.description}` : 'Actualizar Categoría'}
        subtitle={category ? `Tipo actual: ${category.usertype}` : undefined}
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Categorías', to: '/admin/categories/getAll' },
          { label: 'Editar' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={3} label="Cargando categoría" />
      ) : (
        <>
          {category && (
            <div className="admin-form-preview">
              <h3>Información actual</h3>
              <dl className="admin-info-list">
                <div className="admin-info-row">
                  <dt>ID:</dt>
                  <dd>#{category.id}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Descripción:</dt>
                  <dd>{category.description}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Tipo de usuario:</dt>
                  <dd>{category.usertype}</dd>
                </div>
              </dl>
            </div>
          )}

          <form onSubmit={handleSubmit} className="admin-form">
            <div className="admin-form-grid">
              <div className="admin-form-group admin-form-group--full">
                <label htmlFor="description" className="admin-form-label">Descripción</label>
                <input
                  type="text"
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  required
                  className="admin-input"
                  placeholder="Ingrese la descripción de la categoría"
                />
              </div>

              <div className="admin-form-group admin-form-group--full">
                <label htmlFor="usertype" className="admin-form-label">Tipo de Usuario</label>
                <input
                  type="text"
                  id="usertype"
                  name="usertype"
                  value={formData.usertype}
                  onChange={handleInputChange}
                  required
                  className="admin-input"
                  placeholder="Ej: admin, user, manager, employee, etc."
                />
                <small className="admin-form-help">
                  {formData.usertype ? (
                    <span className="admin-form-hint--valid">
                      <FaCheck aria-hidden="true" /> Tipo ingresado: <strong>{formData.usertype}</strong>
                    </span>
                  ) : (
                    <span>Ingrese el tipo de usuario para esta categoría (texto libre)</span>
                  )}
                </small>
              </div>
            </div>

            <div className="admin-form-actions">
              <button
                type="button"
                onClick={handleCancel}
                className="admin-btn admin-btn--soft"
                disabled={saving}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="admin-btn admin-btn--primary"
                disabled={saving || !formData.description.trim() || !formData.usertype.trim()}
              >
                {saving ? 'Actualizando...' : 'Actualizar Categoría'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default CategoryUpdate;
