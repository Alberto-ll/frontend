import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router";
import { FaCheck, FaExclamationTriangle } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import { businessService, localityService, userService } from '../../../services';
import { ScheduleEditor } from '../../../components/ScheduleEditor';
import type { ScheduleItem, Business } from '../../../types/businessType';
import type { Locality } from '../../../types/localityType';
import type { User } from '../../../types/userType';
import '../../../static/css/adminUi.css';

const BusinessUpdate = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [business, setBusiness] = useState<Business | null>(null);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [owners, setOwners] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el formulario
  const [formData, setFormData] = useState({
    businessName: '',
    address: '',
    localityId: '',
    ownerId: '',
    reservationDepositPercentage: '0.10',
    active: false
  });

  const [schedule, setSchedule] = useState<ScheduleItem[]>([
    { day: 1, open: null, close: null },
    { day: 2, open: null, close: null },
    { day: 3, open: null, close: null },
    { day: 4, open: null, close: null },
    { day: 5, open: null, close: null },
    { day: 6, open: null, close: null },
    { day: 7, open: null, close: null },
  ]);

  // Cargar negocio, localidades y dueños
  useEffect(() => {
    const fetchData = async () => {
      if (!id) {
        setError('ID del negocio no proporcionado');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        // Cargar negocio, localidades y dueños en paralelo
        const [businessResponseData, localitiesResponseData, ownersResponseData] = await Promise.all([
          businessService.findOne(id),
          localityService.getAll(),
          userService.findAll()
        ]);

        const business = businessResponseData as unknown as Business;

        setBusiness(business);

        const localitiesArray = Array.isArray(localitiesResponseData) ? localitiesResponseData as unknown as Locality[] : [];
        setLocalities(localitiesArray);

        const ownersArray = Array.isArray(ownersResponseData) ? ownersResponseData as unknown as User[] : [];
        setOwners(ownersArray);

        // Establecer form data con los datos actuales
        const localityId = typeof business.locality === 'object' ? business.locality.id : business.locality;
        const ownerId = typeof business.owner === 'object' ? business.owner.id : business.owner;

        setFormData({
          businessName: business.businessName || '',
          address: business.address || '',
          localityId: localityId?.toString() || '',
          ownerId: ownerId?.toString() || '',
          reservationDepositPercentage: business.reservationDepositPercentage?.toString() || '0.10',
          active: business.active || false
        });

        // Cargar schedule existente
        if (business.schedule && business.schedule.length === 7) {
          setSchedule(business.schedule);
        }

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar datos');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!id) {
      setError('ID del negocio no disponible');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      // Validaciones
      if (!formData.businessName.trim()) {
        throw new Error('El nombre del negocio es obligatorio');
      }

      if (!formData.address.trim()) {
        throw new Error('La dirección es obligatoria');
      }

      if (!formData.localityId) {
        throw new Error('Debe seleccionar una localidad');
      }

      // NOTA: Se removió la validación del ownerId ya que no se puede editar

      const depositPercentage = parseFloat(formData.reservationDepositPercentage);
      if (isNaN(depositPercentage) || depositPercentage < 0 || depositPercentage > 1) {
        throw new Error('El porcentaje de depósito debe ser entre 0 y 1 (0% a 100%)');
      }

      // Validar schedule
      if (!schedule || schedule.length !== 7) {
        throw new Error('El schedule debe tener exactamente 7 días');
      }

      const updateData = {
        id: parseInt(id),
        businessName: formData.businessName.trim(),
        address: formData.address.trim(),
        locality: parseInt(formData.localityId),
        owner: formData.ownerId ? parseInt(formData.ownerId) : undefined,
        reservationDepositPercentage: depositPercentage,
        schedule,
        active: formData.active
      };

      await businessService.update(id, updateData);

      showNotification('Negocio actualizado con éxito', 'success');
      navigate(`/admin/business/detail/${id}`);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar negocio');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (id) {
      navigate(`/admin/business/detail/${id}`);
    } else {
      navigate('/admin/business/getAll');
    }
  };

  // Función para obtener el nombre de la localidad
  const getLocalityName = (locality: Business['locality']): string => {
    if (typeof locality === 'object' && locality !== null) {
      return locality.name || `ID: ${locality.id}`;
    } else if (typeof locality === 'number') {
      const foundLocality = localities.find(l => l.id === locality);
      return foundLocality?.name || `ID: ${locality}`;
    }
    return 'N/A';
  };

  // Función para obtener el nombre del dueño
  const getOwnerName = (owner?: Business['owner']): string => {
    if (typeof owner === 'object' && owner !== null) {
      return owner.name || ('email' in owner ? owner.email : undefined) || `ID: ${owner.id}`;
    } else if (typeof owner === 'number') {
      const foundOwner = owners.find(o => o.id === owner);
      return foundOwner?.name || foundOwner?.email || `ID: ${owner}`;
    }
    return 'N/A';
  };

  // Calcular porcentaje en formato legible
  const depositPercentageDisplay = (parseFloat(formData.reservationDepositPercentage) * 100).toFixed(1);

  if (!id) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          title="Actualizar Negocio"
          breadcrumbs={[
            { label: 'Dashboard', to: '/admin' },
            { label: 'Negocios', to: '/admin/business/getAll' },
            { label: 'Editar' },
          ]}
        />
        <ErrorBanner message="No se proporcionó un ID válido para el negocio" />
      </div>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={business ? `Actualizar Negocio: ${business.businessName}` : 'Actualizar Negocio'}
        subtitle="Modificá los datos, el depósito y los horarios del negocio."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Negocios', to: '/admin/business/getAll' },
          { label: 'Editar' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={6} label="Cargando negocio" />
      ) : (
        <>
          {business && (
            <div className="admin-form-preview">
              <h3>Información actual</h3>
              <dl className="admin-info-list">
                <div className="admin-info-row">
                  <dt>ID:</dt>
                  <dd>#{business.id}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Nombre:</dt>
                  <dd>{business.businessName}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Dirección:</dt>
                  <dd>{business.address}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Localidad:</dt>
                  <dd>{getLocalityName(business.locality)}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Dueño:</dt>
                  <dd>{getOwnerName(business.owner)}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Estado:</dt>
                  <dd>
                    <span
                      className={`admin-badge ${
                        business.active ? 'admin-badge--success' : 'admin-badge--danger'
                      }`}
                    >
                      {business.active ? 'Activo' : 'Inactivo'}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <form onSubmit={handleSubmit} className="admin-form">
            <div className="admin-form-grid">
              <div className="admin-form-group">
                <label htmlFor="businessName" className="admin-form-label">Nombre del Negocio</label>
                <input
                  type="text"
                  id="businessName"
                  name="businessName"
                  value={formData.businessName}
                  onChange={handleInputChange}
                  required
                  className="admin-input"
                  placeholder="Ej: Canchas Deportivas XYZ"
                  maxLength={100}
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="address" className="admin-form-label">Dirección</label>
                <input
                  type="text"
                  id="address"
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  required
                  className="admin-input"
                  placeholder="Ej: Calle Principal 123"
                  maxLength={200}
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="localityId" className="admin-form-label">Localidad</label>
                <select
                  id="localityId"
                  name="localityId"
                  value={formData.localityId}
                  onChange={handleInputChange}
                  required
                  className="admin-select"
                >
                  <option value="">Seleccione una localidad</option>
                  {localities.map(locality => (
                    <option key={locality.id} value={locality.id}>
                      {locality.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Campo de dueño deshabilitado - solo lectura */}
              <div className="admin-form-group">
                <label htmlFor="ownerId" className="admin-form-label">Dueño del Negocio</label>
                <input
                  type="text"
                  id="ownerId"
                  value={business ? getOwnerName(business.owner) : ''}
                  className="admin-input"
                  disabled
                  readOnly
                />
                <small className="admin-form-help">
                  <FaExclamationTriangle aria-hidden="true" /> El dueño del negocio no se puede modificar
                </small>
              </div>

              <div className="admin-form-group">
                <label htmlFor="reservationDepositPercentage" className="admin-form-label">
                  Porcentaje de Depósito de Reserva ({depositPercentageDisplay}%)
                </label>
                <input
                  type="range"
                  id="reservationDepositPercentage"
                  name="reservationDepositPercentage"
                  value={formData.reservationDepositPercentage}
                  onChange={handleInputChange}
                  min="0"
                  max="1"
                  step="0.05"
                  className="admin-input"
                />
                <small className="admin-form-help">
                  Porcentaje del total que se cobra como depósito al hacer una reserva (0% a 100%)
                </small>
              </div>

              <div className="admin-form-group">
                <label htmlFor="active" className="admin-form-label">Estado del Negocio</label>
                <div className="admin-checkbox">
                  <input
                    type="checkbox"
                    id="active"
                    name="active"
                    checked={formData.active}
                    onChange={handleInputChange}
                  />
                  <label htmlFor="active">Negocio activo</label>
                </div>
                <small className="admin-form-help">
                  {formData.active ? (
                    <span className="admin-form-hint--valid">
                      <FaCheck aria-hidden="true" /> El negocio estará activo
                    </span>
                  ) : (
                    <span className="admin-form-hint--warning">
                      <FaExclamationTriangle aria-hidden="true" /> El negocio estará inactivo
                    </span>
                  )}
                </small>
              </div>

              <div className="admin-form-group admin-form-group--full">
                <ScheduleEditor value={schedule} onChange={setSchedule} />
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
                disabled={saving || !formData.businessName.trim() || !formData.address.trim() || !formData.localityId}
              >
                {saving ? 'Actualizando...' : 'Actualizar Negocio'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default BusinessUpdate;
