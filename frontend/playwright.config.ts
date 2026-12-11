import { defineConfig, devices } from '@playwright/test'

/**
 * End-to-end tests against the real stack: Django with a fresh SQLite database and the
 * demo seed, and the production build of the frontend (vite preview proxies /api).
 */
const PYTHON = process.env.PYTHON ?? 'python'
const DJANGO_PORT = 8001
const DB = 'sqlite:///e2e.sqlite3'

export default defineConfig({
  testDir: './e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    locale: 'pl-PL',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: `${PYTHON} -c "import pathlib; pathlib.Path('e2e.sqlite3').unlink(missing_ok=True)" && ${PYTHON} manage.py migrate -v0 && ${PYTHON} manage.py seed_demo --days 7 && ${PYTHON} manage.py runserver 127.0.0.1:${DJANGO_PORT} --noreload`,
      cwd: '..',
      url: `http://127.0.0.1:${DJANGO_PORT}/health/`,
      env: {
        DEBUG: '1',
        DATABASE_URL: DB,
        THROTTLE_ANON: '10000/day',
        THROTTLE_USER: '10000/day',
        THROTTLE_GUEST: '1000/hour',
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npm run build && npx vite preview --port 4173 --strictPort',
      url: 'http://localhost:4173',
      env: { API_TARGET: `http://127.0.0.1:${DJANGO_PORT}` },
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
})
