import { expect, test } from '@playwright/test';

for (const width of [1440, 393, 320]) {
  for (const placement of ['navigation', 'header', 'account']) {
    test(`${placement}の入口から写真とリストを往復できる (${width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: width === 320 ? 740 : 960 });
      const story = encodeURIComponent(`写真からリストへ--${placement}`);
      await page.goto(`/iframe.html?id=${story}&viewMode=story`);
      const photos = page.getByRole('button', {
        name: '湖畔の朝を開く',
        exact: true,
      });
      await expect(photos).toBeVisible();
      const account = page.getByRole('button', { name: 'アカウントメニュー' });
      const upload = page.getByRole('button', { name: '写真をアップロード' });
      await expect(upload).toBeVisible();
      const nav = page.getByRole('navigation', {
        name: 'メインナビゲーション',
      });
      const albums = nav.getByRole('link', { name: 'アルバム' });
      await expect(albums).toBeVisible();
      await expect(
        nav.getByRole('button', { name: '作成', exact: true }),
      ).toHaveCount(0);
      await albums.click();
      await expect(albums).toHaveAttribute('aria-current', 'page');

      const entry = page.getByRole('button', {
        name: placement === 'account' ? 'やりたいことリスト' : 'リスト',
        exact: true,
      });
      if (placement === 'account') {
        await expect(entry).toHaveCount(0);
        await account.click();
      }
      await expect(entry).toBeVisible();
      expect(
        await page.locator('html').evaluate((html) => html.scrollWidth),
      ).toBe(width);

      if (placement === 'navigation' && width < 900) {
        const controls = await nav.locator('a, button').evaluateAll((nodes) =>
          nodes.map((node) => {
            const box = node.getBoundingClientRect();
            return { left: box.left, right: box.right, width: box.width };
          }),
        );
        expect(controls).toHaveLength(3);
        for (const [index, box] of controls.entries()) {
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.left).toBeGreaterThanOrEqual(0);
          expect(box.right).toBeLessThanOrEqual(width);
          expect(box.left).toBeGreaterThanOrEqual(
            controls[index - 1]?.right ?? 0,
          );
        }
      }
      if (width === 1440) await entry.press('Enter');
      else await entry.click();
      const back = page.getByRole('button', { name: '写真に戻る' });
      await expect(back).toBeFocused();
      await expect(
        page.getByRole('heading', { name: 'やりたいことリスト' }),
      ).toBeVisible();
      await expect(page.getByRole('tab')).toHaveText([
        '行きたいところ',
        'やりたいこと',
        '食べたいもの',
      ]);
      await expect(upload).toHaveCount(0);
      await page.getByRole('tab', { name: '食べたいもの' }).click();
      await back.press('Enter');

      await expect(albums).toHaveAttribute('aria-current', 'page');
      await expect(placement === 'account' ? account : entry).toBeFocused();
      if (placement === 'account') await account.click();
      await entry.click();
      await expect(
        page.getByRole('tab', { name: '食べたいもの' }),
      ).toHaveAttribute('aria-selected', 'true');
    });
  }
}

test('ナビから戻ったとき写真のスクロール位置を復元する', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  const story = encodeURIComponent('写真からリストへ--navigation');
  await page.goto(`/iframe.html?id=${story}&viewMode=story`);
  await expect(
    page.getByRole('button', { name: '湖畔の朝を開く' }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 240));
  const previous = await page.evaluate(() => window.scrollY);
  expect(previous).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'リスト', exact: true }).click();
  await expect(page.getByRole('button', { name: '写真に戻る' })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole('button', { name: '写真に戻る' }).click();
  expect(await page.evaluate(() => window.scrollY)).toBe(previous);
});
