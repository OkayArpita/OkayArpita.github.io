import { test, expect } from '@playwright/test';

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
const path = '/projects/maze-solver/#cad';

test('the local assembly loads on demand and can be inspected and reset', async ({ page }) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().includes('THREE.')) errors.push(m.text());
  });
  const assets = [];
  page.on('request', (r) => {
    if (r.url().endsWith('.glb')) assets.push(r.url());
  });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  const launch = page.getByRole('button', { name: 'Explore Maze Solver Bot in 3D' });
  const dialog = page.locator('.assembly-viewer dialog');
  const canvas = dialog.locator('canvas');
  const part = dialog.getByRole('combobox');
  expect(assets).toHaveLength(0);
  await launch.click();
  await expect(dialog.locator('.notice')).toBeHidden({ timeout: 15000 });
  expect(assets).toHaveLength(1);
  const initial = await canvas.screenshot();
  await canvas.press('ArrowLeft');
  await canvas.press('+');
  expect(initial.equals(await canvas.screenshot())).toBe(false);
  await canvas.press('Home');
  await canvas.click();
  await expect(part).not.toHaveValue('');
  await part.selectOption('arm');
  await dialog.locator('[name="arm"]').fill('55');
  await expect(dialog.locator('output').first()).toHaveText('55°');
  await part.selectOption('');
  for (const name of ['spread', 'light', 'section'])
    await dialog.locator('[name="' + name + '"]').fill('37');
  for (const name of ['Jade', 'Wireframe', 'Original', 'Front', 'Side', 'Top', '3D']) {
    const action = dialog.getByRole('button', { name, exact: true });
    await action.click();
    await expect(action).toHaveAttribute('aria-pressed', 'true');
  }
  await dialog.locator('[data-reset]').click();
  await expect(dialog.locator('[name="arm"]')).toHaveValue('0');
  await expect(dialog.locator('[name="section"]')).toHaveValue('0');
  await dialog.locator('[data-expand]').click();
  await expect(dialog).toHaveClass(/expanded/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await page.setViewportSize({ width: 320, height: 720 });
  await launch.click();
  await expect(dialog.locator('.notice')).toBeHidden({ timeout: 10000 });
  for (const selector of ['.workspace', 'form', '.looks', '.views']) {
    expect(
      await dialog.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth),
      selector,
    ).toBeLessThanOrEqual(1);
  }
  await dialog.locator('[data-close]').click();
  await expect(launch).toBeFocused();
  expect(errors).toEqual([]);
});

test('a failed model download leaves the CAD image available', async ({ page }) => {
  await page.route('**/models/maze-solver.glb', (route) => route.abort());
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.locator('.assembly-viewer .launch').click();
  await expect(page.locator('.assembly-viewer .notice')).toContainText('unavailable');
  await page.keyboard.press('Escape');
  await expect(page.locator('.assembly-viewer .launch img')).toBeVisible();
});
