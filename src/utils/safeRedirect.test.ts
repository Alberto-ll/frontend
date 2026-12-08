import { describe, it, expect } from 'vitest';
import { safeRedirect } from './safeRedirect';

describe('safeRedirect', () => {
  it('bloquea URLs maliciosas y permite sólo paths relativos internos', () => {
    // Bloqueados: se devuelve el destino por defecto.
    expect(safeRedirect('//evil.com')).toBe('/reserve-pitch');
    expect(safeRedirect('/\\evil.com')).toBe('/reserve-pitch');
    expect(safeRedirect('javascript:alert(1)')).toBe('/reserve-pitch');
    expect(safeRedirect('data:text/html')).toBe('/reserve-pitch');
    expect(safeRedirect('https://evil.com')).toBe('/reserve-pitch');

    // Bloqueados: caracteres de control (tab, newline, etc.)
    expect(safeRedirect('/\t/evil.com')).toBe('/reserve-pitch'); // tab
    expect(safeRedirect('/\n/evil.com')).toBe('/reserve-pitch'); // newline
    expect(safeRedirect('/\r/evil.com')).toBe('/reserve-pitch'); // carriage return

    // Valores ausentes/vacíos: destino por defecto.
    expect(safeRedirect(null)).toBe('/reserve-pitch');
    expect(safeRedirect(undefined)).toBe('/reserve-pitch');
    expect(safeRedirect('')).toBe('/reserve-pitch');

    // Válidos: se preservan intactos.
    expect(safeRedirect('/valid/path')).toBe('/valid/path');
    expect(safeRedirect('/path?query=1')).toBe('/path?query=1');
  });
});
