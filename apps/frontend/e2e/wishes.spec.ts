import { expect, test } from '@playwright/test';

test('リストとメモを実APIに保存して再読み込み後も表示する', async ({
  page,
}, info) => {
  const title = `水族館-${info.project.name}-${Date.now()}`;
  const renamed = title + '-秋';
  const nav = page.getByRole('navigation', { name: 'メインナビゲーション' });
  const openList = () =>
    nav.getByRole('link', { name: 'リスト', exact: true }).click();
  const memoButton = (text: string) =>
    page.getByRole('button', { name: `「${text}」のメモ` });
  await page.goto('/');
  await openList();
  await expect(page.locator('.topbar')).toBeVisible();
  await expect(nav).toBeVisible();
  const bounds = await nav.boundingBox();
  if (!bounds) throw new Error('Navigation not visible');
  if (info.project.name === 'desktop') expect(bounds.x).toBeLessThan(50);
  else expect(bounds.y).toBeGreaterThan(700);

  await page
    .getByRole('textbox', { name: '「行きたいところ」に追加' })
    .fill(title);
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await memoButton(title).click();
  const dialog = page.getByRole('dialog');
  const field = dialog.getByRole('textbox', { name: '項目名' });
  const memo = dialog.getByRole('textbox', { name: 'メモを追加' });
  await expect(
    dialog.getByRole('heading', { name: '項目のメモ' }),
  ).toBeFocused();
  await expect(field).not.toBeFocused();
  await expect(memo).not.toBeFocused();
  await field.fill(renamed);
  await memo.fill('土曜の午後');
  await dialog.getByRole('button', { name: '保存', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const row = page.getByRole('checkbox', { name: renamed, exact: true });
  if (info.project.name === 'iphone16')
    await page.getByText(renamed, { exact: true }).tap();
  else await row.press('Space');
  await expect(row).toBeChecked();

  await page.reload();
  await openList();
  await expect(row).toBeChecked();
  await memoButton(renamed).click();
  await expect(dialog.getByText('土曜の午後')).toBeVisible();
  await expect(field).toHaveValue(renamed);
});
