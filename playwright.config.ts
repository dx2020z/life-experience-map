import { defineConfig } from '@playwright/test';

/**
 * E2E 配置：
 * - 使用本机已安装的 Chrome（channel: 'chrome'），不下载浏览器；
 * - webServer 用 `vite preview` 提供构建产物（含 PWA service worker），需要先 `pnpm build`。
 */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
