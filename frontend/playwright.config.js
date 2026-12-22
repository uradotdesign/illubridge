import { defineConfig } from '@playwright/test';
import { env } from 'node:process';

const port = Number(env.PLAYWRIGHT_PORT || 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PLAYWRIGHT_PORT');
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  use: { baseURL },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort',
    url: baseURL,
  },
});
