import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConfirmDialog from './ConfirmDialog';

describe('ConfirmDialog', () => {
  const defaultProps = {
    isOpen: true,
    title: 'Título de prueba',
    message: 'Mensaje de prueba',
    type: 'danger' as const,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };

  it('no renderiza si isOpen=false', () => {
    render(<ConfirmDialog {...defaultProps} isOpen={false} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renderiza título, mensaje y botones si isOpen=true', () => {
    render(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Título de prueba')).toBeInTheDocument();
    expect(screen.getByText('Mensaje de prueba')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
  });

  it('click en "Cancelar" llama onCancel', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onCancel={onCancel} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('click en "Confirmar" llama onConfirm', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('tecla ESC llama onCancel', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onCancel={onCancel} />);

    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('click en overlay llama onCancel', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onCancel={onCancel} />);

    // Click en el overlay (elemento con clase confirm-dialog-overlay)
    const overlay = document.querySelector('.confirm-dialog-overlay')!;
    await user.click(overlay);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('no cierra con ESC si isLoading=true', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onCancel={onCancel} isLoading={true} />);

    await user.keyboard('{Escape}');
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('no cierra con click en overlay si isLoading=true', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} onCancel={onCancel} isLoading={true} />);

    const overlay = document.querySelector('.confirm-dialog-overlay')!;
    await user.click(overlay);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('renderiza icono correcto según type', () => {
    const { rerender } = render(<ConfirmDialog {...defaultProps} type="danger" />);
    // El icono está dentro de un elemento con aria-hidden
    const iconContainer = document.querySelector('.confirm-dialog-icon');
    expect(iconContainer).toBeInTheDocument();
    expect(iconContainer).toHaveAttribute('aria-hidden', 'true');

    rerender(<ConfirmDialog {...defaultProps} type="success" />);
    expect(document.querySelector('.confirm-dialog-icon')).toBeInTheDocument();
  });

  it('muestra loadingText si isLoading=true', () => {
    render(<ConfirmDialog {...defaultProps} isLoading={true} loadingText="Eliminando..." />);
    expect(screen.getByRole('button', { name: 'Eliminando...' })).toBeInTheDocument();
  });

  it('los botones están deshabilitados cuando isLoading=true', () => {
    render(<ConfirmDialog {...defaultProps} isLoading={true} />);
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Procesando...' })).toBeDisabled();
  });

  it('focus trap funciona: Tab cicla dentro del modal', async () => {
    const user = userEvent.setup();
    render(<ConfirmDialog {...defaultProps} />);

    // El primer botón (Cancelar) debería tener focus inicialmente por firstElement?.focus()
    const cancelBtn = screen.getByRole('button', { name: 'Cancelar' });
    const confirmBtn = screen.getByRole('button', { name: 'Confirmar' });

    expect(document.activeElement).toBe(cancelBtn);

    // Tab desde Cancel → Confirm
    await user.tab();
    expect(document.activeElement).toBe(confirmBtn);

    // Tab desde Confirm → wrap around a Cancel (focus trap)
    await user.tab();
    expect(document.activeElement).toBe(cancelBtn);
  });

  it('accessibility attributes presentes', () => {
    render(<ConfirmDialog {...defaultProps} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'confirm-dialog-title');
    expect(dialog).toHaveAttribute('aria-describedby', 'confirm-dialog-message');

    const title = screen.getByText('Título de prueba');
    expect(title).toHaveAttribute('id', 'confirm-dialog-title');

    const message = screen.getByText('Mensaje de prueba');
    expect(message).toHaveAttribute('id', 'confirm-dialog-message');
  });

  it('usa textos personalizados para confirmText y cancelText', () => {
    render(
      <ConfirmDialog
        {...defaultProps}
        confirmText="Sí, eliminar"
        cancelText="No, mantener"
      />,
    );
    expect(screen.getByRole('button', { name: 'Sí, eliminar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'No, mantener' })).toBeInTheDocument();
  });

  it('aplica la clase CSS correcta según type en el header', () => {
    const { rerender } = render(<ConfirmDialog {...defaultProps} type="danger" />);
    const header = document.querySelector('.confirm-dialog-header');
    expect(header).toHaveClass('confirm-dialog-danger');

    rerender(<ConfirmDialog {...defaultProps} type="success" />);
    expect(header).toHaveClass('confirm-dialog-success');

    rerender(<ConfirmDialog {...defaultProps} type="warning" />);
    expect(header).toHaveClass('confirm-dialog-warning');

    rerender(<ConfirmDialog {...defaultProps} type="info" />);
    expect(header).toHaveClass('confirm-dialog-info');
  });
});
