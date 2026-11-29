import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import { localityService } from '../../../services';
import '../../../static/css/adminUi.css';

const LocalityCreate = () => {
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    postal_code: '',
    province: ''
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

      if (!formData.name.trim()) {
        throw new Error('El nombre de la localidad es obligatorio');
      }

      if (!formData.postal_code.trim()) {
        throw new Error('El código postal es obligatorio');
      }

      if (!formData.province.trim()) {
        throw new Error('La provincia es obligatoria');
      }

      const createData = {
        name: formData.name.trim(),
        postal_code: formData.postal_code.trim(),
        province: formData.province.trim()
      };

      await localityService.add(createData);

      showNotification('Localidad creada con éxito', 'success');
      navigate('/admin/localities/getAll');

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al crear localidad';
      setError(errorMessage);
      showNotification(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate('/admin/localities/getAll');
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Crear Nueva Localidad"
        subtitle="Registrá una ciudad o zona con su código postal y provincia."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Localidades', to: '/admin/localities/getAll' },
          { label: 'Crear' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      <form onSubmit={handleSubmit} className="admin-form">
        <div className="admin-form-grid">
          <div className="admin-form-group">
            <label htmlFor="name" className="admin-form-label">Nombre de la Localidad</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
              className="admin-input"
              placeholder="Ingrese el nombre de la localidad"
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="postal_code" className="admin-form-label">Código Postal</label>
            <input
              type="number"
              id="postal_code"
              name="postal_code"
              value={formData.postal_code}
              onChange={handleInputChange}
              required
              className="admin-input"
              placeholder="Ej: 1642"
              min="1"
            />
          </div>

          <div className="admin-form-group admin-form-group--full">
            <label htmlFor="province" className="admin-form-label">Provincia</label>
            <input
              type="text"
              id="province"
              name="province"
              value={formData.province}
              onChange={handleInputChange}
              required
              className="admin-input"
              placeholder="Ingrese la provincia"
            />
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
            disabled={saving || !formData.name.trim() || !formData.postal_code.trim() || !formData.province.trim()}
          >
            {saving ? 'Creando...' : 'Crear Localidad'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default LocalityCreate;
