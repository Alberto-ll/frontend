import { useEffect, useState, useCallback } from 'react';
import type { Coupon } from '../../../types/couponType';
import { useParams, useNavigate, useOutletContext } from 'react-router';
import '../../../static/css/users/userUpdate.css';
import { errorHandler } from '../../../utils/errorHandler';
import { couponService } from '../../../services';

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
      return (
        <span style={{
          padding: '4px 12px',
          borderRadius: '12px',
          backgroundColor: '#dc2626',
          color: 'white',
          fontSize: '0.85rem',
          fontWeight: '600'
        }}>
          Expirado
        </span>
      );
    }

    if (formData.status === 'activo') {
      if (expiringDate < now) {
        return (
          <span style={{
            padding: '4px 12px',
            borderRadius: '12px',
            backgroundColor: '#f59e0b',
            color: 'white',
            fontSize: '0.85rem',
            fontWeight: '600'
          }}>
            Por expirar
          </span>
        );
      }
      return (
        <span style={{
          padding: '4px 12px',
          borderRadius: '12px',
          backgroundColor: '#10b981',
          color: 'white',
          fontSize: '0.85rem',
          fontWeight: '600'
        }}>
          Activo
        </span>
      );
    }

    return (
      <span style={{
        padding: '4px 12px',
        borderRadius: '12px',
        backgroundColor: '#6b7280',
        color: 'white',
        fontSize: '0.85rem',
        fontWeight: '600'
      }}>
        {formData.status}
      </span>
    );
  };

  const getWelcomeBadge = () => {
    if (formData.isWelcome) {
      return (
        <span style={{
          padding: '6px 14px',
          borderRadius: '16px',
          backgroundColor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          backgroundImage: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          color: 'white',
          fontSize: '0.9rem',
          fontWeight: '600',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          🎁 Cupón de Bienvenida
        </span>
      );
    }
    return (
      <span style={{
        padding: '6px 14px',
        borderRadius: '16px',
        backgroundColor: '#e5e7eb',
        color: '#6b7280',
        fontSize: '0.9rem',
        fontWeight: '500'
      }}>
        Cupón Normal
      </span>
    );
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

  if (loading) {
    return (
      <div className="update-container">
        <h2>Actualizar Cupón</h2>
        <p className="loading-text">Cargando datos del cupón...</p>
      </div>
    );
  }

  if (!id && !coupon) {
    return (
      <div className="update-container">
        <div className="update-header">
          <h2>Actualizar Cupón</h2>
          <p className="update-subtitle">Ingrese el ID del cupón que desea modificar</p>
        </div>

        <form onSubmit={handleManualSearch} style={{ maxWidth: '400px', marginTop: '1.5rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label htmlFor="searchId" style={{ fontWeight: 600 }}>ID del Cupón:</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                id="searchId"
                type="number"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Ej: 1, 2, 3..."
                required
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #bdc3c7'
                }}
              />
              <button
                type="submit"
                style={{
                  padding: '8px 16px',
                  backgroundColor: '#2ecc71',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600
                }}
              >
                Cargar
              </button>
            </div>
          </div>
        </form>
        {error && (
          <div className="error-message" style={{ marginTop: '1rem' }}>
            <p>❌ {error}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="update-container">
      <div className="update-header">
        <h2>Actualizar Cupón #{coupon?.id}</h2>
        <p className="update-subtitle">Modifique los datos del cupón y guarde los cambios</p>
        
        {/* Badges de estado */}
        <div style={{ display: 'flex', gap: '12px', marginTop: '1rem', flexWrap: 'wrap' }}>
          {getWelcomeBadge()}
          {getStatusBadge()}
        </div>
      </div>

      {/* Advertencia si es cupón de bienvenida */}
      {formData.isWelcome && (
        <div style={{
          padding: '1rem',
          borderRadius: '8px',
          backgroundColor: '#fef3c7',
          border: '2px solid #f59e0b',
          marginBottom: '1.5rem',
          color: '#92400e'
        }}>
          <strong>⚠️ Atención:</strong> Este es un cupón de bienvenida. Los cambios afectarán a todos los nuevos registros.
        </div>
      )}

      {error && (
        <div className="error-message">
          <p>❌ {error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="update-form">
        <div className="form-section">
          <div className="form-group">
            <label htmlFor="discount">Descuento *</label>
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
              className="form-input"
            />
            <small className="form-help">
              {formData.discount ? (
                <span className="input-valid">
                  ✓ Descuento resultante: {getCalculatedDiscountDisplay()}
                </span>
              ) : (
                <span className="input-help">Ingresa el porcentaje (ej: 20 = 20%)</span>
              )}
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="status">Estado *</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleInputChange}
              required
              className="form-input"
            >
              <option value="activo">Activo</option>
              <option value="inactivo">Inactivo</option>
              <option value="expirado">Expirado</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="expiringDate">Fecha de Vencimiento *</label>
            <input
              type="date"
              id="expiringDate"
              name="expiringDate"
              value={formData.expiringDate}
              onChange={handleInputChange}
              min={formData.status === 'expirado' ? undefined : getTodayString()}
              required
              className="form-input"
            />
            <small className="form-help">
              ⚠️ Cambiar la fecha afecta a todos los usuarios que tienen este cupón
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="isWelcome" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <input
                type="checkbox"
                id="isWelcome"
                name="isWelcome"
                checked={formData.isWelcome}
                onChange={handleInputChange}
                style={{ width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <span>Marcar como cupón de bienvenida</span>
            </label>
            <small className="form-help">
              Solo puede existir un cupón de bienvenida activo a la vez
            </small>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            onClick={handleCancel}
            className="cancel-button"
            disabled={saving}
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="save-button"
            disabled={saving || !formData.discount || !formData.expiringDate}
          >
            {saving ? 'Guardando...' : 'Actualizar Cupón'}
          </button>
        </div>
      </form>
    </div>
  );
}
