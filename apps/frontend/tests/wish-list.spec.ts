import { expect, test } from '@playwright/test';

for (const width of [1440, 393]) {
  test.describe(`やりたいことリスト ${width}px`, () => {
    test.use({
      viewport: { width, height: width === 393 ? 852 : 960 },
      hasTouch: width === 393,
    });

    test('現在のジャンルに追加し、完了にして戻せる', async ({ page }) => {
      const story = encodeURIComponent('やりたいことリスト--empty');
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      await page.getByRole('tab', { name: '食べたいもの' }).click();
      await expect(page.getByText('まだ項目がありません')).toBeVisible();

      const shortcut = page.getByRole('button', {
        name: '「食べたいもの」の入力欄を開く',
      });
      if (width === 393) await shortcut.tap();
      else await shortcut.press('Enter');

      const input = page.getByRole('textbox', {
        name: '「食べたいもの」に追加',
      });
      await expect(input).toBeFocused();
      const add = page.getByRole('button', { name: '追加', exact: true });
      await input.fill('　 ');
      await expect(add).toBeDisabled();
      await input.press('Enter');
      await expect(page.getByRole('checkbox')).toHaveCount(0);

      const title = '焼きたてのお菓子を食べ比べる'.repeat(6);
      await input.fill(title);
      await add.click();
      const item = page.getByRole('checkbox', { name: title });
      await expect(
        page.getByRole('region', { name: '未完了 1件' }).getByRole('checkbox'),
      ).toHaveCount(1);
      expect(
        await page.locator('html').evaluate((root) => root.scrollWidth),
      ).toBe(width);
      const row = page.getByText(title, { exact: true });
      if (width === 393) await row.tap();
      else await item.press('Space');
      await expect(item).toBeChecked();
      if (width === 393) await row.tap();
      else await item.press('Space');
      await expect(item).not.toBeChecked();
      await page.getByRole('tab', { name: '行きたいところ' }).click();
      await expect(item).toHaveCount(0);
      await page.reload();
      await page.getByRole('tab', { name: '食べたいもの' }).click();
      await expect(item).toHaveCount(0);
    });
  });
}
