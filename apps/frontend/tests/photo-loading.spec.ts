import { expect, test } from '@playwright/test';

for (const [width, height, canvas, story] of [
  [393, 852, 'smartphoneCanvas', 'スマートフォン-iphone-16--playground'],
  [1440, 960, 'desktopCanvas', 'pc-デスクトップ--playground'],
] as const) {
  test(`フォト一覧は画面内を優先し、スクロールに応じて取得する ${width}`, async ({
    page,
  }) => {
    const requested: number[] = [];
    const originals: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      const id = /\/__issue63_preview\/thumb\/(\d+)$/.exec(url.pathname)?.[1];
      if (id) requested.push(Number(id));
      if (url.pathname.includes('/__issue63_preview/original/')) {
        originals.push(url.pathname);
      }
    });
    await page.setViewportSize({ width, height });
    await page.goto(
      `/iframe.html?id=${encodeURIComponent(story)}&viewMode=story&${canvas}=1&issue63Benchmark=1`,
    );
    const tiles = page.locator('.continuous-photo-grid .photo-tile');
    await expect(tiles).toHaveCount(120, { timeout: 20000 });
    const before = await tiles.nth(4).boundingBox();
    await expect(tiles.first()).toHaveAttribute(
      'data-thumbnail-state',
      'loaded',
    );
    await expect(tiles.nth(1)).toHaveAttribute(
      'data-thumbnail-state',
      'pending',
    );
    await expect(tiles.nth(4)).toHaveAttribute('data-thumbnail-state', 'error');
    const after = await tiles.nth(4).boundingBox();
    expect(after?.width).toBe(before?.width);
    expect(after?.height).toBe(before?.height);
    await expect(tiles.nth(1)).toHaveAttribute(
      'data-thumbnail-state',
      'loaded',
    );
    expect(requested).toContain(1);
    expect(requested).not.toContain(70);
    expect(originals).toEqual([]);
    await expect(tiles.nth(69).locator('img')).not.toHaveAttribute('src');

    const later = tiles.nth(39);
    await later.scrollIntoViewIfNeeded();
    await expect(later).toHaveAttribute('data-thumbnail-state', 'loaded');
    expect(requested).toContain(40);
    await tiles.first().scrollIntoViewIfNeeded();
    await expect(tiles.first()).toHaveAttribute(
      'data-thumbnail-state',
      'loaded',
    );
    expect(requested.filter((id) => id === 1)).toHaveLength(1);

    await later.scrollIntoViewIfNeeded();
    const listScroll = await page.evaluate(() => window.scrollY);
    const open = later.getByRole('button', { name: '計測用画像 040を開く' });
    await open.focus();
    await open.press('Shift+Enter');
    await expect(
      page.getByRole('status', { name: '1枚を選択中' }),
    ).toBeVisible();
    await page.getByRole('button', { name: '選択解除', exact: true }).click();
    await open.click();
    await expect.poll(() => originals.length).toBeGreaterThan(0);
    await page.getByRole('button', { name: '戻る', exact: true }).click();
    await expect(tiles).toHaveCount(120);
    await expect
      .poll(async () =>
        Math.abs((await page.evaluate(() => window.scrollY)) - listScroll),
      )
      .toBeLessThan(24);
  });
}
