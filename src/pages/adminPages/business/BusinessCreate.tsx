import { useState, useEffect } from "react";
import { useNavigate, useOutletContext } from "react-router";
import { FaCheck, FaExclamationTriangle, FaInfoCircle } from "react-icons/fa";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import ErrorBanner from "../../../components/admin/ErrorBanner";
import LoadingSkeleton from "../../../components/admin/LoadingSkeleton";
import { localityService, userService, businessService } from '../../../services';
import { ScheduleEditor } from '../../../components/ScheduleEditor';
import type { ScheduleItem } from '../../../types/businessType';
import type { Locality } from '../../../types/localityType';
import type { User } from '../../../types/userType';
import '../../../static/css/adminUi.css';

const BusinessCreate = () => {
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  // Estados para el formulario
  const [formData, setFormData] = useState({
    businessName: '',
    address: '',
    localityId: '',
    ownerId: '',
    reservationDepositPercentage: '0.10',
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

  // Estados para datos de selección
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [owners, setOwners] = useState<User[]>([]);

  // Cargar localidades y dueños disponibles
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        setLoadingData(true);

        // Cargar localidades
        const localitiesData = await localityService.getAll();
        const localitiesArray = Array.isArray(localitiesData) ? localitiesData as unknown as Locality[] : [];
        setLocalities(localitiesArray);

        const ownersData = await userService.findAll();
        const ownersArray = Array.isArray(ownersData) ? ownersData as unknown as User[] : [];
        setOwners(ownersArray);

      } catch (err) {
        setError('Error al cargar datos necesarios: ' + (err instanceof Error ? err.message : 'Error desconocido'));
      } finally {
        setLoadingData(false);
      }
    };

    fetchInitialData();
  }, []);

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

      // Validaciones básicas
      if (!formData.businessName.trim()) {
        throw new Error('El nombre del negocio es obligatorio');
      }

      if (!formData.address.trim()) {
        throw new Error('La dirección es obligatoria');
      }

      if (!formData.localityId) {
        throw new Error('Debe seleccionar una localidad');
      }

      if (!formData.ownerId) {
        throw new Error('Debe seleccionar un dueño');
      }

      const depositPercentage = parseFloat(formData.reservationDepositPercentage);
      if (isNaN(depositPercentage) || depositPercentage < 0 || depositPercentage > 1) {
        throw new Error('El porcentaje de depósito debe ser entre 0 y 1 (0% a 100%)');
      }

      // Validar schedule
      if (!schedule || schedule.length !== 7) {
        throw new Error('El schedule debe tener exactamente 7 días');
      }

      // Preparar datos para enviar
      const createData = {
        businessName: formData.businessName.trim(),
        address: formData.address.trim(),
        locality: parseInt(formData.localityId),
        owner: parseInt(formData.ownerId),
        reservationDepositPercentage: depositPercentage,
        schedule,
        active: false,
        averageRating: 0.0
      };

      await businessService.add(createData);

      showNotification('Negocio creado con éxito. Debe ser activado por un administrador.', 'success');
      navigate('/admin/business/getAll');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear negocio');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate('/admin/business/getAll');
  };

  // Calcular porcentaje en formato legible
  const depositPercentageDisplay = (parseFloat(formData.reservationDepositPercentage) * 100).toFixed(1);

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Crear Nuevo Negocio"
        subtitle="Registrá el predio, asigná un dueño y configurá sus horarios."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Negocios', to: '/admin/business/getAll' },
          { label: 'Crear' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loadingData ? (
        <LoadingSkeleton rows={5} label="Cargando datos" />
      ) : (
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
              <small className="admin-form-help">
                {formData.businessName.length > 0 ? (
                  formData.businessName.length >= 3 ? (
                    <span className="admin-form-hint--valid">
                      <FaCheck aria-hidden="true" /> Nombre válido ({formData.businessName.length} caracteres)
                    </span>
                  ) : (
                    <span className="admin-form-hint--invalid">
                      <FaExclamationTriangle aria-hidden="true" /> Faltan {3 - formData.businessName.length} caracteres más
                    </span>
                  )
                ) : (
                  <span>Ingrese al menos 3 caracteres para el nombre del negocio</span>
                )}
              </small>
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
              <small className="admin-form-help">
                {formData.address.length > 0 ? (
                  formData.address.length >= 5 ? (
                    <span className="admin-form-hint--valid">
                      <FaCheck aria-hidden="true" /> Dirección válida
                    </span>
                  ) : (
                    <span className="admin-form-hint--invalid">
                      <FaExclamationTriangle aria-hidden="true" /> Dirección muy corta
                    </span>
                  )
                ) : (
                  <span>Ingrese la dirección completa del negocio</span>
                )}
              </small>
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
              <small className="admin-form-help">
                {formData.localityId ? (
                  <span className="admin-form-hint--valid">
                    <FaCheck aria-hidden="true" /> Localidad seleccionada
                  </span>
                ) : (
                  <span>Seleccione la localidad donde se encuentra el negocio</span>
                )}
              </small>
            </div>

            <div className="admin-form-group">
              <label htmlFor="ownerId" className="admin-form-label">Dueño del Negocio</label>
              <select
                id="ownerId"
                name="ownerId"
                value={formData.ownerId}
                onChange={handleInputChange}
                required
                className="admin-select"
              >
                <option value="">Seleccione un dueño</option>
                {owners.map(owner => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name} ({owner.email})
                  </option>
                ))}
              </select>
              <small className="admin-form-help">
                {formData.ownerId ? (
                  <span className="admin-form-hint--valid">
                    <FaCheck aria-hidden="true" /> Dueño seleccionado
                  </span>
                ) : (
                  <span>Seleccione el usuario que será dueño de este negocio</span>
                )}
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
              <span className="admin-form-label">
                <FaInfoCircle aria-hidden="true" /> Estado del Negocio
              </span>
              <div className="admin-form-preview">
                <p><strong>Estado inicial:</strong> <span className="admin-form-hint--invalid">Inactivo</span></p>
                <small className="admin-form-help">
                  El negocio deberá ser activado por un administrador antes de poder operar.
                </small>
              </div>
            </div>

            <div className="admin-form-group admin-form-group--full">
              <ScheduleEditor value={schedule} onChange={setSchedule} />
            </div>
          </div>

          {/* Previsualización del negocio */}
          {(formData.businessName.trim() || formData.address.trim() || formData.localityId || formData.ownerId) && (
            <div className="admin-form-preview">
              <h3>Vista previa del negocio</h3>
              <p><strong>Nombre:</strong> {formData.businessName || 'No especificado'}</p>
              <p><strong>Dirección:</strong> {formData.address || 'No especificada'}</p>
              <p><strong>Localidad:</strong> {localities.find(l => l.id === parseInt(formData.localityId))?.name || 'No seleccionada'}</p>
              <p><strong>Dueño:</strong> {owners.find(o => o.id === parseInt(formData.ownerId))?.name || 'No seleccionado'}</p>
              <p><strong>Depósito:</strong> {depositPercentageDisplay}%</p>
              <p><strong>Horario:</strong> {
                schedule.some(s => s.open !== null)
                  ? schedule.filter(s => s.open !== null).length + ' días abiertos'
                  : 'Sin horarios configurados'
              }</p>
              <p><strong>Estado:</strong> <span className="admin-form-hint--invalid">Inactivo (requiere activación)</span></p>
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
              disabled={saving || !formData.businessName.trim() || !formData.address.trim() || !formData.localityId || !formData.ownerId}
            >
              {saving ? 'Creando...' : 'Crear Negocio'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default BusinessCreate;
