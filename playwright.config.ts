import { defineConfig } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar backend/.env si existe, para que los tests e2e puedan reutilizar las
// credenciales del admin sembrado por el backend. En CI o en un clone limpio el
// archivo puede no existir: no debe romper la carga de la config (R3).
// `process.loadEnvFile` (Node >= 20.12) respeta las variables ya presentes en el
// entorno, por lo que lo definido por CI tiene prioridad sobre el archivo.
const backendEnvPath = path.resolve(__dirname, '../backend/.env');
if (fs.existsSync(backendEnvPath)) {
  try {
    process.loadEnvFile(backendEnvPath);
  } catch (error) {
    console.warn('⚠️  No se pudo cargar backend/.env para e2e:', error);
  }
}

// Mapear ADMIN_* → TEST_ADMIN_* solo si están definidos (R4). Si no, eliminar
// cualquier TEST_ADMIN_* previo para evitar que quede el string "undefined".
if (process.env.ADMIN_EMAIL) {
  process.env.TEST_ADMIN_EMAIL = process.env.ADMIN_EMAIL;
} else {
  delete process.env.TEST_ADMIN_EMAIL;
}

if (process.env.ADMIN_PASSWORD) {
  process.env.TEST_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
} else {
  delete process.env.TEST_ADMIN_PASSWORD;
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  webServer: [
    {
      // El tsbuildinfo va a /tmp para no ensuciar el artefacto versionado del backend.
      command:
        'npm --prefix ../backend run build -- --tsBuildInfoFile /tmp/opencode/backend.tsbuildinfo && npm --prefix ../backend run start',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
