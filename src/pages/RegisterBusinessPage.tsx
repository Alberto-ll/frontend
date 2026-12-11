import '../static/css/registerBusiness.css'
import type { BusinessData, ScheduleItem } from '../types/businessType';
import { Navigate, useOutletContext, useNavigate } from 'react-router';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { userService, localityService, businessService } from '../services';
import { errorHandler } from '../utils/errorHandler';
import { ScheduleEditor } from '../components/ScheduleEditor';
import type { Locality } from '../types/localityType';
import { FaStore, FaMapMarkerAlt, FaCity, FaPercent, FaPaperPlane, FaTimes, FaInfoCircle } from 'react-icons/fa';

export function RegisterBusinessPage(){
    const [localidad, setLocalidad] = useState("")
    const [hasBusiness, setHasBusiness] = useState(false)
    const hasShownNotification = useRef(false);
    const [schedule, setSchedule] = useState<ScheduleItem[]>([
        { day: 1, open: null, close: null },
        { day: 2, open: null, close: null },
        { day: 3, open: null, close: null },
        { day: 4, open: null, close: null },
        { day: 5, open: null, close: null },
        { day: 6, open: null, close: null },
        { day: 7, open: null, close: null },
    ]);
    const handleLocalityChange = (e:React.ChangeEvent<HTMLSelectElement>) => {
        setLocalidad(e.target.value);
     };

    const [loading, setLoading] = useState<boolean>(false);
    const [localities, setLocalities] = useState<Locality[]>([]);

    const { showNotification } = useOutletContext<{ showNotification: (m: string, t: 'success' | 'error' | 'warning' | 'info') => void }>();
    const navigate = useNavigate();
    const { userData, isLoading } = useAuth();

    useEffect(() => {
        const hasBusinessCheck = userData?.category === "business_owner";
        if (hasBusinessCheck && !hasShownNotification.current) {
            showNotification("Usted ya tiene un negocio en su nombre", 'warning');
            hasShownNotification.current = true;
        }
    }, [userData, showNotification]);

    useEffect(() => {
        const previousBusiness = async () =>{
        try{
            setLoading(true)
            if (!userData?.id) return;
            const responseData = await userService.hasBusiness(userData.id);
            setHasBusiness(responseData.hasBusiness);
        }catch(error){
            showNotification('Error: ' + errorHandler(error), 'error')
            setLoading(false)
        }finally{
            setLoading(false)
        }
      }
      previousBusiness();
        const fetchLocalities = async () => {
          try {
            setLoading(true);
            const localityData = await localityService.getAll() as Locality[];
            setLocalities(localityData);
          } catch (err) {
            showNotification("Error al cargar localidades: " + errorHandler(err), "error")
          } finally {
            setLoading(false);
          }
        };
    
        fetchLocalities();
      }, [showNotification, userData]);

    if (isLoading) {
        return <div>Cargando...</div>;
    }

    const ownerId = userData!.id;

    if (userData?.category === "business_owner") {
        return <Navigate to="/" replace />;
    }

    const create = async (business:BusinessData) =>{
        try{
            setLoading(true)
            await businessService.add(business as unknown as Record<string, unknown>)
            showNotification('Formulario enviado con éxito', 'success')
            navigate('/')
        }catch(error){
            showNotification('Error: ' + errorHandler(error), 'error')
            setLoading(false)
        }finally{
            setLoading(false)
        }
    }

    const handleRegisterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const locId = localities.find(loc => loc.name === String(formData.get("businessLocality")))?.id;
                if(locId){
                const business:BusinessData = {
                    address:String(formData.get("businessAdress")),
                    businessName:String(formData.get("businessName")),
                    reservationDepositPercentage:Number(formData.get("businessPercentage")),
                    averageRating:0,
                    locality:locId,
                    id:0,
                    owner:ownerId,
                    active:false,
                    schedule
                }
                if(business && !hasBusiness) {
                    create(business);
                }
                if(hasBusiness){
                  showNotification('Ya hay una solicitud de negocio a tu nombre', 'warning')
                }
              }
        };

    return(
        <div className="registerMainContent">
            <header className="formHeader">
                <h1 className='formTitle'>Registrar negocio</h1>
                <p className="formSubtitle">Completá los datos de tu negocio deportivo para empezar a recibir reservas</p>
            </header>
            <form className='registerForm' onSubmit={handleRegisterSubmit}>
                {!loading && <div className="inputs">
                    <div className='input'>
                        <label htmlFor="businessName"><FaStore /> Nombre del negocio</label>
                        <input type='text' required id="businessName" name="businessName"/>
                    </div>
                    <div className='input'>
                        <label htmlFor='businessAdress'><FaMapMarkerAlt /> Dirección del negocio</label>
                        <input type='text' required id="businessAdress" name="businessAdress"/>
                    </div>
                    <div className="input">
                    <label htmlFor="businessLocality"><FaCity /> Localidad del negocio</label>
                    <select
                        required
                        id="businessLocality"
                        name="businessLocality"
                        onChange={handleLocalityChange}
                        value={localidad}>
                                <option value="">Selecciona una localidad</option>
                                {localities.length > 0 &&
                                localities.map((item, index) => (
                                    <option key={index} value={item.name}>{item.name}</option>
                                ))}
                            </select>
                    </div>
                    <div className='input'>
                        <label htmlFor="businessPercentage"><FaPercent /> Porcentaje de reserva/seña</label>
                        <input type='number' required id="businessPercentage" step="0.01" name="businessPercentage" max={0.5} />
                        <p className="helpText">
                            <FaInfoCircle />
                            <span>
                                Es el porcentaje del precio total que se cobra como seña al reservar.
                                Ingresá un valor entre 0 y 0.5 en formato decimal (ej: 0.20 = 20% del precio).
                                Define el monto anticipado que garantiza la reserva del cliente.
                            </span>
                        </p>
                    </div>
                    <div className='input'>
                        <ScheduleEditor value={schedule} onChange={setSchedule} />
                    </div>
                </div>}
                {loading && <div>Cargando...</div>}
                <div className="submit">
                    <button type="button" className="secondary"><FaTimes /> Cancelar</button>
                    <button type="submit" className="primary"><FaPaperPlane /> Enviar formulario</button>
                </div>
            </form>
        </div>
    )
}
