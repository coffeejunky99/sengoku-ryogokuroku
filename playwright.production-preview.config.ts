import { defineConfig } from '@playwright/test';

import base from './playwright.config';

const customChromium = process.env.CHROMIUM_PATH;

export default defineConfig({
  ...base,
  testDir: './e2e/production-preview',
  reporter: 'list',
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:4174',
    ...(customChromium ? {
      launchOptions: {
        executablePath: customChromium,
        args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      },
    } : {}),
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: false,
  },
});
