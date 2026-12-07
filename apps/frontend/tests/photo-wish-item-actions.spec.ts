import { expect, test } from '@playwright/test';

const story = encodeURIComponent('写真からリストへ--integrated');
const original = '海辺の水族館へ行く';
const renamed = '水族館と海辺を散歩する';

for (const width of [320, 1440]) {
  test(`チャットを項目ごとに分け、名前の編集でも保持する (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(`/iframe.html?id=${story}&viewMode=story`);
    const nav = page.getByRole('navigation', { name: 'メインナビゲーション' });
    const list = nav.getByRole('link', { name: 'リスト', exact: true });
    await list.click();
    const text = '土曜日の午前中はどう？';
    const chat = page.getByRole('dialog', { name: '項目のチャット' });
    const first = page.getByRole('button', {
      name: `「${original}」のチャット`,
    });
    await first.click();
    await expect(
      chat.getByText('水族館、今度の休みに行ってみない？'),
    ).toBeVisible();
    await chat.getByRole('textbox', { name: 'メッセージ' }).fill('   ');
    await expect(chat.getByRole('button', { name: '送信' })).toBeDisabled();
    await chat.getByRole('textbox', { name: 'メッセージ' }).fill(text);
    await chat.getByRole('button', { name: '送信' }).click();
    await expect(chat.getByRole('log').getByText(text)).toBeVisible();
    expect(
      await page.locator('html').evaluate((html) => html.scrollWidth),
    ).toBe(width);
    await page.keyboard.press('Escape');
    await expect(first).toBeFocused();

    await page
      .getByRole('button', { name: '「駅前の小さな本屋に立ち寄る」のチャット' })
      .click();
    await expect(chat.getByText('まだメッセージがありません。')).toBeVisible();
    await expect(chat.getByText(text)).toHaveCount(0);
    await chat.getByRole('button', { name: '閉じる', exact: true }).click();

    const edit = page.getByRole('dialog', { name: '項目を編集' });
    const pencil = page.getByRole('button', { name: `「${original}」を編集` });
    await pencil.click();
    const name = edit.getByRole('textbox', { name: '項目名' });
    const save = edit.getByRole('button', { name: '保存' });
    await expect(name).toHaveValue(original);
    await name.fill(' ');
    await expect(save).toBeDisabled();
    await name.fill('保存しない変更');
    await edit.getByRole('button', { name: 'キャンセル' }).click();
    await expect(pencil).toBeFocused();
    await pencil.click();
    await expect(name).toHaveValue(original);
    await name.fill(` ${renamed} `);
    await save.click();
    await expect(
      page.getByRole('checkbox', { name: renamed }),
    ).not.toBeChecked();

    await nav.getByRole('link', { name: 'フォト', exact: true }).click();
    await list.click();
    await page
      .getByRole('button', { name: `「${renamed}」のチャット` })
      .click();
    await expect(chat.getByText(text)).toBeVisible();
    await expect(chat).toHaveAccessibleDescription(renamed);
  });
}
