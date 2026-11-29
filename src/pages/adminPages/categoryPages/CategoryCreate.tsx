import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { FaCheck, FaExclamationTriangle } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import { categoryService } from '../../../services';
import '../../../static/css/adminUi.css';

const CategoryCreate = () => {
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el formulario - con valores iniciales vacíos
  const [formData, setFormData] = useState({
    description: '',
    usertype: ''
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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

      if (!formData.description.trim()) {
        throw new Error('La descripción es obligatoria');
      }

      if (!formData.usertype.trim()) {
        throw new Error('El tipo de usuario es obligatorio');
      }

      const createData = {
        description: formData.description.trim(),
        usertype: formData.usertype.trim()
      };

      await categoryService.add(createData);

      showNotification('Categoría creada con éxito', 'success');
      navigate('/admin/categories/getAll');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear categoría');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate('/admin/categories/getAll');
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Crear Nueva Categoría"
        subtitle="Definí una descripción y el tipo de usuario asociado."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Categorías', to: '/admin/categories/getAll' },
          { label: 'Crear' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      <form onSubmit={handleSubmit} className="admin-form">
        <div className="admin-form-grid">
          <div className="admin-form-group">
            <label htmlFor="description" className="admin-form-label">Descripción de la Categoría</label>
            <input
              type="text"
              id="description"
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              required
              className="admin-input"
              placeholder="Ej: Categoría de administrador del sistema"
              maxLength={150}
            />
            <small className="admin-form-help">
              {formData.description.length > 0 ? (
                formData.description.length >= 5 ? (
                  <span className="admin-form-hint--valid">
                    <FaCheck aria-hidden="true" /> Descripción válida ({formData.description.length} caracteres)
                  </span>
                ) : (
                  <span className="admin-form-hint--invalid">
                    <FaExclamationTriangle aria-hidden="true" /> Faltan {5 - formData.description.length} caracteres más
                  </span>
                )
              ) : (
                <span>Ingrese al menos 5 caracteres para la descripción</span>
              )}
            </small>
          </div>

          <div className="admin-form-group">
            <label htmlFor="usertype" className="admin-form-label">Tipo de Usuario</label>
            <input
              type="text"
              id="usertype"
              name="usertype"
              value={formData.usertype}
              onChange={handleInputChange}
              required
              className="admin-input"
              placeholder="Ej: admin, cliente, moderador, invitado"
              maxLength={50}
            />
            <small className="admin-form-help">
              {formData.usertype.length > 0 ? (
                formData.usertype.length >= 2 ? (
                  <span className="admin-form-hint--valid">
                    <FaCheck aria-hidden="true" /> Tipo de usuario: "{formData.usertype}"
                  </span>
                ) : (
                  <span className="admin-form-hint--invalid">
                    <FaExclamationTriangle aria-hidden="true" /> Faltan {2 - formData.usertype.length} caracteres más
                  </span>
                )
              ) : (
                <span>Ingrese el nombre del tipo de usuario (mínimo 2 caracteres)</span>
              )}
            </small>
          </div>
        </div>

        {/* Previsualización de la categoría */}
        {formData.description.trim() && formData.usertype.trim() && (
          <div className="admin-form-preview">
            <h3>Vista previa de la categoría</h3>
            <p><strong>Descripción:</strong> {formData.description}</p>
            <p><strong>Tipo de Usuario:</strong> {formData.usertype}</p>
          </div>
        )}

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
            {saving ? 'Creando...' : 'Crear Categoría'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CategoryCreate;
