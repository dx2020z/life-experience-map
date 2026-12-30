import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SYNC_FILE_NAME } from '../src/sync/SyncAdapter';

test('两台设备通过模拟 Gist 交换真实加密信封，二次编辑可上传并读回', async ({ browser }) => {
  test.setTimeout(110_000);
  const remote: { id: string; files: Record<string, { content: string }> } = {
    id: 'test-space',
    files: {},
  };
  const writes: string[] = [];
  async function device(w: number) {
    const context: BrowserContext = await browser.newContext({
      viewport: { width: w, height: w === 375 ? 812 : 900 },
      serviceWorkers: 'block',
    });
    await context.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin === 'http://127.0.0.1:4173') return route.continue();
      if (
        url.origin !== 'https://api.github.com' ||
        !['/gists', '/gists/test-space'].includes(url.pathname)
      )
        return route.abort();
      if (req.method() === 'POST' || req.method() === 'PATCH') {
        const data = req.postDataJSON();
        if (req.method() === 'POST') expect(data.public).toBe(false);
        remote.files = data.files;
        writes.push(req.method());
      }
      await route.fulfill({ status: 200, json: remote });
    });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/');
    await page.getByTestId('star-map').waitFor();
    return page;
  }
  const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
  async function setup(p: Page, link: boolean) {
    await button(p, '设置').click();
    if (link) await button(p, '连接已有星图').click();
    await p.locator('#sync-token').fill('test-token');
    await p.locator('#sync-pass').fill('test-passphrase');
    if (link) await p.locator('#sync-gist').fill(remote.id);
  }
  async function story(p: Page) {
    await button(p, '打开搜索').click();
    await p.getByRole('combobox', { name: '搜索体验' }).fill('观星');
    await p.getByRole('option').first().click();
    await expect(p.locator('.entry-head h2')).toHaveText('观星');
    return p.locator('#story');
  }
  const a = await device(1440);
  const b = await device(375);
  try {
    const first = await story(a);
    await button(a, '已点亮').click();
    await first.fill('观星示例一');
    await a.locator('#aside-note').fill('只有设备知道');
    await a.locator('#why').fill('想保留记忆');
    await button(a, '记一次经历').click();
    await a.locator('#visit-date').fill('2024-08-13');
    await a.getByLabel('这次的故事').fill('同行者看见流星');
    await button(a, '保存这次经历').click();
    await setup(a, false);
    await button(a, '立即同步').click();
    await expect(a.locator('#sync-gist')).toHaveValue(remote.id);
    const encrypted = remote.files[SYNC_FILE_NAME]!.content;
    expect(JSON.parse(encrypted).v).toBe(1);
    expect(encrypted).not.toContain('观星示例一');
    await setup(b, true);
    await b.getByTestId('verify-sync').click();
    await expect(b.getByTestId('verify-result')).toContainText('连接正常');
    await button(b, '立即同步').click();
    await expect(b.getByTestId('settings-panel')).toContainText('无需推送');
    const entry = await story(b);
    await expect(entry).toHaveValue('观星示例一');
    await expect(b.locator('#aside-note')).toHaveValue('只有设备知道');
    await expect(b.locator('#why')).toHaveValue('想保留记忆');
    await expect(b.locator('.visit-book')).toContainText('同行者看见流星');
    await entry.fill('观星示例二');
    await button(b, '设置').click();
    await button(b, '立即同步').click();
    await expect(b.getByTestId('settings-panel')).toContainText('已合并并推送');
    expect(remote.files[SYNC_FILE_NAME]!.content).not.toContain('观星示例二');
    await a.reload();
    await button(a, '设置').click();
    await expect(a.locator('#sync-gist')).toHaveValue(remote.id);
    await a.getByTestId('verify-sync').click();
    await expect(a.getByTestId('verify-result')).toContainText('连接正常');
    await button(a, '立即同步').click();
    await expect(a.getByTestId('settings-panel')).toContainText('无需推送');
    await expect(await story(a)).toHaveValue('观星示例二');
    expect(writes).toEqual(['POST', 'PATCH']);
  } finally {
    await b.context().close();
    await a.context().close();
  }
});
