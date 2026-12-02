import { useCallback, useEffect, useState } from "react";
import type { Pitch } from "../../../types/pitchType";
import { useNavigate, useOutletContext } from "react-router";
import { FaStar, FaTimes } from "react-icons/fa";
import type { BusinessData } from "../../../types/businessType";
import AdminPageHeader from "../../../components/admin/AdminPageHeader";
import { errorHandler } from "../../../utils/errorHandler";
import { formatDateInTZ } from "../../../utils/format";
import { pitchService, businessService } from "../../../services";
import "../../../static/css/adminUi.css";

export default function PitchAdd() {
  const [data, setData] = useState<Pitch | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [businesses, setBusinesses] = useState<BusinessData[]>([]);

  const { showNotification } = useOutletContext<{
    showNotification: (
      m: string,
      t: "success" | "error" | "warning" | "info",
    ) => void;
  }>();
  const navigate = useNavigate();

  // Opciones válidas para el tamaño
  const sizeOptions = [
    { value: "5v5", label: "Fut 5" },
    { value: "7v7", label: "Fut 7" },
    { value: "11v11", label: "Fut 11" },
  ];

  const groundTypeOptions = [
    { value: "césped natural", label: "Césped Natural" },
    { value: "césped sintético", label: "Césped Sintético" },
    { value: "cemento", label: "Cemento" },
    { value: "arcilla", label: "Arcilla" },
  ];

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        showNotification(
          "Por favor, selecciona un archivo de imagen válido",
          "error",
        );
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        showNotification("La imagen no debe superar los 5MB", "error");
        return;
      }

      setImageFile(file);

      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const add = async (pitchData: FormData) => {
    try {
      setLoading(true);

      const json = (await pitchService.add(pitchData)) as Pitch;
      setData(json);
      showNotification("Cancha creada con éxito", "success");
      navigate("/admin/pitchs/getAll");
    } catch (error) {
      showNotification(errorHandler(error), "error");
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    // Validar que se haya seleccionado un tamaño válido
    const selectedSize = formData.get("size") as string;
    if (!sizeOptions.some((option) => option.value === selectedSize)) {
      showNotification("Por favor, selecciona un tamaño válido", "error");
      return;
    }

    // Validar que se haya seleccionado un tipo de suelo válido
    const selectedGroundType = formData.get("groundType") as string;
    if (
      !groundTypeOptions.some((option) => option.value === selectedGroundType)
    ) {
      showNotification(
        "Por favor, selecciona un tipo de suelo válido",
        "error",
      );
      return;
    }

    // Crear FormData
    const pitchData = new FormData();

    // Agregar campos individualmente
    pitchData.append("business", formData.get("business") as string);
    pitchData.append("rating", formData.get("rating") as string);
    // Normalizar price a float con 2 decimales para backend
    const rawPrice = formData.get("price");
    const parsedPrice = parseFloat(String(rawPrice));
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      showNotification("Precio inválido", "error");
      setLoading(false);
      return;
    }
    pitchData.append("price", parsedPrice.toFixed(2));
    pitchData.append("size", selectedSize);
    pitchData.append("groundType", selectedGroundType);
    pitchData.append("roof", formData.get("roof") ? "true" : "false");

    // Agregar la imagen si existe
    if (imageFile) {
      pitchData.append("image", imageFile);
    }

    add(pitchData);
  };

  const fetchBusinesses = useCallback(async () => {
    try {
      const json = await businessService.findAll();
      setBusinesses(json);
    } catch (error) {
      showNotification(errorHandler(error), "error");
      return [];
    }
  }, [showNotification]);
  useEffect(() => {
    fetchBusinesses();
  }, [fetchBusinesses]);
  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    const fileInput = document.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement;
    if (fileInput) {
      fileInput.value = "";
    }
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        title="Crear Cancha"
        subtitle="Registrá una nueva cancha y asignala a un negocio."
        breadcrumbs={[
          { label: 'Dashboard', to: '/admin' },
          { label: 'Canchas', to: '/admin/pitches/getAll' },
          { label: 'Crear' },
        ]}
      />

      <form
        onSubmit={handleSubmit}
        className="admin-form"
        encType="multipart/form-data"
      >
        <div className="admin-form-grid">
          <div className="admin-form-group">
            <label htmlFor="business" className="admin-form-label">Negocio asociado</label>
            <select id="business" name="business" required className="admin-select">
              <option value="">Selecciona un negocio</option>
              {businesses.map((business) => (
                <option key={business.id} value={business.id}>
                  {business.businessName} (ID: {business.id})
                </option>
              ))}
            </select>
          </div>

          <div className="admin-form-group">
            <label htmlFor="rating" className="admin-form-label">Rating</label>
            <input
              id="rating"
              name="rating"
              type="number"
              min="1"
              max="5"
              required
              className="admin-input"
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="price" className="admin-form-label">Precio</label>
            <input
              id="price"
              name="price"
              type="number"
              step="0.01"
              required
              className="admin-input"
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="size" className="admin-form-label">Tamaño de cancha</label>
            <select id="size" name="size" required className="admin-select">
              <option value="">Selecciona un tamaño</option>
              {sizeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-form-group">
            <label htmlFor="groundType" className="admin-form-label">Tipo de suelo</label>
            <select id="groundType" name="groundType" required className="admin-select">
              <option value="">Selecciona un tipo de suelo</option>
              {groundTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-form-group">
            <span className="admin-form-label">Techado</span>
            <label className="admin-checkbox">
              <input type="checkbox" name="roof" />
              <span>Techo</span>
            </label>
          </div>

          <div className="admin-form-group admin-form-group--full">
            <label htmlFor="image" className="admin-form-label">Imagen de la cancha</label>
            <input
              id="image"
              type="file"
              name="image"
              accept="image/*"
              onChange={handleImageChange}
              className="admin-input"
            />
            <small className="admin-form-help">
              Formatos aceptados: JPG, PNG, WEBP. Máximo 5MB
            </small>

            {imagePreview && (
              <div className="admin-image-preview">
                <p className="admin-form-help">Vista previa</p>
                <div className="admin-image-preview__frame">
                  <img src={imagePreview} alt="Vista previa de la cancha" />
                  <button
                    type="button"
                    onClick={removeImage}
                    className="admin-image-preview__remove"
                    aria-label="Quitar imagen"
                    title="Quitar imagen"
                  >
                    <FaTimes />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="admin-form-actions">
          <button type="submit" className="admin-btn admin-btn--primary" disabled={loading}>
            {loading ? "Creando..." : "Crear Cancha"}
          </button>
        </div>
      </form>

      {(loading || data) && (
        <div>
          {loading && <p className="admin-loading">Creando cancha...</p>}
          {data && (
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
                    <th scope="col">Creado</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{data.id}</td>
                    <td>
                      {typeof data.business === "object"
                        ? data.business?.id
                        : data.business}
                    </td>
                    <td>
                      <span className="admin-rating">
                        {Array.from({ length: Math.floor(data.rating) }, (_, index) => (
                          <FaStar key={index} aria-hidden="true" />
                        ))}
                        <span className="admin-rating__value">({data.rating})</span>
                      </span>
                    </td>
                    <td>${data.price}</td>
                    <td>{data.size}</td>
                    <td>{data.groundType}</td>
                    <td>{data.roof ? "Techado" : "Sin techo"}</td>
                    <td>
                      {data.imageUrl ? (
                        <img src={data.imageUrl} alt="Cancha" className="admin-thumb" />
                      ) : (
                        "Sin imagen"
                      )}
                    </td>
                    <td>{formatDateInTZ(data.createdAt)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
