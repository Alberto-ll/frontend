import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router';
import InactiveBusinesses from './InactiveBusinesses';
import { businessService, localityService, userService } from '../../../services';
import type { BusinessData } from '../../../types/businessType';

vi.mock('../../../services', () => ({
  localityService: { getAll: vi.fn() },
  userService: { findAll: vi.fn() },
  businessService: { findInactive: vi.fn(), findAll: vi.fn(), activate: vi.fn() },
}));

const showNotification = vi.fn();

function makeBusiness(overrides: Partial<BusinessData> = {}): BusinessData {
  return {
    id: 1,
    businessName: 'Complejo Uno',
    address: 'Calle 1',
    averageRating: 4,
    reservationDepositPercentage: 0.2,
    active: false,
    schedule: [],
    locality: { id: 10, name: 'Centro' },
    owner: { id: 100, name: 'Dueño Uno' },
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/admin/business/inactiveBusinesses']}>
      <Routes>
        <Route element={<Outlet context={{ showNotification }} />}>
          <Route path="/admin/business/inactiveBusinesses" element={<InactiveBusinesses />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('InactiveBusinesses', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(localityService.getAll).mockResolvedValue([]);
    vi.mocked(userService.findAll).mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('usa findInactive y muestra los negocios inactivos', async () => {
    vi.mocked(businessService.findInactive).mockResolvedValue([makeBusiness()]);

    renderPage();

    expect(await screen.findByText('Complejo Uno')).toBeInTheDocument();
    expect(businessService.findInactive).toHaveBeenCalledTimes(1);
    expect(businessService.findAll).not.toHaveBeenCalled();
  });

  it('trata el 404 de findInactive como lista vacía y no como error', async () => {
    vi.mocked(businessService.findInactive).mockRejectedValue({
      _status: 404,
      message: 'There are no inactive businesses',
    });

    renderPage();

    expect(await screen.findByText('No hay negocios inactivos')).toBeInTheDocument();
    expect(screen.queryByText('No se pudieron cargar los negocios')).not.toBeInTheDocument();
    expect(showNotification).not.toHaveBeenCalled();
  });

  it('no muestra métricas en 0 durante la carga inicial', async () => {
    vi.mocked(businessService.findInactive).mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(await screen.findByText('Cargando negocios inactivos')).toBeInTheDocument();
    expect(screen.queryByText('Negocios inactivos')).not.toBeInTheDocument();
  });

  it('muestra la carga solo en la fila que se habilita', async () => {
    vi.mocked(businessService.findInactive).mockResolvedValue([
      makeBusiness({ id: 1, businessName: 'Complejo Uno' }),
      makeBusiness({ id: 2, businessName: 'Complejo Dos' }),
    ]);

    let resolveActivate!: (value: BusinessData) => void;
    vi.mocked(businessService.activate).mockReturnValue(
      new Promise<BusinessData>((resolve) => {
        resolveActivate = resolve;
      }),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Habilitar negocio Complejo Uno/ }));

    const activatingButton = screen.getByRole('button', { name: /Habilitando negocio Complejo Uno/ });
    expect(activatingButton).toBeDisabled();
    expect(activatingButton).toHaveTextContent('Habilitando...');
    expect(screen.getByRole('button', { name: /Habilitar negocio Complejo Dos/ })).toBeEnabled();
    expect(screen.queryByText('Cargando negocios inactivos')).not.toBeInTheDocument();

    resolveActivate(makeBusiness({ id: 1, businessName: 'Complejo Uno', active: true }));

    await waitFor(() => expect(screen.queryByText('Complejo Uno')).not.toBeInTheDocument());
    expect(screen.getByText('Complejo Dos')).toBeInTheDocument();
    expect(showNotification).toHaveBeenCalledWith(
      expect.stringContaining('Negocio habilitado'),
      'success',
    );
  });

  it('muestra un mensaje de error legible cuando falla la activación', async () => {
    vi.mocked(businessService.findInactive).mockResolvedValue([makeBusiness()]);
    vi.mocked(businessService.activate).mockRejectedValue({ message: 'No se pudo habilitar' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: /Habilitar negocio Complejo Uno/ }));

    await waitFor(() =>
      expect(showNotification).toHaveBeenCalledWith(
        'Error al habilitar negocio: No se pudo habilitar',
        'error',
      ),
    );
    expect(screen.getByRole('button', { name: /Habilitar negocio Complejo Uno/ })).toBeEnabled();
    expect(screen.getByText('Complejo Uno')).toBeInTheDocument();
  });
});
