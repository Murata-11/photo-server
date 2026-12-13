import { expect, test, type Page } from '@playwright/test';

const mobileStory = 'スマートフォン-iphone-16--viewer-scope-proposal';
const desktopStory = 'pc-デスクトップ--viewer-scope-proposal';
const photoName = (n: string) => 'サンプル写真 ' + n;

function openTile(page: Page, n: string) {
  return page.getByRole('button', {
    name: photoName(n) + 'を開く',
    exact: true,
  });
}
function photoImage(page: Page, n: string) {
  return page.getByRole('img', { name: photoName(n), exact: true });
}
function counter(page: Page, value: string) {
  return page.locator('.detail-toolbar').getByText(value, { exact: true });
}
async function openAlbum(page: Page, story: string) {
  await page.goto(
    '/iframe.html?id=' + encodeURIComponent(story) + '&viewMode=story',
  );
  await page
    .locator('.album-card')
    .filter({ hasText: '旅行のアルバム' })
    .click();
  await expect(page.locator('.photo-tile')).toHaveCount(3);
}

test.describe('モバイルの写真送り', () => {
  test.use({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 394, height: 852 },
  });

  test('アルバム内で次の写真にスワイプし、端で止まる', async ({ page }) => {
    await openAlbum(page, mobileStory);
    await openTile(page, '001').tap();
    await expect(counter(page, '1 / 3')).toBeVisible();
    const stage = page.getByRole('group', { name: /写真ビューアー/ });
    const cdp = await page.context().newCDPSession(page);
    async function swipeLeft() {
      const box = await stage.boundingBox();
      if (!box) throw new Error('写真ビューアーが表示されていません');
      const y = Math.round(box.y + box.height * 0.44);
      const x = (ratio: number) => Math.round(box.x + box.width * ratio);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: x(0.75), y }],
      });
      for (const ratio of [0.66, 0.52, 0.36, 0.23])
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x(ratio), y }],
        });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });
    }
    try {
      await swipeLeft();
      await expect(photoImage(page, '003')).toBeVisible();
      await expect(counter(page, '2 / 3')).toBeVisible();
      await swipeLeft();
      await expect(photoImage(page, '006')).toBeVisible();
      await swipeLeft();
      await expect(photoImage(page, '006')).toBeVisible();
      await expect(counter(page, '3 / 3')).toBeVisible();
    } finally {
      await cdp.detach();
    }
    await photoImage(page, '006').tap();
    await expect(page.getByRole('button', { name: '次の写真' })).toBeDisabled();
    await page.getByRole('button', { name: '戻る', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: '旅行のアルバム', level: 1 }),
    ).toBeVisible();
  });
});

test('PCの左右キーで表示順を維持し、元のアルバムへ戻る', async ({ page }) => {
  // Let the route and its window key listener settle after each rendered image.
  // This keeps one real keypress per assertion without timing-based sleeps.
  const press = async (key: 'ArrowLeft' | 'ArrowRight' | 'Escape') => {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await page.keyboard.press(key);
  };
  await openAlbum(page, desktopStory);
  await openTile(page, '001').click();
  await expect(counter(page, '1 / 3')).toBeVisible();
  await press('ArrowLeft');
  await expect(photoImage(page, '001')).toBeVisible();
  await press('ArrowRight');
  await expect(photoImage(page, '003')).toBeVisible();
  await expect(counter(page, '2 / 3')).toBeVisible();
  await press('ArrowRight');
  await expect(photoImage(page, '006')).toBeVisible();
  await press('ArrowRight');
  await expect(counter(page, '3 / 3')).toBeVisible();
  await press('ArrowLeft');
  await expect(photoImage(page, '003')).toBeVisible();
  await press('Escape');
  await expect(openTile(page, '001')).toBeVisible();
  await expect(page.locator('.photo-tile')).toHaveCount(3);
});
