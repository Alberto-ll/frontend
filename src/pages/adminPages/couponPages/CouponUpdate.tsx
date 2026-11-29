import { useEffect, useState, useCallback } from 'react';
import type { Coupon } from '../../../types/couponType';
import { useParams, useNavigate, useOutletContext } from 'react-router';
import { FaGift } from 'react-icons/fa';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { errorHandler } from '../../../utils/errorHandler';
import { couponService } from '../../../services';
import '../../../static/css/adminUi.css';

export default function CouponUpdate() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{
    showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void;
  }>();

  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchId, setSearchId] = useState('');

  const [formData, setFormData] = useState({
    discount: '',
    status: 'activo',
    expiringDate: '',
    isWelcome: false
  });

  const formatDateForInput = (dateStr?: string): string => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr.slice(0, 10);
      return d.toISOString().split('T')[0];
    } catch {
      return dateStr.slice(0, 10);
    }
  };

  const fetchCoupon = useCallback(async (targetId: string | number) => {
    try {
      setLoading(true);
      setError(null);
      const data = await couponService.getOne(targetId);
      setCoupon(data);
      setFormData({
        discount: data.discount !== undefined ? data.discount.toString() : '',
        status: data.status || 'activo',
        expiringDate: formatDateForInput(data.expiringDate),
        isWelcome: data.isWelcome || false
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar datos del cupón');
      setCoupon(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (id) {
      fetchCoupon(id);
    }
  }, [id, fetchCoupon]);

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchId.trim()) {
      fetchCoupon(searchId.trim());
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const newValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

    // Si se marca como bienvenida, validar unicidad
    if (name === 'isWelcome' && newValue === true && coupon && !coupon.isWelcome) {
      handleWelcomeValidation();
      return;
    }

    setFormData(prev => ({
      ...prev,
      [name]: newValue
    }));
  };

  const handleWelcomeValidation = async () => {
    try {
      const activeWelcome = await couponService.getActiveWelcomeCoupon();

      // Si ya existe un cupón de bienvenida activo y no es el cupón actual
      if (activeWelcome && activeWelcome.id !== coupon?.id) {
        const errorMsg = `Ya existe un cupón de bienvenida activo (ID: ${activeWelcome.id}). Solo puede haber un cupón de bienvenida activo a la vez.`;
        setError(errorMsg);
        showNotification(errorMsg, 'error');
        return;
      }

      // Si no existe o es el mismo cupón, permitir el cambio
      setFormData(prev => ({
        ...prev,
        isWelcome: true
      }));
    } catch (err) {
      const msg = errorHandler(err);
      setError(msg);
      showNotification(msg, 'error');
    }
  };

  const getCalculatedDiscountDisplay = () => {
    const val = parseFloat(formData.discount);
    if (isNaN(val)) return '0%';
    return `${val}%`;
  };

  const getStatusBadge = () => {
    if (!coupon) return null;

    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expiringDate = new Date(formData.expiringDate);
    expiringDate.setHours(0, 0, 0, 0);

    if (formData.status === 'expirado') {
      return <span className="admin-badge admin-badge--danger">Expirado</span>;
    }

    if (formData.status === 'activo') {
      if (expiringDate < now) {
        return <span className="admin-badge admin-badge--warning">Por expirar</span>;
      }
      return <span className="admin-badge admin-badge--success">Activo</span>;
    }

    return <span className="admin-badge admin-badge--neutral">{formData.status}</span>;
  };

  const getWelcomeBadge = () => {
    if (formData.isWelcome) {
      return (
        <span className="admin-badge admin-badge--welcome">
          <FaGift aria-hidden="true" /> Cupón de Bienvenida
        </span>
      );
    }
    return <span className="admin-badge admin-badge--neutral">Cupón Normal</span>;
  };

  const validateExpiringDate = (): string | null => {
    if (!formData.expiringDate) {
      return 'La fecha de vencimiento es obligatoria';
    }

    const selectedDate = new Date(formData.expiringDate);
    selectedDate.setHours(0, 0, 0, 0);

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Si la fecha es en el pasado
    if (selectedDate < now) {
      // Permitir solo si el cupón ya está expirado
      if (coupon?.status !== 'expirado' && formData.status !== 'expirado') {
        return 'No se puede establecer una fecha en el pasado para un cupón activo';
      }
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const couponId = coupon?.id || (id ? parseInt(id, 10) : null);
    if (!couponId) {
      setError('ID del cupón no válido');
      return;
    }

    try {
      setSaving(true);
      setError(null);

      const parsedDiscount = parseFloat(formData.discount);
      if (isNaN(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
        throw new Error('El descuento debe ser un número entre 0 y 100');
      }

      const dateError = validateExpiringDate();
      if (dateError) {
        throw new Error(dateError);
      }

      const payload: Partial<Coupon> = {
        discount: parsedDiscount,
        status: formData.status.trim(),
        expiringDate: formData.expiringDate,
        isWelcome: formData.isWelcome
      };

      await couponService.update(couponId, payload);
      showNotification('Cupón actualizado con éxito', 'success');
      navigate('/admin/coupons/getAll');
    } catch (err) {
      const msg = errorHandler(err);
      setError(msg);
      showNotification(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate('/admin/coupons/getAll');
  };

  // Fecha de hoy en formato YYYY-MM-DD (local) para el atributo min del input date.
  const getTodayString = (): string => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Vista de búsqueda manual cuando no hay ID en la URL ni cupón cargado.
  if (!id && !coupon) {
    return (
      <div className="admin-page">
        <AdminPageHeader
          title="Actualizar Cupón"
          subtitle="Ingresá el ID del cupón que deseás modificar."
          breadcrumbs={[
            { label: 'Dashboard', to: '/admin' },
            { label: 'Cupones', to: '/admin/coupons/getAll' },
            { label: 'Editar' },
          ]}
        />

        {error && <ErrorBanner message={error} />}

        <form onSubmit={handleManualSearch} className="admin-form">
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label htmlFor="searchId" className="admin-form-label">ID del Cupón</label>
              <input
                id="searchId"
                type="number"
                className="admin-input"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Ej: 1, 2, 3..."
                required
              />
            </div>
          </div>
          <div className="admin-form-actions">
            <button type="submit" className="admin-btn admin-btn--primary">
              Cargar
            </button>
          </div>
        </form>

        {loading && <LoadingSkeleton rows={4} label="Cargando cupón" />}
      </div>
    );
  }

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={coupon ? `Actualizar Cupón #${coupon.id}` : 'Actualizar Cupón'}
        subtitle="Modificá los datos del cupón y guardá los cambios."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Cupones', to: '/admin/coupons/getAll' },
          { label: 'Editar' },
        ]}
        actions={
          coupon ? (
            <div className="admin-row-actions">
              {getWelcomeBadge()}
              {getStatusBadge()}
            </div>
          ) : undefined
        }
      />

      {formData.isWelcome && (
        <div className="admin-alert admin-alert--warning">
          <div>
            <strong>Atención:</strong> Este es un cupón de bienvenida. Los cambios
            afectarán a todos los nuevos registros.
          </div>
        </div>
      )}

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={4} label="Cargando cupón" />
      ) : (
        <form onSubmit={handleSubmit} className="admin-form">
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label htmlFor="discount" className="admin-form-label">Descuento *</label>
              <input
                type="number"
                id="discount"
                name="discount"
                value={formData.discount}
                onChange={handleInputChange}
                step="0.01"
                min="0"
                max="100"
                placeholder="Ej: 20"
                required
                className="admin-input"
              />
              <small className="admin-form-help">
                {formData.discount ? (
                  <span className="admin-form-hint--valid">
                    Descuento resultante: {getCalculatedDiscountDisplay()}
                  </span>
                ) : (
                  <span>Ingresa el porcentaje (ej: 20 = 20%)</span>
                )}
              </small>
            </div>

            <div className="admin-form-group">
              <label htmlFor="status" className="admin-form-label">Estado *</label>
              <select
                id="status"
                name="status"
                value={formData.status}
                onChange={handleInputChange}
                required
                className="admin-select"
              >
                <option value="activo">Activo</option>
                <option value="inactivo">Inactivo</option>
                <option value="expirado">Expirado</option>
              </select>
            </div>

            <div className="admin-form-group">
              <label htmlFor="expiringDate" className="admin-form-label">Fecha de Vencimiento *</label>
              <input
                type="date"
                id="expiringDate"
                name="expiringDate"
                value={formData.expiringDate}
                onChange={handleInputChange}
                min={formData.status === 'expirado' ? undefined : getTodayString()}
                required
                className="admin-input"
              />
              <small className="admin-form-help">
                Cambiar la fecha afecta a todos los usuarios que tienen este cupón
              </small>
            </div>

            <div className="admin-form-group">
              <label htmlFor="isWelcome" className="admin-checkbox">
                <input
                  type="checkbox"
                  id="isWelcome"
                  name="isWelcome"
                  checked={formData.isWelcome}
                  onChange={handleInputChange}
                />
                <span>Marcar como cupón de bienvenida</span>
              </label>
              <small className="admin-form-help">
                Solo puede existir un cupón de bienvenida activo a la vez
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
              disabled={saving || !formData.discount || !formData.expiringDate}
            >
              {saving ? 'Guardando...' : 'Actualizar Cupón'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
