import { expect, test } from '@playwright/test';

const story = encodeURIComponent('写真からリストへ--integrated');
const original = '海辺の水族館へ行く';
const renamed = '水族館と海辺を散歩する';

for (const width of [320, 1440]) {
  test(`項目名とメモを同じ画面から保存できる (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    const nav = page.getByRole('navigation', { name: 'メインナビゲーション' });
    const list = nav.getByRole('link', { name: 'リスト', exact: true });
    await list.click();

    const first = page.getByRole('button', { name: `「${original}」のメモ` });
    await expect(first).toHaveText('メモ');
    await expect(
      page.getByRole('button', { name: `「${original}」を編集` }),
    ).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: `「${original}」のチャット` }),
    ).toHaveCount(0);
    await first.click();
    const dialog = page.getByRole('dialog', { name: '項目のメモ' });
    const name = dialog.getByRole('textbox', { name: '項目名' });
    const note = dialog.getByRole('textbox', { name: 'メモを追加' });
    const history = dialog.getByRole('region', { name: 'これまでのメモ' });
    const save = dialog.getByRole('button', { name: '保存' });
    await expect(
      dialog.getByRole('heading', { name: '項目のメモ' }),
    ).toBeFocused();
    await expect(name).not.toBeFocused();
    await expect(note).not.toBeFocused();
    await page.keyboard.press('Tab');
    await expect(name).toBeFocused();
    await expect(name).toHaveValue(original);
    await expect(
      history.getByText('土日は混みそう。開館時間を確認する。'),
    ).toBeVisible();
    await expect(save).toBeDisabled();
    await name.fill(' ');
    await note.fill('キャンセルするメモ');
    await expect(save).toBeDisabled();
    await name.fill('キャンセルする名前');
    await dialog.getByRole('button', { name: 'キャンセル' }).click();
    await expect(first).toBeFocused();

    await first.click();
    await expect(name).toHaveValue(original);
    await expect(note).toHaveValue('');
    await name.fill(` ${renamed} `);
    const text = '土曜の午前に行く予定';
    await note.fill(text);
    expect(
      await page.locator('html').evaluate((html) => html.scrollWidth),
    ).toBe(width);
    await save.click();
    const renamedMemoButton = page.getByRole('button', {
      name: `「${renamed}」のメモ`,
    });
    await expect(renamedMemoButton).toBeFocused();
    await expect(
      page.getByRole('checkbox', { name: renamed }),
    ).not.toBeChecked();

    await page
      .getByRole('button', { name: '「駅前の小さな本屋に立ち寄る」のメモ' })
      .click();
    await expect(history.getByText('まだメモがありません。')).toBeVisible();
    await expect(history.getByText(text)).toHaveCount(0);
    await page.keyboard.press('Escape');

    await nav.getByRole('link', { name: 'フォト', exact: true }).click();
    await list.click();
    await renamedMemoButton.click();
    await expect(history.getByText(text)).toBeVisible();
    await note.fill('午後は近くでランチ');
    await save.click();
    await renamedMemoButton.click();
    await expect(history.getByText('午後は近くでランチ')).toBeVisible();
    await expect(name).toHaveValue(renamed);
  });
}

test('メモの保存に失敗しても項目名とメモを残す', async ({ page }) => {
  const failure = encodeURIComponent('写真からリストへ--memo-save-failure');
  await page.goto(`/iframe.html?id=${failure}&viewMode=story`);
  await page.getByRole('link', { name: 'リスト', exact: true }).click();
  const memoButton = page.getByRole('button', {
    name: '「海辺の水族館へ行く」のメモ',
  });
  await memoButton.click();
  const dialog = page.getByRole('dialog');
  const title = dialog.getByRole('textbox', { name: '項目名' });
  const memo = dialog.getByRole('textbox', { name: 'メモを追加' });
  await title.fill('水族館');
  await memo.fill('次の土曜日');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog.getByRole('alert')).toContainText('保存できませんでした');
  await expect(title).toHaveValue('水族館');
  await expect(memo).toHaveValue('次の土曜日');
  await dialog.getByRole('button', { name: 'キャンセル' }).click();
  await expect(memoButton).toBeFocused();
});
