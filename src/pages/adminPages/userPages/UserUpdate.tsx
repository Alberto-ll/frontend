import { useEffect, useState } from "react";
import { useParams, useNavigate, useOutletContext } from "react-router";
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { categoryService, userService } from '../../../services';

import type { User } from '../../../types/userType';
import type { Category } from '../../../types/categoryType';
import '../../../static/css/adminUi.css';

const UserUpdate = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();

  const [user, setUser] = useState<User | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estados para el formulario
  const [formData, setFormData] = useState({
    name: '',
    surname: '',
    email: '',
    phoneNumber: '',
    categoryId: ''
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Cargar en paralelo usando Promise.all
        const [categoryResponseData, userResponseData] = await Promise.all([
          categoryService.getAll(),
          userService.findOne(id!)
        ]);

        let categoriesArray: Category[] = [];

        if (Array.isArray(categoryResponseData)) {
          categoriesArray = categoryResponseData as unknown as Category[];
        }

        setCategories(categoriesArray);

        const user = userResponseData as unknown as User;

        setUser(user);

        let currentCategoryId = '';

        if (user.category && user.category.id) {
          currentCategoryId = String(user.category.id);
        }

        // Establecer form data
        setFormData({
          name: user.name || '',
          surname: user.surname || '',
          email: user.email || '',
          phoneNumber: user.phoneNumber || '',
          categoryId: currentCategoryId
        });

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al cargar datos');
        setCategories([]);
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
        surname: formData.surname.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim() || undefined,
        categoryId: formData.categoryId ? parseInt(formData.categoryId) : undefined
      };

      await userService.update(id!, updateData);

      showNotification('Usuario actualizado con éxito', 'success');
      navigate(`/admin/users/detail/${id}`);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar usuario');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigate(`/admin/users/detail/${id}`);
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title={user ? `Actualizar Usuario: ${user.name} ${user.surname}` : 'Actualizar Usuario'}
        subtitle="Modificá los datos de la cuenta y guardá los cambios."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Usuarios', to: '/admin/users/getAll' },
          { label: 'Editar' },
        ]}
      />

      {error && <ErrorBanner title="No se pudo completar la operación" message={error} />}

      {loading ? (
        <LoadingSkeleton rows={5} label="Cargando usuario" />
      ) : (
        <>
          {user?.category && (
            <div className="admin-form-preview">
              <h3>Información actual</h3>
              <dl className="admin-info-list">
                <div className="admin-info-row">
                  <dt>Nombre completo:</dt>
                  <dd>{user.name} {user.surname}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Email:</dt>
                  <dd>{user.email}</dd>
                </div>
                <div className="admin-info-row">
                  <dt>Categoría actual:</dt>
                  <dd>{user.category.description} ({user.category.usertype})</dd>
                </div>
              </dl>
            </div>
          )}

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
                  placeholder="ejemplo@correo.com"
                />
              </div>

              <div className="admin-form-group">
                <label htmlFor="phoneNumber" className="admin-form-label">Teléfono (opcional)</label>
                <input
                  type="tel"
                  id="phoneNumber"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleInputChange}
                  className="admin-input"
                  placeholder="+54 11 1234-5678"
                />
              </div>

              <div className="admin-form-group admin-form-group--full">
                <label htmlFor="categoryId" className="admin-form-label">Categoría del Usuario</label>
                <select
                  id="categoryId"
                  name="categoryId"
                  value={formData.categoryId}
                  onChange={handleInputChange}
                  className="admin-select"
                >
                  <option value="">Cambiar a: Sin categoría</option>
                  {Array.isArray(categories) && categories.length > 0 ? (
                    categories.map(category => (
                      <option key={category.id} value={category.id}>
                        Cambiar a: {category.description} ({category.usertype})
                      </option>
                    ))
                  ) : (
                    <option value="" disabled>
                      {categories.length === 0 ? 'No hay categorías disponibles' : 'Cargando categorías...'}
                    </option>
                  )}
                </select>
                <small className="admin-form-help">
                  Seleccione una nueva categoría si desea cambiarla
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
                disabled={saving || !formData.name.trim() || !formData.surname.trim() || !formData.email.trim()}
              >
                {saving ? 'Actualizando...' : 'Actualizar Usuario'}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
};

export default UserUpdate;
