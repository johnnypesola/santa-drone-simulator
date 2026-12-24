import { type Page, expect, test } from '@playwright/test';

let errors: string[];

/** Lets the game play a number of seconds at once, without waiting for them. */
const play = (page: Page, seconds: number) =>
  page.evaluate((count) => {
    const game = window.sleigh!;
    game.held = true;
    for (let i = 0; i < count * 30; i++) {
      game.step(1 / 30);
    }
    game.draw(1 / 30);
  }, seconds);

const openSecretMenu = (page: Page) => page.keyboard.type('hohoho');

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Fly' })).toBeEnabled({ timeout: 60_000 });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
});

test('takes off, and the clock runs by itself', async ({ page }) => {
  await page.getByRole('button', { name: 'Fly' }).click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#left')).toHaveText('0 delivered, 6 left');
  await expect.poll(() => page.evaluate(() => window.sleigh!.state.clock)).toBeGreaterThan(0.3);
});

test('steers with the keyboard', async ({ page }) => {
  await page.getByRole('button', { name: 'Fly' }).click();
  await page.evaluate(() => (window.sleigh!.held = true));
  const yaw = () => page.evaluate(() => window.sleigh!.state.yaw);
  const before = await yaw();
  await page.keyboard.down('ArrowLeft');
  await play(page, 1);
  await page.keyboard.up('ArrowLeft');
  expect(await yaw()).toBeGreaterThan(before + 0.2);
});

test('pauses, and opens the map', async ({ page }) => {
  await page.getByRole('button', { name: 'Fly' }).click();
  await page.keyboard.press('p');
  await expect(page.locator('#paused')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.locator('#paused')).toBeHidden();
  await page.keyboard.press('m');
  await expect(page.locator('#map')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#map')).toBeHidden();
});

for (const [name, button, seconds, text] of [
  ['the crash site', '#skipdead', 6, 'Santa is down'],
  ['the happy ending', '#skipwin', 8, 'Another job well done'],
] as const) {
  test(`reaches ${name}`, async ({ page }) => {
    await openSecretMenu(page);
    await page.locator(button).click();
    await play(page, seconds);
    await expect(page.locator('#end h1')).toContainText(text);
  });
}

for (const [name, button, screen] of [
  ['the sauna', '#skipsauna', '#sauna'],
  ['the ice hole', '#skiphole', '#avanto'],
  ['fishing', '#skipfish', '#pilkki'],
  ['the shooting range', '#skiprange', '#ammunta'],
] as const) {
  test(`visits ${name} and leaves again`, async ({ page }) => {
    await openSecretMenu(page);
    await page.locator(button).click();
    await play(page, 1);
    await expect(page.locator(screen)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(screen)).toBeHidden();
    await expect(page.locator('#hud')).toBeVisible();
  });
}
