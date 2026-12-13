import { expect, test } from '@playwright/test';

for (const [width, height] of [
  [320, 740],
  [393, 852],
  [1440, 960],
] as const) {
  test(
    '共通メニューは3項目。既存の作成とアップロードは使える (' + width + 'px)',
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      const id = encodeURIComponent(
        '写真からリストへ--bottom-navigation-proposal',
      );
      await page.goto('/iframe.html?id=' + id + '&viewMode=story');
      const nav = page.getByRole('navigation', {
        name: 'メインナビゲーション',
        exact: true,
      });
      await expect(nav.getByRole('link')).toHaveText([
        'フォト',
        'アルバム',
        'リスト',
      ]);
      await expect(nav.locator('button')).toHaveCount(0);
      await expect(
        nav.getByRole('link', { name: 'フォト', exact: true }),
      ).toHaveAttribute('aria-current', 'page');

      for (const name of ['リスト', 'フォト', 'アルバム']) {
        const item = nav.getByRole('link', { name, exact: true });
        if (width >= 900) await item.press('Enter');
        else await item.click();
        await expect(item).toHaveAttribute('aria-current', 'page');
        await expect(nav.locator('.mobile-nav-link.active')).toHaveCount(1);
      }

      const sizes = await nav.locator('a').evaluateAll((links) =>
        links.map((link) => {
          const rect = link.getBoundingClientRect();
          return {
            width: rect.width,
            height: rect.height,
            x: rect.x,
            y: rect.y,
          };
        }),
      );
      expect(sizes).toHaveLength(3);
      expect(
        await nav.evaluate((el) => getComputedStyle(el).flexDirection),
      ).toBe(width >= 900 ? 'column' : 'row');
      for (const size of sizes) {
        expect(size.width).toBeGreaterThanOrEqual(44);
        expect(size.height).toBeGreaterThanOrEqual(44);
        expect(size.x + size.width).toBeLessThanOrEqual(width);
        expect(size.y + size.height).toBeLessThanOrEqual(height);
      }

      await page
        .getByRole('button', { name: 'アルバムを作成', exact: true })
        .click();
      const newAlbum = page.getByRole('dialog', {
        name: '新しいアルバム',
        exact: true,
      });
      await expect(newAlbum).toBeVisible();
      await newAlbum
        .getByRole('textbox', { name: 'アルバム名' })
        .fill('ナビのテスト用アルバム');
      await newAlbum
        .getByRole('button', { name: '作成する', exact: true })
        .click();
      await expect(
        page.getByRole('heading', {
          name: 'ナビのテスト用アルバム',
          exact: true,
        }),
      ).toBeVisible();

      await page
        .getByRole('button', { name: '写真をアップロード', exact: true })
        .click();
      await expect(
        page.getByRole('dialog', { name: '思い出を追加', exact: true }),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await page
        .getByRole('button', { name: 'アカウントメニュー', exact: true })
        .click();
      await expect(
        page.getByRole('link', { name: 'お気に入り', exact: true }),
      ).toBeVisible();
    },
  );
}
