import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router";
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { localityService } from '../../../services';
import type { Locality } from '../../../types/localityType';
import '../../../static/css/adminUi.css';

const LocalityUpdate = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [locality, setLocality] = useState<Locality | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    postal_code: '',
    province: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const locality = await localityService.getOne(id!) as Locality;
        setLocality(locality);

        setFormData({
          name: locality.name || '',
          postal_code: locality.postal_code ? String(locality.postal_code) : '',
          province: locality.province || ''
        });

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar datos');
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchData();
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
        name: formData.name.trim(),
        postal_code: formData.postal_code.trim(),
        province: formData.province.trim()
      };

      await localityService.update(id!, updateData);

      showNotification('Localidad actualizada con éxito', 'success');
      navigate(`/admin/localities/getOne/${id}`);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al actualizar localidad';
      setError(errorMessage);
      showNotification(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/admin/localities/getOne/${id}`);
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={locality ? `Actualizar Localidad: ${locality.name}` : 'Actualizar Localidad'}
        subtitle="Modificá los datos de la localidad y guardá los cambios."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Localidades', to: '/admin/localities/getAll' },
          { label: 'Editar' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={4} label="Cargando localidad" />
      ) : (
        <>
          {locality && (
            <div className="admin-form-preview">
              <h3>Información actual</h3>
              <dl className="admin-info-list">
                <div className="admin-info-row">
                  <dt>Nombre:</dt>
                  <dd>{locality.name}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Código Postal:</dt>
                  <dd>{locality.postal_code}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Provincia:</dt>
                  <dd>{locality.province}</dd>
                </div>
              </dl>
            </div>
          )}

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
                {saving ? 'Actualizando...' : 'Actualizar Localidad'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default LocalityUpdate;
