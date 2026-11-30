import { defineConfig, devices } from '@playwright/test';

const web = 'http://127.0.0.1:3100';
const api = 'http://127.0.0.1:4191/api/v1';

export default defineConfig({
  testDir: './e2e-http',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: web, locale: 'ko-KR', timezoneId: 'Asia/Seoul', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'mobile-webkit', use: devices['iPhone 13'] },
  ],
  webServer: [
    {
      cwd: '../server',
      command: 'node dist/main.js',
      url: api + '/health',
      env: {
        NODE_ENV: 'development',
        PORT: '4191',
        LISTEN_HOST: '127.0.0.1',
        WEB_ORIGIN: web,
        WEB_PUBLIC_URL: web,
        API_PUBLIC_URL: api,
        MAIL_DELIVERY: 'disabled',
      },
      timeout: 60_000,
    },
    { command: 'pnpm exec next start --hostname 127.0.0.1 --port 3100', url: web, timeout: 90_000 },
  ],
});
