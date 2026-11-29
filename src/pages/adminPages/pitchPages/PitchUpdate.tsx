import { useCallback, useEffect, useRef, useState } from 'react';
import type { Pitch } from '../../../types/pitchType';
import { useNavigate, useOutletContext, useParams } from 'react-router';
import { FaStar } from 'react-icons/fa';
import AdminPageHeader from '../../../components/admin/AdminPageHeader';
import ErrorBanner from '../../../components/admin/ErrorBanner';
import LoadingSkeleton from '../../../components/admin/LoadingSkeleton';
import { errorHandler } from '../../../utils/errorHandler';
import { pitchService } from '../../../services';
import '../../../static/css/adminUi.css';

const StarList = ({ rating }: { rating?: number }) => (
    <span className="admin-rating" title={`${rating ?? 0} de 5`}>
        {Array.from({ length: Math.max(0, Math.floor(rating || 0)) }, (_, index) => (
            <FaStar key={index} aria-hidden="true" />
        ))}
        <span className="admin-rating__value">({rating ?? 0})</span>
    </span>
);

export default function PitchUpdate() {
    const [data, setData] = useState<Pitch | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [currentPitch, setCurrentPitch] = useState<Pitch | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        id: '',
        rating: '',
        price: '',
        size: '',
        groundType: '',
        roof: false,
    });
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const { id: routeId } = useParams<{ id?: string }>();

    const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();
    const showNotificationRef = useRef(showNotification);
    showNotificationRef.current = showNotification;
    const navigate = useNavigate();

    const applyPitch = useCallback((json: Pitch, fallbackId?: string) => {
        setCurrentPitch(json);
        setFormData({
            id: String(json.id ?? fallbackId ?? ''),
            rating: json.rating !== undefined && json.rating !== null ? String(json.rating) : '',
            price: json.price !== undefined && json.price !== null ? String(json.price) : '',
            size: json.size ?? '',
            groundType: json.groundType ?? '',
            roof: Boolean(json.roof),
        });
        setImagePreview(json.imageUrl ?? null);
    }, []);

    const loadPitchById = useCallback(async (pitchId: string) => {
        if (!pitchId) {
            setError('Debes indicar un ID de cancha');
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);
            const json = await pitchService.getOne(pitchId);
            applyPitch(json, pitchId);
        } catch (error) {
            setCurrentPitch(null);
            setError(errorHandler(error));
            showNotificationRef.current(errorHandler(error), 'error');
        } finally {
            setLoading(false);
        }
    }, [applyPitch]);

    useEffect(() => {
        if (routeId) {
            loadPitchById(routeId);
            return;
        }

        setLoading(false);
    }, [routeId, loadPitchById]);

    const update = async (pitch: Partial<Pitch> & { id: number }, selectedImage?: File | null) => {
        try {
            setLoading(true)

            const payload = new FormData();

            if (pitch.rating !== undefined && pitch.rating > 0) {
                payload.append('rating', String(pitch.rating));
            }
            if (pitch.price !== undefined && pitch.price > 0) {
                payload.append('price', String(pitch.price));
            }
            if (pitch.size !== undefined && pitch.size.trim() !== '') {
                payload.append('size', pitch.size.trim());
            }
            if (pitch.groundType !== undefined && pitch.groundType.trim() !== '') {
                payload.append('groundType', pitch.groundType.trim());
            }
            if (pitch.roof !== undefined) {
                payload.append('roof', String(pitch.roof));
            }
            if (selectedImage) {
                payload.append('image', selectedImage);
            }

            const json = await pitchService.update(pitch.id, payload);
            setData(json)
            showNotification('Cancha actualizada con éxito!', 'success')
            navigate('/admin/pitchs/getAll')
        } catch (error) {
            showNotification(errorHandler(error), 'error');
        } finally {
            setLoading(false)
        }
    }

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const pitchId = Number(routeId ?? formData.id);
        if (!pitchId || isNaN(pitchId)) {
            showNotification('El ID de cancha debe ser un número válido', 'error');
            return;
        }
        const pitch: Partial<Pitch> & { id: number } = {
            id: pitchId
        };
        const ratingValue = formData.rating;
        if (ratingValue && ratingValue.trim() !== '') {
            const rating = Number(ratingValue);
            if (!isNaN(rating) && rating >= 1 && rating <= 5) {
                pitch.rating = rating;
            } else {
                showNotification('El rating debe ser un número entre 1 y 5', 'error');
                return;
            }
        }

        const priceValue = formData.price;
        if (priceValue && priceValue.trim() !== '') {
            const price = Number(priceValue);
            if (!isNaN(price) && price > 0) {
                pitch.price = price;
            } else {
                showNotification('El precio debe ser un número mayor a 0', 'error');
                return;
            }
        }

        const sizeValue = formData.size;
        if (sizeValue && sizeValue.trim() !== '') {
            pitch.size = sizeValue.trim();
        }

        const groundTypeValue = formData.groundType;
        if (groundTypeValue && groundTypeValue.trim() !== '') {
            pitch.groundType = groundTypeValue.trim();
        }

        pitch.roof = formData.roof;

        const imageValue = (e.currentTarget.elements.namedItem('image') as HTMLInputElement | null)?.files?.[0] ?? null;
        const selectedImage = imageValue instanceof File && imageValue.size > 0 ? imageValue : null;

        // Verificar que al menos un campo se va a actualizar
        const { id: _id, ...fieldsToUpdate } = pitch;
        void _id;
        if (Object.keys(fieldsToUpdate).length === 0) {
            showNotification('Debe completar al menos un campo para actualizar', 'warning');
            return;
        }

        update(pitch, selectedImage);
    };

    const handleLoadById = async () => {
        const pitchId = formData.id.trim();
        await loadPitchById(pitchId);
    };

    return (
        <div className="admin-page">
            <AdminPageHeader
                title={currentPitch ? `Actualizar Cancha #${currentPitch.id}` : 'Actualizar Cancha'}
                subtitle="Modificá los datos, la imagen y las características de la cancha."
                breadcrumbs={[
                    { label: 'Dashboard', to: '/admin' },
                    { label: 'Canchas', to: '/admin/pitches/getAll' },
                    { label: 'Editar' },
                ]}
            />

            {!routeId && (
                <div className="admin-form">
                    <div className="admin-form-group">
                        <label htmlFor="pitchId" className="admin-form-label">ID de cancha para cargar</label>
                        <div className="admin-form-inline">
                            <input
                                id="pitchId"
                                type="number"
                                value={formData.id}
                                onChange={(event) => setFormData((prev) => ({ ...prev, id: event.target.value }))}
                                min="1"
                                placeholder="Ingrese el ID de la cancha"
                                className="admin-input"
                            />
                            <button type="button" className="admin-btn admin-btn--primary" onClick={handleLoadById} disabled={loading}>
                                Cargar cancha
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {routeId && loading && !currentPitch && (
                <LoadingSkeleton rows={3} label="Cargando cancha" />
            )}

            {error && !currentPitch && (
                <ErrorBanner message={error} />
            )}

            {currentPitch && (
                <div className="admin-table-wrapper">
                    <table className="admin-data-table">
                        <thead>
                            <tr>
                                <th scope="col">ID</th>
                                <th scope="col">Business</th>
                                <th scope="col">Rating</th>
                                <th scope="col">Precio</th>
                                <th scope="col">Tamaño</th>
                                <th scope="col">Suelo</th>
                                <th scope="col">Techo</th>
                                <th scope="col">Imagen</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td>{currentPitch.id}</td>
                                <td>{typeof currentPitch.business === 'object' ? currentPitch.business?.id : currentPitch.business ?? '-'}</td>
                                <td><StarList rating={currentPitch.rating} /></td>
                                <td>${currentPitch.price?.toLocaleString?.() ?? currentPitch.price}</td>
                                <td>
                                    {currentPitch.size === '5v5' && '5v5 (20x40m)'}
                                    {currentPitch.size === '7v7' && '7v7 (40x60m)'}
                                    {currentPitch.size === '11v11' && '11v11 (90x120m)'}
                                    {!['5v5', '7v7', '11v11'].includes(currentPitch.size) && currentPitch.size}
                                </td>
                                <td>{currentPitch.groundType}</td>
                                <td>{currentPitch.roof ? 'Con techo' : 'Sin techo'}</td>
                                <td>
                                    {currentPitch.imageUrl ? (
                                        <img
                                            src={currentPitch.imageUrl}
                                            alt={`Cancha ${currentPitch.id}`}
                                            className="admin-thumb"
                                        />
                                    ) : (
                                        'Sin imagen'
                                    )}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            <form onSubmit={handleSubmit} className="admin-form">
                <input type="hidden" name="id" value={formData.id} />

                {currentPitch && (
                    <p className="admin-form-help">Editando cancha ID {currentPitch.id}</p>
                )}

                <div className="admin-form-grid">
                    <div className="admin-form-group">
                        <label htmlFor="rating" className="admin-form-label">Rating (1-5)</label>
                        <input
                            id="rating"
                            type="number"
                            min="1"
                            max="5"
                            step="0.1"
                            placeholder="Opcional - Rating de 1 a 5"
                            value={formData.rating}
                            onChange={(event) => setFormData((prev) => ({ ...prev, rating: event.target.value }))}
                            className="admin-input"
                        />
                    </div>

                    <div className="admin-form-group">
                        <label htmlFor="price" className="admin-form-label">Precio ($)</label>
                        <input
                            id="price"
                            type="number"
                            min="0"
                            step="0.01"
                            placeholder="Opcional - Precio por hora"
                            value={formData.price}
                            onChange={(event) => setFormData((prev) => ({ ...prev, price: event.target.value }))}
                            className="admin-input"
                        />
                    </div>

                    <div className="admin-form-group">
                        <label htmlFor="size" className="admin-form-label">Tamaño</label>
                        <select
                            id="size"
                            value={formData.size}
                            onChange={(event) => setFormData((prev) => ({ ...prev, size: event.target.value }))}
                            className="admin-select"
                        >
                            <option value="">Seleccionar tamaño (opcional)</option>
                            {/* Tamaños específicos para fútbol */}
                            <option value="5v5">5v5 (Fútbol 5) - 20x40m</option>
                            <option value="7v7">7v7 (Fútbol 7) - 40x60m</option>
                            <option value="11v11">11v11 (Fútbol 11) - 90x120m</option>
                        </select>
                        <small className="admin-form-help">
                            5v5: 20x40m | 7v7: 40x60m | 11v11: 90x120m
                        </small>
                    </div>

                    <div className="admin-form-group">
                        <label htmlFor="groundType" className="admin-form-label">Tipo de suelo</label>
                        <select
                            id="groundType"
                            value={formData.groundType}
                            onChange={(event) => setFormData((prev) => ({ ...prev, groundType: event.target.value }))}
                            className="admin-select"
                        >
                            <option value="">Seleccionar tipo (opcional)</option>
                            <option value="césped natural">Césped natural</option>
                            <option value="césped sintético">Césped sintético</option>
                            <option value="cemento">Cemento</option>
                            <option value="arcilla">Arcilla</option>
                        </select>
                    </div>

                    <div className="admin-form-group">
                        <span className="admin-form-label">Techado</span>
                        <label className="admin-checkbox">
                            <input
                                type="checkbox"
                                checked={formData.roof}
                                onChange={(event) => setFormData((prev) => ({ ...prev, roof: event.target.checked }))}
                            />
                            <span>Tiene techo</span>
                        </label>
                    </div>

                    <div className="admin-form-group admin-form-group--full">
                        <label htmlFor="image" className="admin-form-label">Imagen de la cancha</label>
                        <input
                            id="image"
                            type="file"
                            name="image"
                            accept="image/*"
                            className="admin-input"
                            onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                if (!file) {
                                    setImagePreview(currentPitch?.imageUrl ?? null);
                                    return;
                                }

                                if (!file.type.startsWith('image/')) {
                                    showNotification('Por favor, selecciona un archivo de imagen válido', 'error');
                                    return;
                                }

                                const reader = new FileReader();
                                reader.onload = (event) => {
                                    setImagePreview(event.target?.result as string);
                                };
                                reader.readAsDataURL(file);
                            }}
                        />
                        <small className="admin-form-help">Formatos aceptados: JPG, PNG, WEBP. Máximo 5MB</small>

                        {imagePreview || currentPitch?.imageUrl ? (
                            <div className="admin-image-preview">
                                <p className="admin-form-help">Vista previa</p>
                                <div className="admin-image-preview__frame">
                                    <img
                                        src={imagePreview ?? currentPitch?.imageUrl}
                                        alt="Vista previa de la cancha"
                                    />
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                <div className="admin-form-actions">
                    <button type="submit" className="admin-btn admin-btn--primary" disabled={loading}>
                        {loading ? 'Actualizando...' : 'Actualizar'}
                    </button>
                </div>
            </form>

            {loading && (
                <p className="admin-loading">Actualizando cancha...</p>
            )}

            {data && (
                <div>
                    <h2 className="admin-section-title">Cancha actualizada exitosamente</h2>
                    <div className="admin-table-wrapper">
                        <table className="admin-data-table">
                            <thead>
                                <tr>
                                    <th scope="col">ID</th>
                                    <th scope="col">ID de negocio asociado</th>
                                    <th scope="col">Rating</th>
                                    <th scope="col">Precio</th>
                                    <th scope="col">Tamaño</th>
                                    <th scope="col">Tipo de suelo</th>
                                    <th scope="col">Techo</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>{data.id}</td>
                                    <td>{typeof data.business === 'object' ? data.business?.id : data.business ?? '-'}</td>
                                    <td><StarList rating={data.rating} /></td>
                                    <td>${data.price.toLocaleString()}</td>
                                    <td>
                                        {data.size === '5v5' && '5v5 (20x40m)'}
                                        {data.size === '7v7' && '7v7 (40x60m)'}
                                        {data.size === '11v11' && '11v11 (90x120m)'}
                                        {!['5v5', '7v7', '11v11'].includes(data.size) && data.size}
                                    </td>
                                    <td>{data.groundType}</td>
                                    <td>{data.roof ? 'Con techo' : 'Sin techo'}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}
