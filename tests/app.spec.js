const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.clear());
  await page.goto('/');
  await page.waitForSelector('.map-token');
});

test('первый экран: карта, отряд, кубики и инициатива', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await expect(page.locator('.char-card')).toHaveCount(6);
  await expect(page.locator('.map-token')).toHaveCount(6);
  await expect(page.locator('#initList .init-item')).toHaveCount(6);
  await expect(page.locator('#roundBadge')).toContainText('Раунд 2');
  await expect(page.locator('#mapControls .map-tool, #mapControls .stepper, #mapControls .map-slider')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('бросок и применение урона к цели', async ({ page }) => {
  await page.fill('#diceExpression', '2d6+3');
  await page.click('#diceRollBtn');
  await expect(page.locator('#diceResult')).not.toHaveText('—');
  const before = await page.locator('.char-card[data-char-id="5"] .hp-text span').first().textContent();
  await page.locator('.map-token[data-id="5"]').click();
  await page.waitForTimeout(200);
  const after = await page.locator('.char-card[data-char-id="5"] .hp-text span').first().textContent();
  expect(after).not.toBe(before);
  await expect(page.locator('#tableLog')).toContainText('урона');
});

test('бой: следующий ход и завершение', async ({ page }) => {
  await page.click('#btnNextTurn');
  await expect(page.locator('#turnIndicator')).not.toContainText('Аэрон');
  await page.click('#btnEndCombat');
  await page.click('#confirmOkBtn');
  await expect(page.locator('#btnCombat')).toBeVisible();
});

test('создание, поиск и удаление персонажа с отменой', async ({ page }) => {
  await page.click('#quickAddBtn');
  await page.fill('#charName', 'Тестовый Герой');
  await page.fill('#charClass', 'Бард');
  await page.click('#saveCharBtn');
  await expect(page.locator('.char-card', { hasText: 'Тестовый Герой' })).toHaveCount(1);
  await page.fill('#rosterSearch', 'Тестовый');
  await expect(page.locator('.char-card')).toHaveCount(1);
  await page.fill('#rosterSearch', '');
  const card = page.locator('.char-card', { hasText: 'Тестовый Герой' });
  await card.locator('[data-menu]').click();
  await page.click('.context-menu [data-menu="delete"]');
  await page.click('#confirmOkBtn');
  await expect(page.locator('.char-card', { hasText: 'Тестовый Герой' })).toHaveCount(0);
  await page.click('#undoBtn');
  await expect(page.locator('.char-card', { hasText: 'Тестовый Герой' })).toHaveCount(1);
});

test('статусы и быстрые броски', async ({ page }) => {
  await page.locator('.char-card[data-char-id="1"] [data-add-status]').click();
  await page.click('.status-type-tab[data-tab="timed"]');
  await page.locator('.status-option', { hasText: 'Благословение' }).click();
  await page.click('#saveStatusBtn');
  await expect(page.locator('.char-card[data-char-id="1"] .status-badge')).toHaveCount(1);
  await page.locator('.char-card[data-char-id="1"] [data-add-roll]').click();
  await page.fill('#qrName', 'Молот');
  await page.fill('#qrFormula', '1d20+7');
  await page.click('#saveQuickRollBtn');
  await expect(page.locator('.char-card[data-char-id="1"] .quick-roll-btn')).toHaveCount(3);
});

test('карта: сетка, туман, масштаб и линейка', async ({ page }) => {
  await page.click('#toolGrid');
  await expect(page.locator('#mapGrid')).toBeHidden();
  await page.click('#toolGrid');
  await page.click('#toolFog');
  await expect(page.locator('#fogRect')).toBeVisible();
  await page.click('#zoomIn');
  await expect(page.locator('#zoomVal')).not.toHaveText('100%');
  await page.click('#toolRuler');
  const vp = page.locator('#mapViewport');
  const box = await vp.boundingBox();
  await page.mouse.click(box.x + box.width*0.3, box.y + box.height*0.4);
  await page.mouse.click(box.x + box.width*0.6, box.y + box.height*0.6);
  await expect(page.locator('#rulerReadout')).toContainText('фт');
});

test('заклинание: огненный шар по области', async ({ page }) => {
  await page.locator('[data-cast-spell="fireball"]').first().click();
  await expect(page.locator('#rollModeBar')).toBeVisible();
  await page.locator('.map-token[data-id="4"]').click();
  await page.locator('.map-token[data-id="5"]').click();
  await expect(page.locator('#aoeApplyBtn')).toBeVisible();
  await page.click('#aoeApplyBtn');
  await expect(page.locator('#tableLog')).toContainText('урона');
});

test('журнал и заметки', async ({ page }) => {
  await page.click('[data-nav="journal"]');
  await page.click('#addNoteBtn');
  await page.fill('#noteText', 'Герои нашли тайную дверь.');
  await page.click('#saveNoteBtn');
  await expect(page.locator('#journalList')).toContainText('тайную дверь');
});

test('мобильная раскладка без горизонтальногоoverflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.locator('#mapViewport')).toBeVisible();
});
