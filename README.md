# FútbolYa — Frontend

> Aplicación web para reserva de canchas de fútbol con pagos vía MercadoPago.

## Equipo

| Integrante | GitHub | Legajo |
|------------|--------|--------|
| Finelli, Constantino | [@ConstanFinelli](https://github.com/ConstanFinelli) | 52242 |
| Lier, Lautaro | [@Alberto-ll](https://github.com/Alberto-ll) | 51499 |

## Stack

React 19 · TypeScript · Vite 7 · React Router 7 · JWT · CSS

## Inicio Rápido

**Requisitos:** Node.js 20.19+ y npm.

1. Clonar el repositorio e ingresar al directorio:
   ```bash
   git clone https://github.com/Alberto-ll/frontend.git
   cd frontend
   ```
2. Instalar dependencias:
   ```bash
   npm install
   ```
3. Crear el archivo de entorno:
   ```bash
   cp .env.example .env
   ```
   Ver [Variables de Entorno](#variables-de-entorno).
4. Levantar el backend (ver [`backend/README.md`](../backend/README.md)).
5. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
6. Abrir [http://localhost:5173](http://localhost:5173).

## Variables de Entorno

Solo hay **1 variable crítica** y **2 opcionales** con default.

### Variable CRÍTICA

#### `VITE_API_URL`

- **OBLIGATORIA en producción.** Sin ella el frontend no funciona: las llamadas quedan relativas (`/api/...`) y fallan, porque en producción no existe el proxy de Vite que las redirija al backend.
- Debe ser la **URL completa del backend, sin barra final**.
- Se inyecta **en build-time** (Vite); cambiarla requiere rebuild/redeploy en el hosting.

```bash
# Ejemplo (backend deployado en Render)
VITE_API_URL=https://futbol-backend.onrender.com
```

En desarrollo puede quedar vacía (`VITE_API_URL=`): el proxy de Vite redirige `/api` → `http://localhost:3000` automáticamente.

### Variables OPCIONALES (con default)

| Variable | Default | Descripción |
|----------|---------|-------------|
| `VITE_TZ` | `America/Argentina/Buenos_Aires` | Zona horaria para presentar fechas. |
| `VITE_LOCALE` | `es-AR` | Locale para formatear fechas y números. |

Ambas tienen fallback en el código (`src/utils/config.ts`): si no se definen, se usan los valores por defecto de la tabla.

## Scripts

| Script | Descripción |
|--------|-------------|
| `npm run dev` | Servidor de desarrollo Vite ([http://localhost:5173](http://localhost:5173)) |
| `npm run build` | Compilar TypeScript + build de producción |
| `npm run preview` | Preview del build de producción |
| `npm run lint` | Linting con ESLint |

## Estructura del Proyecto

```
frontend/
├── src/
│   ├── main.tsx                 # Entry point
│   ├── components/              # Componentes reutilizables
│   │   ├── admin/               # Tablas, headers, skeletons, error banners
│   │   ├── business/            # BusinessCard
│   │   ├── filters/             # PitchFilters
│   │   ├── navigation/          # Nav, Footer
│   │   ├── pitches/             # PitchCard
│   │   ├── reservations/        # ReservationCard
│   │   ├── AccessDenied         # Página acceso denegado
│   │   ├── DeleteConfirm        # Modal confirmación
│   │   ├── LoginRequired        # Página login requerido
│   │   ├── NotFound             # Página 404
│   │   ├── ProtectedRoute       # Guard de rutas por rol
│   │   ├── ScheduleEditor       # Editor de horarios
│   │   ├── StarRating           # Componente de calificación
│   │   └── Toast                # Notificaciones
│   ├── context/                 # LayoutProvider (estado global)
│   ├── hooks/                   # useAuth, usePaymentVerification
│   ├── layout/                  # AdminLayout, HomeLayout
│   ├── pages/
│   │   ├── mainPage/App.tsx     # Router central
│   │   ├── LoginPage            # Login + Registro
│   │   ├── RegisterBusinessPage # Solicitud de negocio
│   │   ├── ReservePitch         # Búsqueda de canchas con filtros
│   │   ├── homepage/            # Homepage, AboutUs, MyReservations
│   │   ├── adminPages/          # Panel admin completo
│   │   │   ├── AdminDashboard
│   │   │   ├── business/        # CRUD negocios
│   │   │   ├── categoryPages/   # CRUD categorías
│   │   │   ├── couponPages/     # CRUD cupones
│   │   │   ├── inactiveBusinesses/ # Habilitación de negocios
│   │   │   ├── localityPages/   # CRUD localidades
│   │   │   ├── pitchPages/      # CRUD canchas
│   │   │   └── userPages/       # CRUD usuarios
│   │   ├── businessList/        # Listado + detalle de negocios
│   │   ├── businessManagement/  # Gestión de negocio propio
│   │   ├── paymentResult/       # Resultado de pago
│   │   └── reservationPage/     # Formulario de reserva
│   ├── services/                # Capa HTTP
│   │   ├── api.ts               # Cliente HTTP base
│   │   ├── authService          # Login + registro
│   │   ├── authSession          # Manejo de JWT en localStorage
│   │   ├── businessService
│   │   ├── categoryService
│   │   ├── couponService
│   │   ├── localityService
│   │   ├── paymentService       # Pagos MercadoPago
│   │   ├── pitchService
│   │   ├── reservationService
│   │   ├── userCouponService
│   │   └── userService
│   ├── static/css/              # Estilos CSS
│   ├── types/                   # Tipos TypeScript
│   └── utils/                   # Utilidades (config, fechas, errores, formato)
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Páginas y Rutas

| Ruta | Descripción | Acceso |
|------|-------------|--------|
| `/` | Homepage | Público |
| `/login` | Login + Registro | Público |
| `/about` | Acerca de nosotros | Público |
| `/reserve-pitch` | Buscar canchas con filtros | Autenticado |
| `/businesses` | Listado de negocios | Autenticado |
| `/businesses/:id` | Detalle de negocio | Autenticado |
| `/makeReservation/:id` | Reservar cancha | Autenticado |
| `/myReservations` | Mis reservas | Autenticado |
| `/payment/result` | Resultado de pago | Autenticado |
| `/registerBusiness` | Solicitar alta de negocio | Autenticado |
| `/myBusiness/*` | Gestionar negocio propio | `business_owner`, `admin` |
| `/admin/*` | Panel administrativo | `admin` |

## Autenticación

JWT almacenado en `localStorage`. Tres roles: `user`, `business_owner`, `admin`.
Las rutas protegidas se envuelven con `<ProtectedRoute requiredRoles={[...]} />`.
Ante un token expirado o inválido (HTTP 401), se limpia la sesión y se redirige automáticamente a `/login`.

## Servicios HTTP

10 servicios de dominio + 1 cliente base (`api.ts`):

- Auth, User, Business, Pitch, Reservation, Payment, Category, Locality, Coupon, UserCoupon
- Interceptor automático del token Bearer
- Manejo centralizado de errores

## Despliegue en Vercel

1. **Importar el repo:** en [Vercel](https://vercel.com/new), importar el repositorio y setear **Root Directory** en `frontend/`. Vercel detecta automáticamente el preset **Vite**.
2. **Configurar la variable:** en **Settings → Environment Variables** agregar `VITE_API_URL` con la URL completa del backend, sin barra final:
   ```
   VITE_API_URL=https://futbol-backend.onrender.com
   ```
3. **Deploy.** Vercel ejecuta `npm run build` y publica `dist/`. La variable es build-time: si la cambiás, hay que redeployar.
4. **`vercel.json`** ya está incluido y configura:
   - **SPA routing:** reescribe todas las rutas que no son `/api/*` hacia `index.html` (necesario para React Router).
   - **Headers de seguridad:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Content-Security-Policy-Report-Only`.

## Estilos

CSS plano en `src/static/css/`. Diseño responsive con breakpoints en 480px, 768px y 1200px.

## Backend

Este frontend consume la API REST del backend. Para levantar el stack completo, ver [`backend/README.md`](../backend/README.md).

## Licencia

ISC
