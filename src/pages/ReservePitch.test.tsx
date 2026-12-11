import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ReservePitchPage from './ReservePitch';
import { pitchService } from '../services';
import type { ReservePitch } from '../types/reservePitchTypes';

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ userData: { id: 1, name: 'Test' }, token: 'token' }),
}));

vi.mock('react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('../services', () => ({
  pitchService: { getActive: vi.fn() },
}));

function makePitch(overrides: Partial<ReservePitch> = {}): ReservePitch {
  return {
    id: 1,
    rating: 4.5,
    size: '5v5',
    groundType: 'césped sintético',
    roof: true,
    price: 20000,
    business: { id: 1, businessName: 'Complejo' },
    createdAt: '2026-01-01',
    ...overrides,
  };
}

describe('ReservePitchPage - filtro de precio', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(pitchService.getActive).mockResolvedValue([makePitch()]);
  });

  it('no sobrescribe el precio máximo ingresado por el usuario', async () => {
    render(<ReservePitchPage />);

    // Esperar a que termine el fetch inicial y se rendericen las canchas.
    expect(await screen.findByText(/Complejo/)).toBeInTheDocument();

    const maxInput = screen.getByPlaceholderText('Máx');
    fireEvent.change(maxInput, { target: { value: '30000' } });

    // El filtro aplicado debe conservar exactamente el valor ingresado.
    await waitFor(() => {
      expect(pitchService.getActive).toHaveBeenCalledWith(
        expect.objectContaining({ priceMax: 30000 }),
        expect.anything(),
      );
    });

    // Aun después de recibir resultados con precios menores, el input no cambia.
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Máx')).toHaveValue(30000);
    });
  });
});
