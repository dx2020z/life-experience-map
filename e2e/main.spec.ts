import { test, expect } from '@playwright/test';

/**
 * 主流程 E2E：
 * 1. 首页渲染星图且节点数 = 260（或体验库节点数）
 * 2. 点击节点 → 点亮 → 写故事 → 刷新后仍在
 * 3. 筛选「成本 ≤ 1」结果数变化
 * 4. 375px 移动端视口无横向滚动
 * 5. 未配置同步时不会请求 api.github.com
 */

test.describe('人生体验星图 主流程', () => {
  test('首页渲染星图与全部节点', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('star-map')).toBeVisible();
    await expect(page.getByRole('heading', { name: '人生体验星图' })).toHaveCount(0);
    // 顶栏品牌文字
    await expect(page.getByText('人生体验星图').first()).toBeVisible();
    const nodes = page.locator('[data-testid^="node-exp."]');
    await expect(nodes).toHaveCount(260);
    await expect(page.getByText('体验 260 条')).toBeVisible();
  });

  test('点亮节点、写故事并刷新后保留', async ({ page }) => {
    await page.goto('/');
    const firstNode = page.locator('[data-testid^="node-exp."]').first();
    await firstNode.locator('circle.node-hit').click();
    await expect(page.getByTestId('detail-drawer')).toBeVisible();
    await page.getByRole('button', { name: '已点亮', exact: true }).click();
    await expect(page.getByRole('status').first()).toContainText('已点亮');
    const story = page.locator('#story');
    await story.fill('第一次看到这样的体验地图');
    await page.waitForTimeout(300);
    await page.reload();
    await expect(page.getByText('已点亮 1')).toBeVisible();
    // 重新打开同一个节点，故事仍在
    await firstNode.locator('circle.node-hit').click();
    await expect(page.locator('#story')).toHaveValue('第一次看到这样的体验地图');
  });

  test('筛选成本 ≤ 1 后结果数变化', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-testid^="node-exp."]')).toHaveCount(260);
    const before = await page.locator('[data-testid^="node-exp."]').count();
    await page.getByRole('button', { name: '筛选', exact: true }).click();
    await expect(page.getByTestId('filter-panel')).toBeVisible();
    const slider = page.getByLabel('成本上限');
    await slider.fill('1');
    await page.waitForTimeout(300);
    const after = await page.locator('[data-testid^="node-exp."]').count();
    expect(after).toBeLessThan(before);
    await expect(page.getByText(`匹配 ${after} 个体验`)).toBeVisible();
  });

  test('375px 移动端无横向滚动', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByTestId('star-map')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await expect(page.getByRole('navigation', { name: '底部导航' })).toBeVisible();
    await page.getByRole('button', { name: '列表', exact: true }).click();
    await expect(page.getByTestId('list-view')).toBeVisible();
  });

  test('新建体验弹窗在桌面和手机上都可见并可创建', async ({ page }) => {
    await page.goto('/');
    // 桌面
    await page.getByRole('button', { name: '+ 新建体验', exact: true }).click();
    const form = page.locator('.custom-dialog__form');
    await expect(form).toBeVisible();
    const desktopBox = await form.boundingBox();
    expect(desktopBox?.width ?? 0).toBeGreaterThan(300);
    await page.getByRole('button', { name: '取消', exact: true }).click();
    // 手机宽度：弹窗不能被 .side-panel 规则隐藏
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: '+ 新建体验', exact: true }).click();
    await expect(form).toBeVisible();
    const mobileBox = await form.boundingBox();
    expect(mobileBox?.height ?? 0).toBeGreaterThan(300);
    await page.locator('#cn-name').fill('夜间看流星');
    await page.getByRole('button', { name: '创建', exact: true }).click();
    await expect(page.locator('.custom-dialog')).toHaveCount(0);
    await expect(page.locator('[data-testid^="node-custom:"]')).toHaveCount(1);
  });

  test('同步设置里有「检查连接」和凭据指纹，检查无编号时给出提示', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '设置', exact: true }).click();
    await expect(page.getByTestId('verify-sync')).toBeVisible();
    await page.locator('#sync-token').fill('ghp_example_token_for_ui_check_000000');
    await page.locator('#sync-pass').fill('example-passphrase-123');
    await page.getByRole('button', { name: '保存本机凭据', exact: true }).click();
    await expect(page.locator('.fp').first()).toHaveText(/^[0-9a-f]{8}$/);
    await page.getByTestId('verify-sync').click();
    await expect(page.getByTestId('verify-result')).toContainText('还没有同步编号');
  });

  test('未配置同步时零 GitHub 请求', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('api.github.com')) requests.push(req.url());
    });
    await page.goto('/');
    await page.waitForTimeout(800);
    expect(requests).toEqual([]);
  });

  test('导出备份 并导入恢复（跨上下文）', async ({ browser }, testInfo) => {
    const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page1 = await ctx1.newPage();
    await page1.goto('http://127.0.0.1:4173/');
    // 先点亮一个节点
    const firstNode = page1.locator('[data-testid^="node-exp."]').first();
    await firstNode.locator('circle.node-hit').click();
    await page1.getByRole('button', { name: '已点亮', exact: true }).click();
    await page1.waitForTimeout(300);
    // 设置 → 导出
    await page1.getByRole('button', { name: '设置', exact: true }).click();
    const downloadPromise = page1.waitForEvent('download');
    await page1.getByRole('button', { name: '导出备份' }).click();
    const download = await downloadPromise;
    // 关闭上下文后 Playwright 会清掉临时下载文件，先另存到测试产物目录
    const savedPath = testInfo.outputPath('export.json');
    await download.saveAs(savedPath);
    await ctx1.close();

    // 全新上下文（等价于新设备/清空后的浏览器）导入
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page2 = await ctx2.newPage();
    await page2.goto('http://127.0.0.1:4173/');
    await expect(page2.getByText('已点亮 0')).toBeVisible();
    await page2.getByRole('button', { name: '设置', exact: true }).click();
    await page2.getByLabel('导入模式').selectOption('merge');
    await page2.locator('input[type=file]').setInputFiles(savedPath);
    await page2.waitForTimeout(600);
    await expect(page2.getByText('已点亮 1')).toBeVisible();
    await ctx2.close();
  });
});
