import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, DEFAULT_TIMEOUT_MS, TIMEOUT_ERROR_MESSAGE } from './api';

// fetch que nunca resuelve por sí solo: sólo rechaza cuando el AbortSignal se dispara.
function createHangingFetch() {
  return vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      })
  );
}

describe('api timeout', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('aborta la request y lanza un mensaje amigable al vencer el timeout default', async () => {
    const fetchMock = createHangingFetch();
    vi.stubGlobal('fetch', fetchMock);

    const promise = api.get('/slow');
    const rejection = expect(promise).rejects.toThrow(TIMEOUT_ERROR_MESSAGE);

    await vi.advanceTimersByTimeAsync(DEFAULT_TIMEOUT_MS);
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('permite override del timeout por llamada', async () => {
    const fetchMock = createHangingFetch();
    vi.stubGlobal('fetch', fetchMock);

    const promise = api.get('/slow', undefined, { timeoutMs: 25 });
    const rejection = expect(promise).rejects.toThrow(TIMEOUT_ERROR_MESSAGE);

    await vi.advanceTimersByTimeAsync(25);
    await rejection;

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('no aborta requests que responden antes del timeout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ data: { ok: true } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    await expect(api.get<{ ok: boolean }>('/fast')).resolves.toEqual({ ok: true });
  });

  it('respeta la cancelación externa sin convertirla en timeout', async () => {
    vi.stubGlobal('fetch', createHangingFetch());

    const controller = new AbortController();
    const promise = api.get('/cancel', undefined, { signal: controller.signal });

    controller.abort();

    await expect(promise).rejects.toBeInstanceOf(DOMException);
  });
});
