import { test, expect } from '@playwright/test';

test.describe('Login', () => {
  test('admin inicia sesión, es redirigido y el nav se actualiza sin reload', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel(/Correo electrónico/i).fill('admin@sistema.com');
    await page.getByLabel(/Contraseña/i).fill('admin123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    // El LoginPage redirige a /reserve-pitch/ (o al ?redirect= indicado).
    await expect(page).toHaveURL(/\/reserve-pitch\/?$/);

    // El nav debe reflejar la sesión sin recargar la página.
    await expect(page.locator('.homeHeader .nav-user-chip')).toHaveText('Administrador');
    await expect(page.getByRole('link', { name: 'Cerrar sesión' })).toBeVisible();
  });
});
