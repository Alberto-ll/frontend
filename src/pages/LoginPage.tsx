import '../static/css/loginPage.css'
import { useRef, useState } from 'react';
import type { UserData } from '../types/userData';
import Toast from '../components/Toast';
import LoadingOverlay from '../components/common/LoadingOverlay';
import { errorHandler } from '../utils/errorHandler';
import { authService } from '../services';
import { saveAuthSession } from '../services/authSession';
import { safeRedirect } from '../utils/safeRedirect';
import { useNavigate, useSearchParams } from 'react-router';


export function LoginPage(){
    const [loginPage, changePage] = useState<boolean>(true);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    
    const [showToast, setShowToast] = useState(false);
    const [toastMessage, setToastMessage] = useState('');
    const [toastType, setToastType] = useState<'success' | 'error' | 'warning' | 'info'>('success');
    const [isSubmitting, setIsSubmitting] = useState(false);
    // Ref para bloquear submits concurrentes antes de que el estado se actualice
    const isSubmittingRef = useRef(false);

    // FUNCIÓN PARA MOSTRAR TOAST
    const showNotification = (message: string, type: 'success' | 'error' | 'warning' | 'info') => {
        setToastMessage(message);
        setToastType(type);
        setShowToast(true);
    };

    // FUNCIÓN PARA CERRAR TOAST
    const closeToast = () => {
        setShowToast(false);
    };

    async function completeLogin(user:UserData){
        const session = await authService.login(user)
        saveAuthSession(session)
        const redirectTo = safeRedirect(searchParams.get('redirect'));
        navigate(redirectTo, { replace: true });
    }

    async function login(user:UserData){
        if (isSubmittingRef.current) return;
        isSubmittingRef.current = true;
        setIsSubmitting(true);
        try{
            await completeLogin(user)
        }catch(err:unknown){
            showNotification(errorHandler(err),'error');
        }finally{
            isSubmittingRef.current = false;
            setIsSubmitting(false);
        }
    }

    async function register(user:UserData){
        if (isSubmittingRef.current) return;
        isSubmittingRef.current = true;
        setIsSubmitting(true);
        try{
            await authService.register(user as Parameters<typeof authService.register>[0])
            alert('Usuario creado con éxito')
            await completeLogin(user)
        }catch(err:unknown){
            showNotification(errorHandler(err), 'error');
        }finally{
            isSubmittingRef.current = false;
            setIsSubmitting(false);
        }
    }

    const handleLoginSubmit = (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            if (isSubmitting) return;
            const formData = new FormData(e.currentTarget);
            const user:UserData = {
                email:String(formData.get("mail")),
                password:String(formData.get("pass")),
            }
            if(user) {
                login(user);
            }
          };

    const handleRegisterSubmit = (e: React.FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            if (isSubmitting) return;
            const formData = new FormData(e.currentTarget);
            const user:UserData = {
                email:String(formData.get("mail")),
                password:String(formData.get("pass")),
                name:String(formData.get("name")),
                surname:String(formData.get("surname")),
                phoneNumber:String(formData.get("phone")) || undefined,
                category:'user' // por defecto, el register hace un usuario de tipo user
            }
            if(user) {
                register(user);
            }
          };

    const handleChangePage = () => {
        changePage(!loginPage);
    }

    return (
        <>
        {loginPage && <div className='logBody'>
        <form className="logForm" onSubmit={handleLoginSubmit}>
            <header className="logContainerHeader">
                <h1 className="logContainerHeaderText">Iniciar sesión</h1>
            </header>
            <section className="logInputs">
                <div className="logInput">
                    <input type="email" required placeholder=' ' id="mail" name="mail"/>
                    <label htmlFor='mail'>@ Correo electrónico</label>
                </div>
                <div className="logInput">
                    <input type="password" required placeholder=' ' id="pass" name='pass'/>
                    <label htmlFor="pass">🔐 Contraseña</label>
                </div>
                <div className='otherMsgs'>
                    <span className='otherMsg'>¿Has olvidado tu contraseña?</span>
                    <span className='otherMsg' onClick={handleChangePage}>¿Desea registrarse?</span>
                </div>
            </section>
            <aside className="logSubmitContainer">
                <input type="submit" className="logSubmit" value="Iniciar sesión" disabled={isSubmitting} />
            </aside>
        </form>
        </div>}
            {!loginPage && <div className='logBody'>
            <form className="logForm" onSubmit={handleRegisterSubmit}>
            <header className="logContainerHeader">
                <h1 className="logContainerHeaderText">Registrar usuario</h1>
            </header>
            <section className="logInputs">
                <div className="logInput">
                    <input type="email" required placeholder=' ' id="mail" name="mail"/>
                    <label htmlFor='mail'>@ Correo electrónico*</label>
                </div>
                <div className="logInput">
                    <input type="password" required placeholder=' ' id="pass" name='pass'/>
                    <label htmlFor="pass">🔐 Contraseña*</label>
                </div>
                <div className="logInput">
                    <input type="text" required placeholder=' ' id="name" name='name'/>
                    <label htmlFor="name">👤 Nombre*</label>
                </div>
                <div className="logInput">
                    <input type="text" required placeholder=' ' id="surname" name='surname'/>
                    <label htmlFor="surname">🫂 Apellido*</label>
                </div>
                <div className="logInput">
                    <input type="tel" placeholder=' ' id="phone" name='phone'/>
                    <label htmlFor="phone">🫂 Teléfono</label>
                </div>
                <div className='otherMsgs'>
                    <span className='otherMsg' onClick={handleChangePage}>¿Desea iniciar sesión?</span>
                    <span className='otherMsg'>*Campo obligatorio</span>
                </div>
            </section>
            <aside className="logSubmitContainer">
                <input type="submit" className="logSubmit" value="Registrarse" disabled={isSubmitting} />
            </aside>
        </form>
        </div>}
        <LoadingOverlay
            visible={isSubmitting}
            message={loginPage ? 'Ingresando...' : 'Creando cuenta...'}
        />
        <Toast
        message={toastMessage}
        type={toastType}
        isVisible={showToast}
        onClose={closeToast}
        duration={4000}
      />
        </>
    )
}