import { test, expect } from '@playwright/test';
import { Group } from 'three';
import { pose } from '../src/components/projects/infusion-assembly.ts';

test('Infusion module couples the piston, holder and captive nut to the screw pitch', () => {
  for (const [travel, turns] of [
    [0, 0],
    [0.175, 0.25],
    [0.7, 1],
    [55, 55 / 0.7],
  ]) {
    for (const name of [
      'piston',
      'shaftHolder',
      'nut',
      'leadScrew',
      'outputShaft',
      'barrel',
      'housing',
    ]) {
      const piece = new Group();
      piece.name = name;
      pose(piece, travel);
      const moving = ['piston', 'shaftHolder', 'nut'].includes(name);
      const spinning = ['leadScrew', 'outputShaft'].includes(name);
      expect(piece.position.x * 1000, name).toBeCloseTo(moving ? -travel : 0, 6);
      expect(piece.rotation.x / (2 * Math.PI), name).toBeCloseTo(spinning ? turns : 0, 6);
    }
  }
});

test.use({ launchOptions: { args: ['--enable-unsafe-swiftshader'] } });
for (const [slug, title] of [
  ['maze-solver', 'Maze Solver Bot'],
  ['balancing-bot', 'Balancing Builder Bot'],
  ['infusion', 'Multichannel Infusion System'],
]) {
  const path = '/projects/' + slug + '/#cad';
  const builder = slug === 'balancing-bot';
  const linear = slug === 'infusion';

  test(title + ' loads on demand and can be inspected and reset', async ({ page }) => {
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
    const launch = page.getByRole('button', { name: 'Explore ' + title + ' in 3D' });
    const dialog = page.locator('.assembly-viewer dialog');
    const canvas = dialog.locator('canvas');
    const part = dialog.getByRole('combobox');
    expect(assets).toHaveLength(0);
    await launch.click();
    await expect(dialog.locator('.notice')).toBeHidden({ timeout: 15000 });
    expect(assets).toHaveLength(1);
    expect(new URL(assets[0]).pathname).toBe('/models/' + slug + '.glb');
    const initial = await canvas.screenshot();
    await canvas.press('ArrowLeft');
    await canvas.press('+');
    expect(initial.equals(await canvas.screenshot())).toBe(false);
    await canvas.press('Home');
    await canvas.click();
    await expect(part).not.toHaveValue('');
    await part.selectOption(linear ? 'actuator' : 'arm');
    const motion = dialog.locator(linear ? '[name="travel"]' : '[name="arm"]');
    const distance = builder ? '52' : '55';
    const resting = await canvas.screenshot();
    await motion.fill(distance);
    await expect(dialog.locator('output').first()).toHaveText(distance + (linear ? ' mm' : '°'));
    expect(resting.equals(await canvas.screenshot())).toBe(false);
    if (linear) {
      const play = dialog.locator('[data-play]');
      await play.click();
      await expect(play).toHaveAccessibleName('Pause motion');
      await expect(motion).not.toHaveValue('55');
      await play.click();
      await expect(play).toHaveAccessibleName('Play motion');
      await part.selectOption('syringe');
      await play.click();
      await motion.fill('15.25');
      await expect(play).toHaveAccessibleName('Play motion');
      await expect(dialog.locator('output').first()).toHaveText('15.25 mm');
      await part.selectOption('base');
      await expect(motion).toBeDisabled();
      await expect(play).toBeDisabled();
    }
    const jaws = dialog.locator('[name="jaws"]');
    await expect(jaws).toHaveCount(builder ? 1 : 0);
    if (builder) {
      const closed = await canvas.screenshot();
      await jaws.fill('22');
      await expect(dialog.locator('output').nth(1)).toHaveText('22°');
      expect(closed.equals(await canvas.screenshot())).toBe(false);
      await part.selectOption('drive');
      await expect(jaws).toBeDisabled();
      await expect(dialog.locator('.description')).toContainText('N20');
    }
    await part.selectOption('');
    for (const name of ['spread', 'light', 'section'])
      await dialog.locator('[name="' + name + '"]').fill('37');
    for (const name of ['Jade', 'Wireframe', 'Original', 'Front', 'Side', 'Top', '3D']) {
      const action = dialog.getByRole('button', { name, exact: true });
      await action.click();
      await expect(action).toHaveAttribute('aria-pressed', 'true');
    }
    if (linear) await dialog.locator('[data-play]').click();
    await dialog.locator('[data-reset]').click();
    await expect(motion).toHaveValue('0');
    if (linear) await expect(dialog.locator('[data-play]')).toHaveAccessibleName('Play motion');
    if (builder) await expect(jaws).toHaveValue('0');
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

  test(title + ' keeps the CAD image available if the model download fails', async ({ page }) => {
    await page.route('**/models/' + slug + '.glb', (route) => route.abort());
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.locator('.assembly-viewer .launch').click();
    await expect(page.locator('.assembly-viewer .notice')).toContainText('unavailable');
    await page.keyboard.press('Escape');
    await expect(page.locator('.assembly-viewer .launch img')).toBeVisible();
  });
}
