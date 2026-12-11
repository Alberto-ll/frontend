import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { FaExclamationTriangle } from 'react-icons/fa';
import type { Business, ScheduleItem } from '../../types/businessType';
import '../../static/css/reservationPage.css';
import { useAuth } from '../../hooks/useAuth';
import { pitchService, reservationService, paymentService, userCouponService } from '../../services';
import type { UserCoupon } from '../../types/couponType';
import { errorHandler } from '../../utils/errorHandler';
import { formatDateOnly, getTodayDateOnly, getWeekdayIndexInTZ } from '../../utils/format';
import { extractDateOnly } from '../../utils/date';
import { resolvePaymentError } from '../../utils/paymentError';
import { paymentConflictMessage } from '../../hooks/usePaymentVerification';

// Verificación del pago de la seña mediante polling contra /check, que
// reconcilia el pago con MercadoPago y transiciona la reserva a `confirmada`.
// El polling solo corre después de que el usuario inicia el pago (no al montar),
// así que 10 s no genera consultas innecesarias y reduce la latencia percibida.
const PAYMENT_STATUS_POLL_INTERVAL_MS = 10_000;
// Tiempo que se muestra "Seña realizada" antes de navegar al listado de reservas.
const PAYMENT_CONFIRMATION_REDIRECT_DELAY_MS = 2_000;
// Ruta del listado de reservas del usuario. Es el path real registrado en App.tsx
// (`/myReservations`); `/reservations` no existe en el router.
const RESERVATIONS_LIST_PATH = '/myReservations';

// Mensajes del estado del pago usados en la pantalla de hold.
const PAYMENT_IN_PROCESS_MESSAGE =
  'Tu pago está en proceso. MercadoPago todavía no confirmó el cobro, por eso mantenemos el horario reservado mientras se acredita.';

// Clave de sessionStorage donde se persiste el id de la reserva en hold.
// sessionStorage (no localStorage): el hold debe sobrevivir a F5 y a reabrir
// la pestaña, pero no a cerrar el navegador.
const HOLD_RESERVATION_STORAGE_KEY = 'hold_reservation_id';

