import { useEffect, useRef, useState } from 'react';
import { paymentService } from '../services';
import type { PaymentSnapshot } from '../types/paymentType';
import { resolvePaymentError } from '../utils/paymentError';

/**
 * Verificación de pagos por polling.
 *
 * El backend no recibe webhooks ni configura `back_urls` en MercadoPago: la
 * única forma de saber si un pago se acreditó es consultar
 * GET /api/payments/check/:reservationId, que consulta la API de MP y
 * reconcilia la reserva.
 *
 * Este hook centraliza ese polling para que tanto la pantalla de retorno como
 * "Mis reservas" usen la misma lógica y se limpien al desmontar.
 */

export type PaymentVerificationState =
  | 'verifying'
  | 'approved'
  | 'rejected'
  | 'in_process'
  | 'conflict'
  | 'pending'
  | 'error';

/**
 * Mensaje para un `Payment` en estado `conflict`: el cobro quedó en revisión
 * manual y solo soporte puede resolverlo. Se comparte para que todas las
 * pantallas informen lo mismo, siempre con el id de reserva como referencia.
 */
export function paymentConflictMessage(reservationId: number): string {
  return `Tu pago está siendo revisado. Por favor contactá a soporte con el ID de tu reserva: ${reservationId}`;
}

export interface PaymentVerificationResult {
  state: PaymentVerificationState;
  snapshot?: PaymentSnapshot;
  message?: string;
}

export interface UsePaymentVerificationOptions {
  /** Intervalo entre consultas (ms). */
  intervalMs?: number;
  /** Tiempo máximo de polling por reserva (ms). */
  timeoutMs?: number;
  /** Se invoca una única vez por reserva cuando el polling concluye. */
  onResolved?: (result: PaymentVerificationResult) => void;
}

const DEFAULT_INTERVAL_MS = 5_000;
const DEFAULT_TIMEOUT_MS = 30_000;

/** Estados de reserva en los que todavía se espera un pago. */
const AWAITING_PAYMENT_STATUSES = new Set(['pendiente_pago', 'listo_pagar']);

