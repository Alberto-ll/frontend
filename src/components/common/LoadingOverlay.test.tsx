import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import LoadingOverlay from './LoadingOverlay';

describe('LoadingOverlay', () => {
  it('no renderiza nada cuando visible es false', () => {
    const { container } = render(<LoadingOverlay visible={false} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('muestra el mensaje por defecto cuando visible es true', () => {
    render(<LoadingOverlay visible />);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Cargando...')).toBeInTheDocument();
  });

  it('muestra el mensaje personalizado', () => {
    render(<LoadingOverlay visible message="Ingresando..." />);

    expect(screen.getByText('Ingresando...')).toBeInTheDocument();
  });
});
