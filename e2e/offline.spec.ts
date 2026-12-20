import { test, expect } from '@playwright/test';

/**
 * PWA 离线可用：先在线访问一次让 service worker 缓存资源，再断网刷新。
 * 注意：service worker 在 preview 构建产物上生效（vite-plugin-pwa generateSW）。
 */
test('PWA 离线刷新仍可打开', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByTestId('star-map')).toBeVisible();
  // 等待 service worker 就绪并缓存
  await page.evaluate(async () => {
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.ready;
    }
  });
  await page.waitForTimeout(1500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('star-map')).toBeVisible();
  await context.setOffline(false);
});