/** El cliente `api` adjunta el status HTTP al body del error como `_status`. */
function errorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && '_status' in error) {
    const status = (error as { _status?: unknown })._status;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

function errorMessage(error: unknown): string {
  const status = errorStatus(error);

  if (status === 404) return 'No encontramos la reserva indicada.';

  // Para el resto se muestra el mensaje real del backend (normalizando solo
  // los casos de hold vencido).
  return resolvePaymentError(error, 'No pudimos comunicarnos con el servidor.').message;
}

/**
 * Hace polling de `reservationIds` hasta que cada reserva se resuelva o hasta
 * agotar `timeoutMs`.
 *
 * Una reserva se considera resuelta cuando:
 *  - aparece un `Payment` con estado `approved`;
 *  - aparece un `Payment` con estado `conflict` (requiere revisión manual:
 *    no cambia solo, así que el polling se detiene y se reporta);
 *  - la reserva dejó de estar en `pendiente_pago` / `listo_pagar`;
 *  - la consulta falla (estado `error`);
 *  - se alcanza el timeout (estado `pending`).
 *
 * Si aparece un `Payment` en `in_process`, se refleja ese estado pero la
 * reserva NO se resuelve: se sigue consultando hasta la acreditación o el
 * timeout (nunca se reporta como expirada mientras el pago esté en proceso).
 *
 * Cada reserva se resuelve una sola vez: los ids resueltos no se vuelven a
 * consultar aunque la lista de entrada cambie.
 */
export function usePaymentVerification(
  reservationIds: number[],
  options: UsePaymentVerificationOptions = {}
): Record<number, PaymentVerificationResult> {
  const { intervalMs = DEFAULT_INTERVAL_MS, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const [results, setResults] = useState<Record<number, PaymentVerificationResult>>({});
  const resolvedIdsRef = useRef<Set<number>>(new Set());
  const onResolvedRef = useRef(options.onResolved);

  useEffect(() => {
    onResolvedRef.current = options.onResolved;
  }, [options.onResolved]);

  // Clave estable: evita reiniciar el polling cuando el array es un literal nuevo.
  const idsKey = reservationIds.join(',');

  useEffect(() => {
    const pendingIds = idsKey
      ? idsKey
          .split(',')
          .map(Number)
          .filter((id) => Number.isInteger(id) && id > 0 && !resolvedIdsRef.current.has(id))
      : [];

    if (pendingIds.length === 0) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
    const inFlight = new Set<number>();
    // Último snapshot observado por reserva. Al agotarse el timeout el estado
    // final se deriva de ese snapshot (no se acumula el indicador in_process),
    // así un pago que pasó de in_process a rejected no se reporta como
    // in_process.
    const lastSnapshots = new Map<number, PaymentSnapshot>();

    setResults((prev) => {
      const next = { ...prev };
      for (const id of pendingIds) next[id] = { state: 'verifying' };
      return next;
    });

    const finish = (id: number, result: PaymentVerificationResult): void => {
      if (resolvedIdsRef.current.has(id)) return;
      resolvedIdsRef.current.add(id);
      setResults((prev) => ({ ...prev, [id]: result }));
      onResolvedRef.current?.(result);
    };

    const pollOnce = async (id: number): Promise<void> => {
      if (inFlight.has(id)) return;
      inFlight.add(id);

      try {
        const snapshot = await paymentService.checkPayment(id);
        if (cancelled || resolvedIdsRef.current.has(id)) return;

        lastSnapshots.set(id, snapshot);

        // Un `Payment` en `conflict` requiere intervención manual (ej: aprobado
        // pero la reserva ya no admitía la transición): no vuelve a cambiar por
        // sí solo, así que se detiene el polling y se informa para que el
        // usuario contacte a soporte con el id de su reserva. Se evalúa antes
        // que `approved` para no enmascarar un conflicto cuando conviven ambos
        // estados (ej: seña aprobada + saldo en conflicto).
        if (snapshot.payments.some((payment) => payment.status === 'conflict')) {
          finish(id, { state: 'conflict', snapshot, message: paymentConflictMessage(id) });
          return;
        }

        if (snapshot.payments.some((payment) => payment.status === 'approved')) {
          finish(id, { state: 'approved', snapshot });
          return;
        }

        // Un cobro iniciado en MercadoPago todavía puede acreditarse. Se
        // refleja `in_process` SIN resolver la reserva: el polling continúa
        // hasta que se acredite o se agote el timeout. Nunca se reporta como
        // expirada/rechazada mientras el pago esté en proceso.
        if (snapshot.payments.some((payment) => payment.status === 'in_process')) {
          setResults((prev) => ({ ...prev, [id]: { state: 'in_process', snapshot } }));
          return;
        }

        // La reserva ya no espera pago: se resolvió sin aprobación (rechazo o
        // transición por otro flujo).
        if (!AWAITING_PAYMENT_STATUSES.has(snapshot.reservation.status)) {
          const rejected = snapshot.payments.some(
            (payment) => payment.status === 'rejected' || payment.status === 'cancelled'
          );
          finish(id, { state: rejected ? 'rejected' : 'pending', snapshot });
        }
      } catch (error) {
        if (cancelled || resolvedIdsRef.current.has(id)) return;
        // 429 (rate limit) es transitorio: no resolver la reserva, reintentar
        // en el próximo tick manteniendo el estado 'verifying'.
        if (errorStatus(error) === 429) return;
        finish(id, { state: 'error', message: errorMessage(error) });
      } finally {
        inFlight.delete(id);
      }
    };

    const allResolved = (): boolean =>
      pendingIds.every((id) => resolvedIdsRef.current.has(id));

    const stop = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (deadlineTimer !== undefined) {
        clearTimeout(deadlineTimer);
        deadlineTimer = undefined;
      }
    };

    const scheduleNext = (): void => {
      if (cancelled) return;
      timer = setTimeout(() => void tick(), intervalMs);
    };

    async function tick(): Promise<void> {
      if (cancelled) return;

      await Promise.all(
        pendingIds
          .filter((id) => !resolvedIdsRef.current.has(id))
          .map((id) => pollOnce(id))
      );

      if (cancelled) return;

      if (allResolved()) {
        stop();
        return;
      }

      scheduleNext();
    }

    // Corte duro a `timeoutMs`: no depende de que la última consulta termine.
    deadlineTimer = setTimeout(() => {
      if (cancelled) return;
      for (const id of pendingIds) {
        if (!resolvedIdsRef.current.has(id)) {
          const lastSnapshot = lastSnapshots.get(id);
          const hasInProcess =
            lastSnapshot?.payments.some((payment) => payment.status === 'in_process') ?? false;
          finish(id, hasInProcess ? { state: 'in_process' } : { state: 'pending' });
        }
      }
      stop();
    }, timeoutMs);

    void tick();

    return () => {
      cancelled = true;
      stop();
    };
  }, [idsKey, intervalMs, timeoutMs]);

  return results;
}