const readStoredHoldReservationId = (): number | null => {
  try {
    const raw = sessionStorage.getItem(HOLD_RESERVATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    // sessionStorage puede no estar disponible (modo privado, políticas).
    return null;
  }
};

const writeStoredHoldReservationId = (reservationId: number): void => {
  try {
    sessionStorage.setItem(HOLD_RESERVATION_STORAGE_KEY, String(reservationId));
  } catch {
    // Sin persistencia: el hold sigue funcionando en memoria.
  }
};

const clearStoredHoldReservationId = (): void => {
  try {
    sessionStorage.removeItem(HOLD_RESERVATION_STORAGE_KEY);
  } catch {
    // Sin persistencia: no hay nada que limpiar.
  }
};

interface OccupiedSlot {
  ReservationDate: string;
  ReservationTime: string;
}

interface PitchWithReservations {
  id: number;
  rating: number;
  size: string;
  groundType: string;
  roof: boolean;
  price: number;
  business?: Business;
  imageUrl: string;
  driveFileId: string;
  createdAt: string;
  updatedAt: string;
}

interface TimeSlot {
  time: string;
  label: string;
}

export default function ReservePitchPageMakeReservation() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userData, token } = useAuth();

  const [pitch, setPitch] = useState<PitchWithReservations | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [occupiedSlots, setOccupiedSlots] = useState<OccupiedSlot[]>([]);

  const [date, setDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>([]);
  const [dayStatus, setDayStatus] = useState<'closed' | 'unavailable' | 'ok' | null>(null);

  // Cupones activos del usuario (descuento opcional en la reserva).
  const [selectedCouponId, setSelectedCouponId] = useState<number | null>(null);
  const [userCoupons, setUserCoupons] = useState<UserCoupon[]>([]);
  // Mientras se resuelve la carga de cupones la UI muestra "Cargando cupones...".
  const [loadingCoupons, setLoadingCoupons] = useState<boolean>(true);

  // Hold de pago: reserva recién creada pendiente del pago de la seña.
  // `expiresAt` proviene de `paymentExpiresAt` (el backend define el hold;
  // el frontend no inventa una duración propia).
  const [createdReservation, setCreatedReservation] = useState<{
    id: number;
    expiresAt: string | null;
    createdAtMs: number;
    depositAmount: number | null;
    totalAmount: number;
    // Datos de la reserva usados solo para restaurar el resumen tras un F5.
    reservationDate?: string;
    reservationTime?: string;
  } | null>(null);
  // `true` mientras se rehidrata un hold desde sessionStorage (post F5).
  const [restoringHold, setRestoringHold] = useState<boolean>(
    () => readStoredHoldReservationId() !== null
  );
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [paying, setPaying] = useState<boolean>(false);
  const [holdError, setHoldError] = useState<string | null>(null);
  // URL del checkout de MercadoPago pre-creada apenas existe la reserva.
  // Tenerla lista permite abrir la pestaña de forma sincrónica con el clic
  // (los navegadores bloquean `window.open` diferido).
  const [prepaymentUrl, setPrepaymentUrl] = useState<string | null>(null);
  const [preparingPayment, setPreparingPayment] = useState<boolean>(false);

  // Estado de la verificación del pago por polling.
  // `verifyingPayment` muestra el aviso "Verificando pago…" mientras la reserva
  // sigue en `pendiente_pago`; `paymentStatusMessage` explica el cierre del hold
  // sin pago (expiración, rechazo o cancelación).
  const [verifyingPayment, setVerifyingPayment] = useState<boolean>(false);
  const [paymentStatusMessage, setPaymentStatusMessage] = useState<string | null>(null);
  // El polling de /check solo arranca cuando el usuario hace clic en "Pagar seña".
  // No se persiste a propósito: tras un F5 no reanudamos consultas a MercadoPago
  // porque no sabemos si el usuario llegó a pagar.
  const [paymentStarted, setPaymentStarted] = useState<boolean>(false);
  // `true` entre la detección de `confirmada` y la navegación a Mis reservas.
  const [paymentConfirmed, setPaymentConfirmed] = useState<boolean>(false);
  // Un Payment `in_process` implica que MercadoPago está procesando el cobro:
  // se oculta "Pagar seña" para no duplicar el pago y se mantiene el aviso.
  const [paymentInProcess, setPaymentInProcess] = useState<boolean>(false);
  // Un Payment `conflict` requiere intervención manual: se informa y se
  // mantiene visible el estado para que el usuario contacte a soporte.
  const [paymentConflict, setPaymentConflict] = useState<boolean>(false);
  // Evita repetir la verificación previa a navegar cuando el hold vence: se
  // guarda el id de la reserva ya verificada (se reevalúa para otra reserva).
  const holdReleaseCheckedRef = useRef<number | null>(null);

  const getScheduleForDate = useCallback((schedule: ScheduleItem[] | undefined, dateStr: string): { open: string; close: string } | null => {
    if (!schedule || schedule.length !== 7 || !dateStr) return null;
    const jsDay = getWeekdayIndexInTZ(dateStr); // 0=dom, 1=lun, ..., 6=sab
    const scheduleDay = jsDay === 0 ? 7 : jsDay; // 1=lun, 7=dom
    const daySchedule = schedule.find(s => s.day === scheduleDay);
    if (!daySchedule || daySchedule.open === null || daySchedule.close === null) return null;
    return { open: daySchedule.open, close: daySchedule.close };
  }, []);

  const generateTimeSlots = useCallback((openingAt: string, closingAt: string): TimeSlot[] => {
    // Parse estricto HH:MM; ante datos inválidos se devuelve array vacío (sin fallback hardcoded)
    const parseHour = (time: string): number | null => {
      if (!time || typeof time !== 'string') return null;
      const match = time.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
      if (!match) return null;
      return parseInt(match[1], 10);
    };

    const openHour = parseHour(openingAt);
    const closeHour = parseHour(closingAt);

    if (openHour === null || closeHour === null) {
      console.warn('Horarios de negocio inválidos:', { openingAt, closingAt });
      return [];
    }

    // open === close → día sin turnos útiles
    if (openHour === closeHour) {
      return [];
    }

    const formatHour = (hour: number): string => hour.toString().padStart(2, '0');

    const slots: TimeSlot[] = [];

    if (openHour < closeHour) {
      // Horario normal: 10-18 → 10,11,12,13,14,15,16,17
      for (let hour = openHour; hour < closeHour; hour++) {
        const startTime = formatHour(hour);
        const endTime = formatHour(hour + 1);
        slots.push({
          time: startTime,
          label: `${startTime}:00 - ${endTime}:00`,
        });
      }
    } else {
      // Cruza medianoche: 22-02 → 22,23,00,01
      for (let hour = openHour; hour < 24; hour++) {
        const startTime = formatHour(hour);
        const endTime = formatHour(hour + 1 === 24 ? 0 : hour + 1);
        slots.push({
          time: startTime,
          label: `${startTime}:00 - ${endTime}:00`,
        });
      }
      for (let hour = 0; hour < closeHour; hour++) {
        const startTime = formatHour(hour);
        const endTime = formatHour(hour + 1);
        slots.push({
          time: startTime,
          label: `${startTime}:00 - ${endTime}:00`,
        });
      }
    }

    return slots;
  }, []);

  const isTimeSlotAvailable = useCallback((selectedDate: string, time: string): boolean => {
    if (!selectedDate || !time) {
      return true;
    }

    if (occupiedSlots.length === 0) {
      return true;
    }

    const isOccupied = occupiedSlots.some(slot => {
      const formattedSlotDate = extractDateOnly(slot.ReservationDate);
      
      let slotTime = slot.ReservationTime;
      
      if (slotTime && slotTime.includes(':')) {
        const timeParts = slotTime.split(':');
        slotTime = `${timeParts[0].padStart(2, '0')}`;
      }
      
      const isSameDay = formattedSlotDate === selectedDate;
      const isSameTime = slotTime === time;
      
      return isSameDay && isSameTime;
    });

    return !isOccupied;
  }, [occupiedSlots]);

  const fetchOccupiedSlots = useCallback(async (pitchId: string) => {
    try {
      const slots = await reservationService.findOccupiedSlotsByPitch(pitchId) as OccupiedSlot[];
      setOccupiedSlots(slots);
      return slots;
    } catch (error) {
      console.error('Error obteniendo horarios ocupados:', error);
      return [];
    }
  }, []);

  const fetchPitch = useCallback(async (pitchId: string) => {
    try {
      setLoading(true);
      setError(null);
      
      if (!pitchId) throw new Error('ID de cancha faltante');

      const pitchData = await pitchService.getOne(pitchId) as PitchWithReservations;

      setPitch(pitchData);

      // Time slots will be generated when a date is selected

      await fetchOccupiedSlots(pitchId);

    } catch (err) {
      console.error('Error en fetchPitch:', err);
      setError(errorHandler(err));
    } finally {
      setLoading(false);
    }
  }, [fetchOccupiedSlots]);

  useEffect(() => {
    if (!id) {
      setError('ID de cancha inválida');
      setLoading(false);
      return;
    }
    
    fetchPitch(id);
  }, [id, fetchPitch]);

  // Carga los cupones asignados al usuario y conserva solo los activos.
  const userId = userData?.id ?? null;

  useEffect(() => {
    if (userId === null) {
      setUserCoupons([]);
      setLoadingCoupons(false);
      return;
    }

    let cancelled = false;
    userCouponService
      .findByUser(userId)
      .then((coupons) => {
        if (!cancelled) {
          setUserCoupons(coupons.filter((uc) => uc.status === 'active'));
          setLoadingCoupons(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('Error loading coupons:', err);
          setUserCoupons([]);
          setLoadingCoupons(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (date) {
      setSelectedTime('');
      const schedule = pitch?.business?.schedule;

      // Schedule ausente o incompleto → no hay slots (sin fallback)
      if (!schedule || schedule.length !== 7) {
        setTimeSlots([]);
        setDayStatus('unavailable');
        return;
      }

      const dayHours = getScheduleForDate(schedule, date);
      if (!dayHours) {
        // Día cerrado (null/null) o sin configuración para ese día
        setTimeSlots([]);
        setDayStatus('closed');
        return;
      }

      const generatedSlots = generateTimeSlots(dayHours.open, dayHours.close);
      setTimeSlots(generatedSlots);
      // Vacío por open===close o datos inválidos → "Horario no disponible"
      setDayStatus(generatedSlots.length === 0 ? 'unavailable' : 'ok');
    } else {
      setDayStatus(null);
    }
  }, [date, pitch?.business?.schedule, getScheduleForDate, generateTimeSlots]);

  // Pre-creación de la preferencia de pago: al entrar en el hold se pide la
  // preferencia en segundo plano y se guarda su URL. Si falla, no se muestra
  // error (el clic en "Pagar seña" vuelve a intentarlo).
  const createdReservationId = createdReservation?.id ?? null;

  // Persiste el id del hold para poder reanudar el polling tras un F5.
  useEffect(() => {
    if (createdReservationId === null) return;
    writeStoredHoldReservationId(createdReservationId);
  }, [createdReservationId]);

  /**
   * Limitación conocida: Restauración de conflicto en reservas no pendientes
   *
   * Si la reserva no está en 'pendiente_pago' pero tiene un pago en 'conflict',
   * esta pantalla no lo muestra. El conflicto se comunica en:
   * - Mis reservas (ReservationCard muestra "Estado de pago conflictivo")
   * - PaymentResultPage (si el usuario llega ahí)
   *
   * Justificación: ReservationPage es transitoria y está diseñada para el flujo
   * de pago activo. No agregamos complejidad para un caso edge.
   */

  // Rehidrata el hold desde sessionStorage al montar la pantalla (F5 o
  // reapertura de la pestaña). Solo se restaura si la reserva sigue esperando
  // la seña y pertenece a la cancha de la ruta; cualquier otro estado limpia
  // la clave. La pre-creación de la preferencia se reactiva sola al quedar
  // `createdReservation` restaurado; el polling NO (requiere un nuevo clic).
  useEffect(() => {
    if (createdReservationId !== null) return;

    const storedReservationId = readStoredHoldReservationId();
    if (storedReservationId === null) {
      setRestoringHold(false);
      return;
    }

    let cancelled = false;
    setRestoringHold(true);

    paymentService
      .checkPayment(storedReservationId)
      .then((snapshot) => {
        if (cancelled) return;
        const reservation = snapshot.reservation;
        const belongsToRoute = reservation.pitchId === null || !id || reservation.pitchId === Number(id);

        if (reservation.status !== 'pendiente_pago' || !belongsToRoute) {
          clearStoredHoldReservationId();
          return;
        }

        const hasInProcess = snapshot.payments.some(
          (payment) => payment.status === 'in_process'
        );
        const hasConflict = snapshot.payments.some(
          (payment) => payment.status === 'conflict'
        );
        setPaymentInProcess(hasInProcess);
        setPaymentConflict(hasConflict);
        if (hasInProcess) {
          setPaymentStatusMessage(PAYMENT_IN_PROCESS_MESSAGE);
        }

        setCreatedReservation({
          id: reservation.id,
          expiresAt: reservation.paymentExpiresAt ?? null,
          // La hora de creación original no se persiste; se usa el momento de
          // restauración solo como referencia de la barra de progreso.
          createdAtMs: Date.now(),
          depositAmount: typeof reservation.depositAmount === 'number' ? reservation.depositAmount : null,
          totalAmount: typeof reservation.totalAmount === 'number' ? reservation.totalAmount : 0,
          reservationDate: reservation.ReservationDate,
          reservationTime: reservation.ReservationTime,
        });
        setRestoringHold(false);
      })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { _status?: number } | null)?._status;
        // Errores definitivos: la reserva ya no existe o no pertenece al usuario.
        // Un fallo transitorio (red, 5xx) conserva la clave para reintentar en
        // el próximo montaje/F5.
        if (status === 400 || status === 403 || status === 404) {
          clearStoredHoldReservationId();
        }
      })
      .finally(() => {
        if (!cancelled) setRestoringHold(false);
      });

    return () => {
      cancelled = true;
    };
  }, [createdReservationId, id]);

  useEffect(() => {
    if (createdReservationId === null) {
      setPrepaymentUrl(null);
      setPreparingPayment(false);
      return;
    }

    let cancelled = false;
    setPrepaymentUrl(null);
    setPreparingPayment(true);

    paymentService
      .createDepositPreference(createdReservationId)
      .then((preference) => {
        if (cancelled) return;
        const url = preference.sandbox_init_point ?? preference.init_point;
        if (url) {
          setPrepaymentUrl(url);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[payment] No se pudo pre-crear la preferencia de la seña:', err);
      })
      .finally(() => {
        if (!cancelled) setPreparingPayment(false);
      });

    return () => {
      cancelled = true;
    };
  }, [createdReservationId]);

  // Countdown del hold de pago — usa el vencimiento informado por el backend
  useEffect(() => {
    if (!createdReservation) {
      setRemainingMs(null);
      return;
    }

    const expiresAt = createdReservation.expiresAt;
    if (!expiresAt) {
      // El backend no informó vencimiento: no se inventa una duración.
      setRemainingMs(null);
      return;
    }

    const target = new Date(expiresAt).getTime();
    if (!Number.isFinite(target)) {
      setRemainingMs(null);
      return;
    }

    const tick = () => setRemainingMs(Math.max(0, target - Date.now()));

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [createdReservation]);

  // Si el hold vence, liberar la pantalla y avisar en Mis reservas.
  // Se omite si el pago ya fue confirmado: en ese caso navega el efecto de
  // confirmación tras mostrar "Seña realizada".
  //
  // Antes de navegar como "expirada" se consulta /check: si MercadoPago todavía
  // tiene un pago `in_process`, el backend retiene la reserva (no libera el
  // slot) y la pantalla debe seguir esperando la acreditación, no anunciar una
  // expiración que no ocurrió.
  useEffect(() => {
    if (paymentConfirmed) return;
    if (!createdReservation || remainingMs === null || remainingMs > 0) return;
    if (holdReleaseCheckedRef.current === createdReservation.id) return;
    holdReleaseCheckedRef.current = createdReservation.id;

    let cancelled = false;

    const verifyBeforeRelease = async (): Promise<void> => {
      try {
        const snapshot = await paymentService.checkPayment(createdReservation.id);
        if (cancelled) return;

        const hasInProcess = snapshot.payments.some(
          (payment) => payment.status === 'in_process'
        );
        const hasConflict = snapshot.payments.some(
          (payment) => payment.status === 'conflict'
        );
        setPaymentInProcess(hasInProcess);
        setPaymentConflict(hasConflict);

        if (hasConflict) {
          return;
        }

        if (hasInProcess) {
          // El cobro puede acreditarse: no se navega como expirada. El polling
          // (si el usuario inició el pago) sigue hasta que MP resuelva.
          setPaymentStatusMessage(PAYMENT_IN_PROCESS_MESSAGE);
          return;
        }

        clearStoredHoldReservationId();
        navigate(RESERVATIONS_LIST_PATH, {
          state: { reservationMessage: 'La reserva expiró porque no se pagó la seña a tiempo.' },
        });
      } catch {
        if (cancelled) return;
        // Si no se puede verificar, se mantiene el comportamiento previo.
        clearStoredHoldReservationId();
        navigate(RESERVATIONS_LIST_PATH, {
          state: { reservationMessage: 'La reserva expiró porque no se pagó la seña a tiempo.' },
        });
      }
    };

    void verifyBeforeRelease();

    return () => {
      cancelled = true;
      // Permite reintentar si el efecto se vuelve a montar (StrictMode en dev)
      // antes de que la verificación resuelva.
      if (holdReleaseCheckedRef.current === createdReservation.id) {
        holdReleaseCheckedRef.current = null;
      }
    };
  }, [createdReservation, remainingMs, paymentConfirmed, navigate]);

  // Polling del estado de la reserva mientras se espera la seña.
  // - Solo se activa después de que el usuario hace clic en "Pagar seña"
  //   (`paymentStarted`); al montar el componente no se consulta MercadoPago,
  //   ni siquiera cuando el hold se rehidrata tras un F5.
  // - Usa GET /api/payments/check/:id, que reconcilia con MercadoPago y aplica
  //   la transición `pendiente_pago → confirmada` cuando el pago fue aprobado.
  // - Primera verificación inmediata al iniciar el pago: si ya está confirmado,
  //   muestra "Seña realizada" y redirige sin esperar el primer intervalo.
  // - Se repite cada 10 s y se detiene cuando el estado deja de ser
  //   `pendiente_pago`, cuando el hold expira (el efecto del countdown navega y
  //   desmonta) y al desmontar el componente (clearInterval/clearTimeout).
  useEffect(() => {
    if (createdReservationId === null || !paymentStarted) {
      setVerifyingPayment(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let redirectTimeout: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;

    setPaymentStatusMessage(null);
    setPaymentConfirmed(false);
    setVerifyingPayment(true);

    const stopPolling = (): void => {
      if (timer !== undefined) {
        clearInterval(timer);
        timer = undefined;
      }
    };

    const checkStatus = async (): Promise<void> => {
      if (cancelled || inFlight) return;
      inFlight = true;

      try {
        const snapshot = await paymentService.checkPayment(createdReservationId);
        if (cancelled) return;

        const hasInProcess = snapshot.payments.some(
          (payment) => payment.status === 'in_process'
        );
        const hasConflict = snapshot.payments.some(
          (payment) => payment.status === 'conflict'
        );
        setPaymentInProcess(hasInProcess);
        setPaymentConflict(hasConflict);

        // Un pago en `conflict` requiere intervención manual: no cambia solo,
        // así que el polling se detiene (no tiene sentido seguir consultando) y
        // se muestra el aviso con el id de reserva para contactar a soporte.
        if (hasConflict) {
          stopPolling();
          setVerifyingPayment(false);
          setPaymentStatusMessage(null);
          return;
        }

        const status = snapshot.reservation.status;

        // Sigue esperando la seña: el polling continúa.
        if (status === 'pendiente_pago') {
          if (!hasConflict && hasInProcess) {
            setPaymentStatusMessage(PAYMENT_IN_PROCESS_MESSAGE);
          } else if (!hasInProcess) {
            // El cobro en proceso se resolvió (rechazado/cancelado) sin que la
            // reserva cambie de estado: se limpia el aviso obsoleto.
            setPaymentStatusMessage(null);
          }
          setVerifyingPayment(true);
          return;
        }

        // El estado cambió (éxito o cancelación): el polling ya no tiene sentido.
        stopPolling();
        setVerifyingPayment(false);

        if (status === 'confirmada') {
          clearStoredHoldReservationId();
          setPaymentConfirmed(true);
          setPaymentStatusMessage(null);
          // Se muestra "Seña realizada" unos segundos antes de navegar.
          redirectTimeout = setTimeout(() => {
            if (cancelled) return;
            navigate(RESERVATIONS_LIST_PATH, {
              replace: true,
              state: { reservationMessage: '¡Pago confirmado! Tu reserva quedó confirmada.' },
            });
          }, PAYMENT_CONFIRMATION_REDIRECT_DELAY_MS);
          return;
        }

        if (status === 'expirada' || status === 'cancelada' || status === 'pago_rechazado') {
          // El hold terminó sin pago: ya no corresponde reanudarlo tras un F5.
          clearStoredHoldReservationId();
          setPaymentStatusMessage(
            status === 'expirada'
              ? 'El plazo para pagar la seña expiró y el horario fue liberado.'
              : status === 'pago_rechazado'
                ? 'El pago fue rechazado y el horario fue liberado. Podés intentar reservar nuevamente.'
                : 'La reserva fue cancelada.'
          );
          return;
        }

        // Cualquier otro estado implica que la reserva dejó de esperar la seña.
        clearStoredHoldReservationId();
        navigate(RESERVATIONS_LIST_PATH, { replace: true });
      } catch (err) {
        if (cancelled) return;
        const status = (err as { _status?: number } | null)?._status;
        // Errores definitivos (reserva inexistente o sin permisos): no reintentar.
        if (status === 400 || status === 403 || status === 404) {
          stopPolling();
          clearStoredHoldReservationId();
          setVerifyingPayment(false);
          setPaymentStatusMessage(
            resolvePaymentError(err, 'No pudimos verificar el estado del pago.').message
          );
        }
        // Errores transitorios (red, 5xx): el próximo tick reintenta.
      } finally {
        inFlight = false;
      }
    };

    void checkStatus();
    timer = setInterval(() => void checkStatus(), PAYMENT_STATUS_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      stopPolling();
      if (redirectTimeout !== undefined) {
        clearTimeout(redirectTimeout);
        redirectTimeout = undefined;
      }
    };
  }, [createdReservationId, paymentStarted, navigate]);

  // Descuento del cupón seleccionado y total a abonar. Se usa la misma
  // fórmula que el backend: total = precio * (100 - descuento) / 100.
  const selectedUserCoupon = selectedCouponId !== null
    ? userCoupons.find((uc) => uc.id === selectedCouponId) ?? null
    : null;
  const discountPercent = selectedUserCoupon?.coupon.discount ?? 0;
  // Monto descontado en el formulario (el backend recalcula el total definitivo).
  const discountAmount = pitch ? Math.round(pitch.price * discountPercent) / 100 : 0;
  const totalWithDiscount = pitch
    ? Math.round(pitch.price * (100 - discountPercent)) / 100
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pitch) return;
    if (!date || !selectedTime) {
      setError('Selecciona fecha y horario para la reserva');
      return;
    }
    
    if (id && token) {
      await fetchOccupiedSlots(id);
    }
    
    if (!isTimeSlotAvailable(date, selectedTime)) {
      setError('Este horario ya no está disponible. Alguien más lo reservó. Por favor selecciona otro horario.');
      return;
    }

    if (!userData) {
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      // selectedTime puede ser "15" o "15:00" — manejar ambos formatos
      const timeParts = selectedTime.split(':');
      const hours = parseInt(timeParts[0], 10);
      const minutes = timeParts[1] ? parseInt(timeParts[1], 10) : 0;
      const datetime = new Date(date + 'T00:00:00');
      datetime.setHours(hours, minutes, 0, 0);

      if (isNaN(datetime.getTime())) {
        throw new Error('Fecha u hora inválida');
      }

      const now = new Date();

      if (datetime <= now) {
        throw new Error('El horario de reserva ya pasó. Por favor seleccioná una fecha y hora futuras.');
      }

      const body = {
        ReservationDate: date,
        ReservationTime: `${selectedTime}:00`,
        pitch: pitch.id,
        user: userData.id,
        status: 'pendiente_pago',
        ...(selectedCouponId !== null ? { userCouponId: selectedCouponId } : {}),
      };

      const created = await reservationService.add(body) as unknown as {
        id: number;
        paymentExpiresAt?: string;
        depositAmount?: number | null;
        totalAmount?: number;
      };

      if (id) {
        await fetchOccupiedSlots(id);
      }

      // Reserva nueva: el polling del pago debe esperar un nuevo clic en pagar.
      setPaymentStarted(false);
      setPaymentConfirmed(false);
      setPaymentInProcess(false);
      setPaymentConflict(false);

      setCreatedReservation({
        id: created.id,
        expiresAt: created.paymentExpiresAt ?? null,
        createdAtMs: Date.now(),
        depositAmount: typeof created.depositAmount === 'number' ? created.depositAmount : null,
        totalAmount: typeof created.totalAmount === 'number' ? created.totalAmount : totalWithDiscount,
      });
    } catch (err) {
      const errObj = err as { _status?: number };
      let msg = errorHandler(err);
      
      if (errObj?._status === 409 || msg.includes('already reserved') || msg.includes('conflicto') || msg.includes('ocupado')) {
        msg = 'Este horario ya fue reservado por otro usuario. Por favor selecciona otro horario.';
      }
      
      if (msg.includes('User not found')) {
        msg = 'Error en el sistema: usuario no encontrado. Por favor contacta con soporte.';
      }
      
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Abre el checkout en una pestaña nueva. Si el navegador bloquea el popup
  // devuelve `null`, en ese caso se navega en la pestaña actual como último
  // recurso para no dejar al usuario sin forma de pagar.
  const openPaymentTab = (url: string): void => {
    const paymentWindow = window.open(url, '_blank');
    if (!paymentWindow) {
      console.warn(
        '[payment] window.open devolvió null (popup bloqueado por el navegador). ' +
        'Se usará la navegación en la pestaña actual como fallback.'
      );
      window.location.href = url;
      return;
    }
    paymentWindow.focus();
  };

  const handlePayDeposit = () => {
    if (!createdReservation || paying) return;

    setHoldError(null);
    // A partir de este clic comienza el polling de /check (10 s). Hasta ahora
    // no se consultó MercadoPago: evita requests innecesarios si el usuario
    // nunca inicia el pago.
    setPaymentStarted(true);
    setPaymentConfirmed(false);

    // Caso ideal: la preferencia ya está pre-creada, así que la apertura es
    // sincrónica con el gesto del usuario y no la bloquea el navegador.
    if (prepaymentUrl) {
      openPaymentTab(prepaymentUrl);
      return;
    }

    // La preferencia todavía no llegó: se crea ahora y se abre al recibirla.
    setPaying(true);
    paymentService
      .createDepositPreference(createdReservation.id)
      .then((preference) => {
        const url = preference.sandbox_init_point ?? preference.init_point;
        if (!url) {
          throw new Error('No se recibió URL de redirección de MercadoPago');
        }
        setPrepaymentUrl(url);
        openPaymentTab(url);
      })
      .catch((err) => {
        const { message, expired } = resolvePaymentError(err);
        setHoldError(message);
        if (expired) {
          setRemainingMs(0);
        }
      })
      .finally(() => setPaying(false));
  };

  const getBusyTimesForSelectedDate = useCallback((): string[] => {
    if (!date || occupiedSlots.length === 0) return [];

    return occupiedSlots
      .filter(slot => {
        return extractDateOnly(slot.ReservationDate) === date;
      })
      .map(slot => {
        const slotTime = slot.ReservationTime;
        return `${slotTime}`;
      })
      .sort();
  }, [date, occupiedSlots]);

  const busyTimes = getBusyTimesForSelectedDate();

  // Tras restaurar el hold desde sessionStorage, esperar a que la cancha
  // termine de cargar para no mostrar el resumen incompleto.
  if (createdReservation && loading) {
    return (
      <div className="reserve-pitch-loading">
        <div className="loading-spinner"></div>
        <p className="loading-text">Cargando información de la cancha...</p>
      </div>
    );
  }

  // Pantalla de hold: reserva creada, esperando el pago dentro del plazo del backend
  if (createdReservation) {
    // Tras un F5 el estado del formulario está vacío; el resumen usa los datos
    // de la reserva restaurada como fallback.
    const holdDate = date || createdReservation.reservationDate || '';
    const holdTime = selectedTime || createdReservation.reservationTime || '';
    const holdTimeLabel = timeSlots.find(slot => slot.time === holdTime)?.label
      ?? (holdTime.includes(':') ? `${holdTime.slice(0, 5)} hs` : holdTime ? `${holdTime} hs` : '');
    const expiresAtMs = createdReservation.expiresAt
      ? new Date(createdReservation.expiresAt).getTime()
      : null;
    const deadlineMs = expiresAtMs !== null && Number.isFinite(expiresAtMs) ? expiresAtMs : null;
    // Ventana total del hold según el backend; se usa solo como referencia de la barra
    const holdWindowMs = deadlineMs !== null
      ? Math.max(0, deadlineMs - createdReservation.createdAtMs)
      : 0;
    const totalMs = deadlineMs !== null
      ? Math.max(0, remainingMs ?? deadlineMs - Date.now())
      : null;
    const totalSeconds = totalMs !== null ? Math.ceil(totalMs / 1000) : null;
    const minutes = totalSeconds !== null ? String(Math.floor(totalSeconds / 60)).padStart(2, '0') : null;
    const seconds = totalSeconds !== null ? String(totalSeconds % 60).padStart(2, '0') : null;
    const progress = totalMs === null
      ? 0
      : holdWindowMs > 0
        ? Math.min(100, Math.max(0, (totalMs / holdWindowMs) * 100))
        : 100;
    const holdExpired = totalMs !== null && totalMs <= 0;

    return (
      <div className="reserve-pitch-container">
        <div className="reserve-pitch-header">
          <h1 className="reserve-pitch-title">Pagá tu reserva</h1>
          <p className="reserve-pitch-subtitle">
            Bloqueamos el horario mientras se completa el pago. Aboná la seña con Mercado Pago para confirmarla; si no pagás dentro del plazo, se libera automáticamente.
          </p>
        </div>

        <div className="hold-card">
          <div className={`hold-timer ${holdExpired ? 'hold-timer--expired' : ''}`}>
            <span className="hold-timer__label">Tiempo restante</span>
            <span className="hold-timer__value">
              {minutes !== null && seconds !== null ? `${minutes}:${seconds}` : '--:--'}
            </span>
            <div className="hold-timer__bar">
              <div className="hold-timer__bar-fill" style={{ width: `${progress}%` }} />
            </div>
          </div>

          {paymentConfirmed ? (
            <div
              className="payment-confirmed"
              role="status"
              aria-live="assertive"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.9rem 1.1rem',
                borderRadius: '10px',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                borderLeft: '5px solid #059669',
                color: '#065f46',
                fontSize: '0.95rem',
                fontWeight: 600,
              }}
            >
              <span aria-hidden="true">✓</span>
              <span>Seña realizada. Redirigiendo a tus reservas…</span>
            </div>
          ) : (
            verifyingPayment && (
              <div className="payment-verifying" role="status" aria-live="polite">
                <span className="payment-verifying__spinner" aria-hidden="true" />
                <span>Verificando el estado del pago…</span>
              </div>
            )
          )}

          {paymentConflict && (
            <div className="payment-status-message payment-status-message--warning" role="alert">
              {paymentConflictMessage(createdReservation.id)}
            </div>
          )}

          {paymentStatusMessage && (
            <div className="payment-status-message" role="alert">
              {paymentStatusMessage}
            </div>
          )}

          <div className="reservation-summary">
            <div className="summary-item">
              <span>Cancha:</span>
              <strong>#{pitch?.id} - {pitch?.business?.businessName || 'Negocio'}</strong>
            </div>
            {holdDate && (
              <div className="summary-item">
                <span>Fecha:</span>
                <strong>{formatDateOnly(holdDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
              </div>
            )}
            {holdTime && (
              <div className="summary-item">
                <span>Horario:</span>
                <strong>{holdTimeLabel}</strong>
              </div>
            )}
            {discountPercent > 0 && (
              <div className="summary-item">
                <span>Precio original:</span>
                <strong><s>${pitch?.price}</s></strong>
              </div>
            )}
            <div className="summary-item">
              <span>Total{discountPercent > 0 ? ` (${discountPercent}% off)` : ''}:</span>
              <strong>${createdReservation.totalAmount}</strong>
            </div>
            {createdReservation.depositAmount !== null && (
              <div className="summary-item">
                <span>Seña a pagar:</span>
                <strong>${createdReservation.depositAmount}</strong>
              </div>
            )}
          </div>

          <div className="deposit-notice" role="note">
            <FaExclamationTriangle className="deposit-notice__icon" aria-hidden="true" />
            <p className="deposit-notice__text">
              La seña no es reembolsable en caso de cancelación.
            </p>
          </div>

          {holdError && (
            <div className="error-message">
              <span className="error-icon">.</span>
              <div className="error-content">
                <strong>No se pudo iniciar el pago:</strong>
                <span>{holdError}</span>
              </div>
            </div>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                clearStoredHoldReservationId();
                navigate('/myReservations');
              }}
              disabled={paying || paymentConfirmed}
            >
              Ver mis reservas
            </button>
            {!paymentInProcess && !paymentConflict && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handlePayDeposit}
                disabled={paying || preparingPayment || holdExpired || paymentConfirmed || createdReservation.depositAmount === null}
              >
                {paying || preparingPayment ? (
                  <>
                    <span className="button-spinner"></span>
                    {paying ? 'Iniciando pago...' : 'Preparando pago...'}
                  </>
                ) : paymentConfirmed ? (
                  'Seña realizada'
                ) : createdReservation.depositAmount !== null ? (
                  `Pagar seña ($${createdReservation.depositAmount})`
                ) : (
                  'Pagar seña'
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (restoringHold) {
    return (
      <div className="reserve-pitch-loading">
        <div className="loading-spinner"></div>
        <p className="loading-text">Recuperando tu reserva...</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="reserve-pitch-loading">
        <div className="loading-spinner"></div>
        <p className="loading-text">Cargando información de la cancha...</p>
      </div>
    );
  }

  if (error && !error.includes('no está disponible')) {
    return (
      <div className="reserve-pitch-error">
        <div className="error-message">
          <h3>Error al cargar cancha</h3>
          <p>{error}</p>
        </div>
        <div style={{display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center'}}>
          <button onClick={() => fetchPitch(id!)} className="retry-button">
            Reintentar
          </button>
          <button onClick={() => navigate('/login')} className="secondary-button">
            Iniciar Sesión Nuevamente
          </button>
          <button onClick={() => navigate('/reserve-pitch')} className="secondary-button">
            Volver a canchas
          </button>
        </div>
      </div>
    );
  }

  if (!pitch) {
    return (
      <div className="reserve-pitch-error">
        <div className="error-message">
          <h3>No se encontró la cancha</h3>
          <p>La cancha solicitada no existe o no está disponible.</p>
        </div>
        <button onClick={() => navigate('/reserve-pitch')} className="retry-button">
          Volver a canchas
        </button>
      </div>
    );
  }

  return (
    <div className="reserve-pitch-container">
      <div className="reserve-pitch-header">
        <button 
          onClick={() => navigate('/reserve-pitch')} 
          className="back-button"
        >
          Volver a canchas
        </button>
        <h1 className="reserve-pitch-title">Reservar Cancha</h1>
        <p className="reserve-pitch-subtitle">
          Completa los datos para realizar tu reserva
        </p>
      </div>

      {userData && (
        <div style={{
          background: '#e8f4fd',
          padding: '10px 15px',
          borderRadius: '8px',
          marginBottom: '20px',
          borderLeft: '4px solid #3498db'
        }}>
          <strong>Usuario:</strong> {userData.email || userData.name || 'Usuario'} 
          {userData.category && <span style={{marginLeft: '10px'}}>| Categoria: {userData.category}</span>}
          <span style={{marginLeft: '10px'}}>| ID: {userData.id}</span>
        </div>
      )}

      <div className="reservation-content">
        <div className="pitch-card-large">
          <div className="pitch-image-section">
            <img
              src={pitch.imageUrl || 'https://via.placeholder.com/600x400?text=Cancha+Deportiva'}
              alt={`Cancha ${pitch.id}`}
              className="pitch-image-large"
            />
            <div className="pitch-badges">
              <span className="pitch-id-badge">Cancha #{pitch.id}</span>
              {pitch.roof && <span className="feature-badge covered">Cubierta</span>}
              <span className="feature-badge size">{pitch.size}</span>
              <span className="feature-badge ground">{pitch.groundType}</span>
              {pitch.business?.schedule && pitch.business.schedule.some(s => s.open !== null) && (
                <span className="feature-badge hours">
                  {(() => {
                    const openDays = pitch.business.schedule.filter(s => s.open !== null).length;
                    if (date) {
                      const dayHours = getScheduleForDate(pitch.business.schedule, date);
                      return dayHours ? `${dayHours.open} - ${dayHours.close}` : 'Cerrado';
                    }
                    return `${openDays} días/semana`;
                  })()}
                </span>
              )}
            </div>
          </div>
          
          <div className="pitch-details-section">
            <div className="pitch-header">
              <h2>{pitch.business?.businessName || pitch.business?.name || 'Negocio'}</h2>
              <div className="price-tag">
                <span className="price-label">Precio por hora</span>
                <span className="price-amount">${pitch.price}</span>
              </div>
            </div>

            <div className="detail-item">
              <span className="detail-icon">.</span>
              <div className="detail-content">
                <strong>Dirección:</strong>
                <span>{pitch.business?.address || 'Dirección no disponible'}</span>
              </div>
            </div>

            {pitch.business?.schedule && pitch.business.schedule.some(s => s.open !== null) && (
              <div className="detail-item">
                <span className="detail-icon">.</span>
                <div className="detail-content">
                  <strong>Horario de atención:</strong>
                  <span>
                    {(() => {
                      if (date) {
                        const dayHours = getScheduleForDate(pitch.business!.schedule, date);
                        return dayHours ? `${dayHours.open} - ${dayHours.close}` : 'Cerrado este día';
                      }
                      const openDays = pitch.business!.schedule.filter(s => s.open !== null).length;
                      return `${openDays} días/semana`;
                    })()}
                  </span>
                </div>
              </div>
            )}

            <div className="availability-info">
              <div className="availability-header">
                <span className="availability-icon">.</span>
                <strong>Disponibilidad del día</strong>
              </div>
              <div className="availability-stats">
                {date ? (
                  <span className="stat-item">
                    Horarios ocupados hoy: <strong>{busyTimes.length}</strong> de {timeSlots.length}
                  </span>
                ) : (
                  <span className="stat-item">
                    Selecciona una fecha para ver disponibilidad
                  </span>
                )}
              </div>
              {date && timeSlots.length > 0 && (
                <div className="availability-details">
                  <div className="availability-progress">
                    <div
                      className="progress-bar"
                      style={{
                        width: `${(busyTimes.length / timeSlots.length) * 100}%`,
                        backgroundColor: busyTimes.length === 0 ? '#2ecc71' :
                                       busyTimes.length === timeSlots.length ? '#e74c3c' : '#f39c12'
                      }}
                    ></div>
                  </div>
                  <div className="availability-status">
                    {busyTimes.length === 0 && (
                      <span className="status-available">Totalmente disponible</span>
                    )}
                    {busyTimes.length > 0 && busyTimes.length < timeSlots.length && (
                      <span className="status-partial">Parcialmente ocupada</span>
                    )}
                    {busyTimes.length === timeSlots.length && (
                      <span className="status-full">Completamente ocupada</span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="features-grid">
              <div className="feature-card">
                <div className="feature-icon">.</div>
                <div className="feature-info">
                  <div className="feature-label">Cubierta</div>
                  <div className="feature-value">{pitch.roof ? 'Sí' : 'No'}</div>
                </div>
              </div>

              <div className="feature-card">
                <div className="feature-icon">.</div>
                <div className="feature-info">
                  <div className="feature-label">Tamaño</div>
                  <div className="feature-value">{pitch.size || 'No especificado'}</div>
                </div>
              </div>

              <div className="feature-card">
                <div className="feature-icon">.</div>
                <div className="feature-info">
                  <div className="feature-label">Tipo de suelo</div>
                  <div className="feature-value">{pitch.groundType || 'No especificado'}</div>
                </div>
              </div>

              <div className="feature-card">
                <div className="feature-icon">.</div>
                <div className="feature-info">
                  <div className="feature-label">Horarios disponibles</div>
                  <div className="feature-value">{timeSlots.length} turnos</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="reservation-form-container">
          <div className="form-header">
            <h3>Selecciona fecha y horario</h3>
            <p>Elige cuándo quieres reservar esta cancha (turnos de 1 hora)</p>
            {pitch.business?.schedule && pitch.business.schedule.some(s => s.open !== null) && (
              <p style={{fontSize: '0.9rem', color: '#3498db', marginTop: '5px'}}>
                Horario del negocio: {
                  date ? (() => {
                    const dayHours = getScheduleForDate(pitch.business!.schedule, date);
                    return dayHours ? `${dayHours.open} - ${dayHours.close}` : 'Cerrado este día';
                  })() : `${pitch.business!.schedule.filter(s => s.open !== null).length} días/semana`
                }
              </p>
            )}
          </div>
          
          <form onSubmit={handleSubmit} className="reservation-form">
            <div className="form-group">
              <label className="form-label">
                <span className="label-icon">.</span>
                Fecha de reserva
              </label>
              <input 
                type="date" 
                value={date} 
                onChange={(e) => setDate(e.target.value)} 
                className="form-input"
                min={getTodayDateOnly()}
                required 
              />
            </div>

            {date && (
              <div className="form-group">
                <label className="form-label">
                  <span className="label-icon">.</span>
                  Horario disponible (1 hora)
                  {timeSlots.length > 0 && (
                    <span style={{fontSize: '0.8rem', color: '#7f8c8d', marginLeft: '8px'}}>
                      ({timeSlots.length} turnos disponibles)
                    </span>
                  )}
                </label>
                {timeSlots.length === 0 ? (
                  <div style={{
                    padding: '20px',
                    background: '#f8d7da',
                    border: '1px solid #f5c6cb',
                    borderRadius: '6px',
                    textAlign: 'center',
                    color: '#721c24'
                  }}>
                    <p style={{margin: 0, fontWeight: 'bold'}}>
                      {dayStatus === 'closed' ? 'Negocio cerrado este día' : 'Horario no disponible'}
                    </p>
                    <p style={{margin: '10px 0 0 0', fontSize: '0.9rem'}}>
                      {dayStatus === 'closed'
                        ? 'El negocio está cerrado. Por favor selecciona otra fecha.'
                        : 'No hay turnos configurados para este horario. Por favor selecciona otra fecha.'}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="time-slots-grid">
                      {timeSlots.map((slot) => {
                        const isAvailable = isTimeSlotAvailable(date, slot.time);
                        const isSelected = selectedTime === slot.time;
                        
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            className={`time-slot ${isSelected ? 'time-slot-selected' : ''} ${
                              isAvailable ? 'time-slot-available' : 'time-slot-unavailable'
                            }`}
                            onClick={() => {
                              if (isAvailable) {
                                setSelectedTime(slot.time);
                              }
                            }}
                            disabled={!isAvailable}
                            title={isAvailable ? 'Horario disponible' : 'Horario ocupado'}
                          >
                            <div className="time-slot-content">
                              <div className="time-slot-label">{slot.label}</div>
                              <div className="time-slot-status">
                                {isAvailable ? 'Disponible' : 'Ocupado'}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    {selectedTime && (
                      <div className="selected-time-info">
                        <strong>Horario seleccionado:</strong> {timeSlots.find(slot => slot.time === selectedTime)?.label}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {date && busyTimes.length > 0 && (
              <div className="busy-times-warning">
                <div className="warning-header">
                  <span className="warning-icon">.</span>
                  <strong>Horarios ocupados para el {formatDateOnly(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}:</strong>
                </div>
                <div className="busy-times-list">
                  {busyTimes.map((busyTime, index) => (
                    <span key={index} className="busy-time-badge">
                      {busyTime} hs
                    </span>
                  ))}
                </div>
                <p className="warning-text">Estos horarios no están disponibles para reservar</p>
              </div>
            )}

            {date && dayStatus === 'closed' && (
              <div className="closed-day-warning" style={{
                background: '#fee',
                border: '2px solid #c33',
                padding: '15px',
                borderRadius: '8px',
                marginTop: '15px'
              }}>
                <div className="warning-header" style={{color: '#c33', marginBottom: '10px'}}>
                  <span className="warning-icon">⚠️</span>
                  <strong>Negocio cerrado este día</strong>
                </div>
                <p style={{color: '#600', margin: '5px 0'}}>
                  Lo sentimos, el negocio no abre los {formatDateOnly(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).split(',')[0]}.
                  Por favor selecciona otro día para realizar tu reserva.
                </p>
              </div>
            )}

            {date && dayStatus === 'unavailable' && (
              <div className="closed-day-warning" style={{
                background: '#fff3cd',
                border: '2px solid #ffc107',
                padding: '15px',
                borderRadius: '8px',
                marginTop: '15px'
              }}>
                <div className="warning-header" style={{color: '#856404', marginBottom: '10px'}}>
                  <span className="warning-icon">⚠️</span>
                  <strong>Horario no disponible</strong>
                </div>
                <p style={{color: '#856404', margin: '5px 0'}}>
                  No se pudieron generar turnos para el horario configurado de este día.
                  Por favor selecciona otra fecha o contactá al negocio.
                </p>
              </div>
            )}

            {date && timeSlots.length > 0 && busyTimes.length === 0 && occupiedSlots.length > 0 && (
              <div className="available-times-info">
                <div className="info-header">
                  <span className="info-icon">.</span>
                  <strong>Todos los horarios disponibles para el {formatDateOnly(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}!</strong>
                </div>
                <p className="info-text">Puedes seleccionar cualquier horario para este día.</p>
              </div>
            )}

            {error && (
              <div className={`error-message ${error.includes('no está disponible') ? 'warning-message' : ''}`}>
                <span className="error-icon">.</span>
                <div className="error-content">
                  <strong>{error.includes('no está disponible') ? 'Horario no disponible:' : 'Error:'}</strong>
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className="reservation-summary">
              <div className="summary-item">
                <span>Cancha:</span>
                <strong>#{pitch.id} - {pitch.business?.businessName || 'Negocio'}</strong>
              </div>
              <div className="summary-item">
                <span>Subtotal:</span>
                <strong>${pitch.price}</strong>
              </div>

              <div className="coupon-section">
                {loadingCoupons ? (
                  <p className="coupon-loading" role="status">Cargando cupones...</p>
                ) : (
                  <>
                    {userCoupons.length > 0 && (
                      <div className="coupon-banner" role="status">
                        🎁 Tenés {userCoupons.length} {userCoupons.length === 1 ? 'cupón disponible' : 'cupones disponibles'}
                      </div>
                    )}
                    <div className="form-group coupon-selector">
                      <label className="form-label" htmlFor="coupon-select">
                        <span className="label-icon">.</span>
                        Cupón de descuento
                      </label>
                      <select
                        id="coupon-select"
                        value={selectedCouponId ?? ''}
                        onChange={(e) => setSelectedCouponId(e.target.value ? Number(e.target.value) : null)}
                        className="form-input"
                        disabled={userCoupons.length === 0}
                      >
                        <option value="">
                          {userCoupons.length === 0 ? 'Sin cupones disponibles' : 'Sin cupón'}
                        </option>
                        {userCoupons.map((uc) => (
                          <option key={uc.id} value={uc.id}>
                            Cupón - {uc.coupon.discount}% off
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              {selectedCouponId !== null && discountPercent > 0 && (
                <div className="summary-item coupon-discount">
                  <span>Descuento:</span>
                  <strong>-{discountPercent}% (-${discountAmount})</strong>
                </div>
              )}
              <div className="summary-item">
                <span>Total:</span>
                <strong>${totalWithDiscount}</strong>
              </div>
              {pitch.business?.schedule && pitch.business.schedule.some(s => s.open !== null) && (
                <div className="summary-item">
                  <span>Horario negocio:</span>
                  <strong>
                    {(() => {
                      if (date) {
                        const dayHours = getScheduleForDate(pitch.business!.schedule, date);
                        return dayHours ? `${dayHours.open} - ${dayHours.close}` : 'Cerrado';
                      }
                      const openDays = pitch.business!.schedule.filter(s => s.open !== null).length;
                      return `${openDays} días/semana`;
                    })()}
                  </strong>
                </div>
              )}
              {date && selectedTime && (
                <>
                  <div className="summary-item">
                    <span>Fecha seleccionada:</span>
                    <strong>{formatDateOnly(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong>
                  </div>
                  <div className="summary-item">
                    <span>Horario seleccionado:</span>
                    <strong>{timeSlots.find(slot => slot.time === selectedTime)?.label}</strong>
                  </div>
                  <div className="summary-item availability-status">
                    <span>Disponibilidad:</span>
                    <strong className="available">
                      Disponible
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div className="deposit-notice" role="note">
              <FaExclamationTriangle className="deposit-notice__icon" aria-hidden="true" />
              <p className="deposit-notice__text">
                La seña no es reembolsable en caso de cancelación.
              </p>
            </div>

            <div className="form-actions">
              <button 
                type="button" 
                onClick={() => navigate('/reserve-pitch')} 
                className="btn btn-secondary"
                disabled={submitting}
              >
                Cancelar
              </button>
              <button 
                type="submit" 
                className="btn btn-primary"
                disabled={submitting || !date || !selectedTime || !isTimeSlotAvailable(date, selectedTime) || timeSlots.length === 0}
              >
                {submitting ? (
                  <>
                    <span className="button-spinner"></span>
                    Procesando reserva...
                  </>
                ) : timeSlots.length === 0 ? (
                  <>
                    <span className="button-icon">⚠️</span>
                    {dayStatus === 'closed' ? 'Negocio cerrado este día' : 'Horario no disponible'}
                  </>
                ) : (
                  <>
                    <span className="button-icon">.</span>
                    Confirmar Reserva - ${totalWithDiscount}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
