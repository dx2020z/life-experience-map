import { test, expect, type Page } from '@playwright/test';
const star = 'exp.nature.stargazing';
const named = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const point = (page: Page, id: string) => page.getByTestId('node-' + id).locator('.node-hit');
async function home(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('star-map')).toBeVisible();
  await expect(page.locator('.sky-cat')).toHaveCount(17);
}
test('隐藏后筛选、搜索、详情和列表使用相同可见范围', async ({ page }) => {
  await home(page);
  await point(page, star).click();
  await named(page, '隐藏').click();
  await expect(page.getByTestId('detail-drawer')).toHaveCount(0);
  await expect(page.locator('.experience')).toHaveCount(259);
  await named(page, '打开搜索').click();
  await page.getByRole('combobox').fill('观星');
  await expect(page.getByRole('option').filter({ hasText: /^观星自然/ })).toHaveCount(0);
  await named(page, '关闭搜索').click();
  await named(page, '列表').click();
  await expect(page.getByTestId('list-view').getByText('观星', { exact: true })).toHaveCount(0);
  await page.locator('.sky-cat').filter({ hasText: '自然与户外' }).click();
  await expect(page.locator('.experience')).toHaveCount(19);
  await named(page, '星团列表').click();
  await expect(page.locator('.island-item')).toHaveCount(19);
  await page.getByTestId('island-node-exp.nature.meteor-shower').click();
  await expect(page.getByTestId('detail-drawer').getByText('观星', { exact: true })).toHaveCount(0);
  await named(page, '星图').click();
  await named(page, '筛选').click();
  await page.getByLabel('显示已隐藏的体验').check();
  await expect(page.locator('.experience')).toHaveCount(260);
  await named(page, '隐藏').click();
  await expect(page.locator('.experience')).toHaveCount(1);
  await expect(point(page, star)).toBeVisible();
  await named(page, '重置全部筛选').click();
  await expect(page.locator('.experience')).toHaveCount(259);
});
test('切换星体时不保留删除确认和证据草稿，恢复后可续写', async ({ page }) => {
  await home(page);
  await point(page, star).click();
  await named(page, '已点亮').click();
  await page.locator('#story').fill('星光');
  await page.locator('.entry summary').click();
  await page.getByLabel('证据内容').fill('草稿');
  await named(page, '删除这条记录').click();
  await expect(named(page, '确认删除')).toBeVisible();
  await page
    .getByTestId('detail-drawer')
    .getByRole('button', { name: /流星雨守夜/ })
    .first()
    .click();
  await expect(named(page, '确认删除')).toHaveCount(0);
  // The next experience has no record. Explicitly choose its state before editing.
  await expect(page.locator('#story')).toHaveCount(0);
  await named(page, '想探索').click();
  await expect(page.locator('#story')).toHaveValue('');
  await page.locator('.entry summary').click();
  await expect(page.getByLabel('证据内容')).toHaveValue('');
  await named(page, '关闭详情').click();
  await point(page, star).click();
  await named(page, '删除这条记录').click();
  await named(page, '确认删除').click();
  await point(page, star).click();
  await named(page, '恢复这条记录').click();
  await expect(page.locator('#story')).toHaveValue('星光');
  await page.locator('#story').fill('新的故事');
  await page.waitForTimeout(400);
  await page.reload();
  await point(page, star).click();
  await expect(page.locator('#story')).toHaveValue('新的故事');
});
test('触屏进入星团、点亮、切换底栏、查看星轨及筛选', async ({ browser }) => {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    baseURL: 'http://127.0.0.1:4173',
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  try {
    await home(page);
    await page.locator('.sky-cat').filter({ hasText: '自然' }).tap();
    await expect(page.locator('.experience')).toHaveCount(20);
    await point(page, star).tap();
    await named(page, '已点亮').tap();
    await named(page, '展开故事').tap();
    await expect(page.getByRole('dialog')).toHaveClass(/expanded/);
    await named(page, '设置').tap();
    await expect(page.getByTestId('detail-drawer')).toHaveCount(0);
    await named(page, '连接已有星图').tap();
    await expect(page.locator('#sync-gist')).toBeVisible();
    await named(page, '桥接').tap();
    await expect(page.getByTestId('bridge-panel')).toBeVisible();
    await named(page, '星图').tap();
    await named(page, '查看我的星轨').tap();
    await expect(page.locator('.memories circle')).toHaveCount(1);
    await named(page, '收起我的星轨').tap();
    await named(page, '筛选').tap();
    await named(page, '自然与户外').tap();
    await page.getByLabel('成本上限').fill('1');
    const n = await page.locator('.experience').count();
    expect(n).toBeLessThan(20);
    await named(page, '查看 ' + n + ' 个体验').tap();
    await page.locator('.sky-cat').filter({ hasText: '自然' }).tap();
    await named(page, '星团列表').tap();
    await expect(page.locator('.island-item')).toHaveCount(n);
  } finally {
    await ctx.close();
  }
});
test('拖拽不会选星，缩放、键盘和跨星团连接可用', async ({ page }) => {
  await home(page);
  const svg = page.locator('.universe');
  const start = await point(page, star).boundingBox();
  if (!start) throw new Error('missing star');
  const x = start.x + start.width / 2,
    y = start.y + start.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 40, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId('detail-drawer')).toHaveCount(0);
  await expect(page.getByTestId('island-back')).toHaveCount(0);
  await named(page, '放大').click();
  await expect(svg.locator(':scope > g').first()).not.toHaveAttribute(
    'transform',
    'translate(0,0) scale(1)',
  );
  await named(page, '重置视图').click();
  await point(page, star).focus();
  await expect(page.getByTestId('star-tip')).toContainText('观星');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('detail-drawer')).toBeVisible();
  await expect(svg.locator('.sky-lines circle').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('detail-drawer')).toHaveCount(0);
});
