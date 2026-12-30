import { expect, test, type Page } from '@playwright/test';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
async function open(p: Page) {
  await p.goto('/');
  await expect(p.locator('.sky-cat')).toHaveCount(17);
}
const star = (page: Page) => page.getByTestId('node-exp.nature.stargazing').locator('.node-hit');
test('B 到 C 选星不丢失，选择星团并单项直达', async ({ page }) => {
  await open(page);
  const map = page.getByTestId('star-map');
  await expect(map).toHaveAttribute('data-view', 'atlas');
  await star(page).click();
  await expect(page.locator('#story')).toHaveCount(0);
  await button(page, '想探索').click();
  await page.locator('#aside-note').fill('等天气好');
  await button(page, '我的星系').click();
  await expect(map).toHaveAttribute('data-personal', 'true');
  await expect(page.locator('#aside-note')).toHaveValue('等天气好');
  await button(page, '关闭详情').click();
  await expect(page.getByText('已点亮 0', { exact: true })).toBeVisible();
  await button(page, '星座航图').click();
  await page.locator('.sky-cat').filter({ hasText: '自然' }).click();
  await button(page, '观星观天').click();
  await expect(page.locator('.experience')).toHaveCount(2);
  await button(page, '露营野趣').click();
  await expect(page.locator('.entry h2')).toHaveText('露营过夜');
});
test('个人星座跨领域连线，未记录成员可进入且不会被点亮', async ({ page }) => {
  await open(page);
  await button(page, '星图工具').click();
  await button(page, '新建个人星座').click();
  await page.getByLabel('星座名称').fill('转角');
  const search = page.getByLabel('查找星座成员');
  for (const q of ['观星', '读']) {
    await search.fill(q);
    await page.locator('.star-choices button').first().click();
  }
  await page.getByRole('button', { name: /保存星座/ }).click();
  await expect(page.locator('.experience')).toHaveCount(2);
  await expect(page.locator('.universe polyline')).toHaveCount(1);
  await expect(page.getByText('已点亮 0', { exact: true })).toBeVisible();
  await page.reload();
  await button(page, '星图工具').click();
  await button(page, '转角 · 2').click();
  await star(page).click();
  await button(page, '隐藏').click();
  await expect(page.locator('.experience')).toHaveCount(1);
  await expect(star(page)).toHaveCount(0);
});
test('放大后移动并固定，刷新保留，恢复自动布局', async ({ page }) => {
  await open(page);
  const getLocation = () => page.locator('.star-group').first().getAttribute('transform');
  const original = await getLocation();
  await button(page, '放大').click();
  await button(page, '星图工具').click();
  await button(page, '编辑布局').click();
  const a = await page.locator('.sky-cat').first().boundingBox();
  if (!a) throw Error('缺少星团');
  const x = a.x + a.width / 2,
    y = a.y + a.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 48, y - 65, { steps: 9 });
  await page.mouse.up();
  await button(page, '完成').click();
  const end = await getLocation();
  expect(end).not.toEqual(original);
  await page.reload();
  await expect(page.locator('.star-group').first()).toHaveAttribute('transform', end!);
  await button(page, '星图工具').click();
  await button(page, '编辑布局').click();
  await button(page, '恢复自动布局').click();
  await button(page, '完成').click();
  expect(await getLocation()).toEqual(original);
});
test('新建四层私人分类，名称有斜杠仍能重新定位', async ({ page }) => {
  await open(page);
  await button(page, '+ 新建体验').click();
  await page.locator('#cn-name').fill('拍一张银河');
  await page.locator('#cn-cat').fill('我的创作');
  await page.locator('#cn-sub').fill('摄影 / 绘画');
  await button(page, '＋ 增加一层分类').click();
  await page.locator('#level0').fill('夜色');
  await button(page, '＋ 增加一层分类').click();
  await page.locator('#level1').fill('银河');
  await button(page, '创建').click();
  await expect(page.locator('.entry h2')).toHaveText('拍一张银河');
  await page.waitForTimeout(400);
  await page.reload();
  await button(page, '星图工具').click();
  await button(page, '我的创作').click();
  await button(page, '摄影 / 绘画 › 夜色 › 银河').click();
  await expect(page.locator('.entry h2')).toHaveText('拍一张银河');
  await button(page, '隐藏').click();
  await button(page, '+ 新建体验').click();
  await expect(page.locator('#cat-list option[value="我的创作"]')).toHaveCount(0);
  await button(page, '取消').click();
  await button(page, '筛选').click();
  await page.getByLabel('显示已隐藏的体验').check();
  await button(page, '关闭面板').click();
  await button(page, '打开搜索').click();
  await page.getByRole('combobox', { name: '搜索体验' }).fill('拍一张银河');
  await page.getByRole('option').first().click();
  await button(page, '编辑自建体验').click();
  await page.locator('#cn-name').fill('拍两张银河');
  await button(page, '保存修改').click();
  await expect(page.locator('.entry h2')).toHaveText('拍两张银河');
  await expect(button(page, '隐藏')).toHaveAttribute('aria-pressed', 'true');
});
test('三个格式的 AI 预览与实际下载一致，隐私字段需单独打开', async ({ page }) => {
  await open(page);
  await star(page).click();
  await button(page, '暂缓').click();
  await page.locator('#story').fill('故事密语');
  await page.locator('#aside-note').fill('私人密语');
  await button(page, '导出这颗星给 AI').click();
  const preview = page.getByLabel('完整预览');
  for (const label of ['Markdown', '精简文本', 'JSON']) {
    await button(page, label).click();
    const contents = await preview.inputValue();
    expect(contents).toContain('观星');
    expect(contents).not.toContain('密语');
    const d = page.waitForEvent('download');
    await page.getByRole('button', { name: /下载 \./ }).click();
    const file = await d;
    let text = '';
    const stream = await file.createReadStream();
    stream.setEncoding('utf8');
    for await (const chunk of stream) text += chunk;
    expect(text).toEqual(contents);
  }
  await page.getByLabel('私人备注', { exact: true }).last().check();
  await expect(preview).toHaveValue(/私人密语/);
  await expect(preview).not.toHaveValue(/故事密语/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.entry h2')).toHaveText('观星');
});
test('独立经历可编辑，筛选年度、播放和愿望变更', async ({ page }) => {
  await open(page);
  await star(page).click();
  await button(page, '想探索').click();
  await button(page, '已点亮').click();
  await page.locator('#story').fill('原来的故事');
  for (const [date, story] of [
    ['2024-02-29', '闰日'],
    ['2025-05-01', '第一次'],
    ['2025-05-01', '第二次'],
  ] as const) {
    await button(page, '记一次经历').click();
    await page.locator('#visit-date').fill(date);
    await page.getByLabel('这次的故事').fill(story);
    await button(page, '保存这次经历').click();
  }
  await button(page, '编辑经历 2025-05-01').first().click();
  await page.getByLabel('这次的故事').fill('改写第一段');
  await button(page, '保存这次经历').click();
  await expect(page.locator('.visit-book')).toContainText('第二次');
  await expect(page.locator('#story')).toHaveValue('原来的故事');
  await button(page, '关闭详情').click();
  await button(page, '星图工具').click();
  await button(page, '人生回放').click();
  await expect(page.getByRole('dialog')).toContainText('3 次经历');
  await page.getByLabel('年度回顾', { exact: true }).selectOption('2025');
  await expect(page.getByRole('dialog')).toContainText('2 次经历');
  await expect(page.locator('.sky-film')).toContainText('改写第一段');
  await button(page, '播放').click();
  await expect(page.locator('.sky-film')).toContainText('第二次');
  await button(page, '愿望变化').click();
  await expect(page.locator('.mind-change')).toHaveCount(2);
});
test('滚轮对准一片星座，能逐级展开和缩回', async ({ page }) => {
  await open(page);
  const map = page.getByTestId('star-map');
  await page.locator('.sky-cat').filter({ hasText: '自然' }).hover();
  await page.mouse.wheel(0, -700);
  await expect(map).toHaveAttribute('data-depth', 'sector');
  await page.waitForTimeout(650);
  await star(page).hover();
  await page.mouse.wheel(0, -700);
  await expect(map).toHaveAttribute('data-depth', 'cluster');
  await expect(page.locator('.experience')).toHaveCount(2);
  await page.mouse.wheel(0, 560);
  await expect(map).toHaveAttribute('data-depth', 'sector');
});

test('375px 自建星改名、添加和撤销关联，保留故事，确认后才移除', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page);
  await button(page, '+ 新建体验').click();
  await page.locator('#cn-name').fill('在天台拍流星');
  await button(page, '创建').click();
  await button(page, '想探索').click();
  await page.locator('#story').fill('等下一场流星雨');
  await button(page, '编辑自建体验').click();
  await page.locator('#cn-name').fill('去山顶拍流星');
  await page.getByText('关联其他体验', { exact: true }).click();
  await page.locator('#cn-type').selectOption('complement');
  await page.locator('#cn-search').fill('观星');
  await button(page, '关联观星').click();
  await expect(button(page, '取消关联观星')).toBeVisible();
  expect(
    await page.locator('.custom-dialog__body').evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThanOrEqual(1);
  await button(page, '保存修改').click();
  await expect(page.locator('.entry h2')).toHaveText('去山顶拍流星');
  await expect(page.locator('#story')).toHaveValue('等下一场流星雨');
  await expect(page.locator('.entry .chip').filter({ hasText: '观星' })).toHaveCount(1);
  await page.reload();
  await button(page, '打开搜索').click();
  await page.getByRole('combobox', { name: '搜索体验' }).fill('去山顶拍流星');
  await page.getByRole('option').first().click();
  await expect(page.locator('#story')).toHaveValue('等下一场流星雨');
  await button(page, '编辑自建体验').click();
  await page.getByText('关联其他体验', { exact: true }).click();
  await button(page, '取消关联观星').click();
  await button(page, '保存修改').click();
  await expect(page.locator('.entry .chip').filter({ hasText: '观星' })).toHaveCount(0);
  await button(page, '移除自建体验').click();
  await button(page, '取消移除').click();
  await expect(page.locator('#story')).toHaveValue('等下一场流星雨');
  await button(page, '移除自建体验').click();
  await button(page, '确认移除自建体验').click();
  await page.reload();
  await expect(page.locator('.experience')).toHaveCount(260);
  await expect(star(page)).toHaveCount(1);
});
