import { test, expect } from '@playwright/test';

test.describe('Login', () => {
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;

  test('admin inicia sesión, es redirigido y el nav se actualiza sin reload', async ({ page }) => {
    // Sin credenciales configuradas no hay forma determinista de validar el
    // login: el test se saltea en lugar de usar credenciales hardcodeadas.
    if (!adminEmail || !adminPassword) {
      test.skip(true, 'TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD no definidas');
      return;
    }

    await page.goto('/login');

    await page.getByLabel(/Correo electrónico/i).fill(adminEmail);
    await page.getByLabel(/Contraseña/i).fill(adminPassword);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();

    // El LoginPage redirige a /reserve-pitch/ (o al ?redirect= indicado).
    await expect(page).toHaveURL(/\/reserve-pitch\/?$/);

    // El nav debe reflejar la sesión sin recargar la página.
    // El nombre coincide con el seed del backend: 'Administrador'.
    await expect(page.locator('.homeHeader .nav-user-chip')).toHaveText('Administrador');
    await expect(page.getByRole('link', { name: 'Cerrar sesión' })).toBeVisible();
  });
});
