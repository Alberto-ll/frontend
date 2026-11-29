import { useEffect, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { categoryService, userService } from '../../../services';
import type { Category } from '../../../types/categoryType';
import type { User } from '../../../types/userType';
import '../../../static/css/adminUi.css';

const UserCreate = () => {
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el formulario - con valores iniciales vacíos
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    email: '',
    phoneNumber: '',
    categoryId: '',
    password: ''
  });

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        setLoading(true);
        setError(null);

        const categoriesData = await categoryService.getAll();
        setCategories(Array.isArray(categoriesData) ? categoriesData as unknown as Category[] : []);

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar categorías');
        setCategories([]);
      } finally {
        setLoading(false);
      }
    };

    fetchCategories();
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
      if (!formData.name.trim()) {
        throw new Error('El nombre es obligatorio');
      }

      if (!formData.surname.trim()) {
        throw new Error('El apellido es obligatorio');
      }

      if (!formData.email.trim()) {
        throw new Error('El email es obligatorio');
      }

      if (!formData.password.trim()) {
        throw new Error('La contraseña es obligatoria');
      }

      if (formData.password.trim().length < 6) {
        throw new Error('La contraseña debe tener al menos 6 caracteres');
      }

      // Preparar datos para enviar
      const createData: Omit<Partial<User>, 'category'> & { password?: string; category?: number } = {
        name: formData.name.trim(),
        surname: formData.surname.trim(),
        email: formData.email.trim(),
        password: formData.password.trim(),
      };

      if (formData.phoneNumber.trim()) {
        createData.phoneNumber = formData.phoneNumber.trim();
      }
      // Incluir categoryId solo si se seleccionó una categoría válida
      if (formData.categoryId && !isNaN(parseInt(formData.categoryId))) {
        createData.category = parseInt(formData.categoryId);
      }
      await userService.add(createData);

      showNotification('Usuario creado con éxito', 'success');
      navigate('/admin/users/getAll');

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear usuario');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate('/admin/users/getAll');
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Crear Nuevo Usuario"
        subtitle="Completá los datos para dar de alta una cuenta en la plataforma."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Usuarios', to: '/admin/users/getAll' },
          { label: 'Crear' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={3} label="Cargando categorías" />
      ) : (
        <form onSubmit={handleSubmit} className="admin-form">
          <div className="admin-form-grid">
            <div className="admin-form-group">
              <label htmlFor="name" className="admin-form-label">Nombre</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
                className="admin-input"
                placeholder="Ingrese el nombre"
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="surname" className="admin-form-label">Apellido</label>
              <input
                type="text"
                id="surname"
                name="surname"
                value={formData.surname}
                onChange={handleInputChange}
                required
                className="admin-input"
                placeholder="Ingrese el apellido"
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="email" className="admin-form-label">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
                className="admin-input"
                placeholder="usuario@ejemplo.com"
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="phoneNumber" className="admin-form-label">Teléfono</label>
              <input
                type="tel"
                id="phoneNumber"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={handleInputChange}
                className="admin-input"
                placeholder="Ingrese el teléfono (opcional)"
              />
            </div>

            <div className="admin-form-group">
              <label htmlFor="categoryId" className="admin-form-label">Categoría</label>
              <select
                id="categoryId"
                name="categoryId"
                value={formData.categoryId}
                onChange={handleInputChange}
                className="admin-select"
              >
                <option value="">Seleccione una categoría (opcional)</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.usertype || category.description}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <small className="admin-form-help">
                  Las categorías no están disponibles, se puede crear el usuario sin categoría
                </small>
              )}
            </div>

            <div className="admin-form-group">
              <label htmlFor="password" className="admin-form-label">Contraseña</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
                className="admin-input"
                placeholder="Ingrese la contraseña"
                minLength={6}
              />
              <small className="admin-form-help">Mínimo 6 caracteres</small>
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
              disabled={saving}
            >
              {saving ? 'Creando...' : 'Crear Usuario'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default UserCreate;
