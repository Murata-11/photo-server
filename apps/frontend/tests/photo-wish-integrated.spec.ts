import { expect, test } from '@playwright/test';

const story = encodeURIComponent('写真からリストへ--integrated');
const storyUrl = `/iframe.html?id=${story}&viewMode=story`;

for (const width of [1440, 393, 320]) {
  test(`共通ナビのままフォトとリストを切り替える (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 1440 ? 960 : 630 });
    await page.goto(storyUrl);

    const photo = page.getByRole('button', { name: '湖畔の朝を開く' });
    const bar = page.getByRole('banner');
    const nav = page.getByRole('navigation', { name: 'メインナビゲーション' });
    const list = nav.getByRole('link', { name: 'リスト', exact: true });
    const gallery = nav.getByRole('link', { name: 'フォト' });
    const albums = nav.getByRole('link', { name: 'アルバム' });
    const heading = page.getByRole('heading', { name: 'やりたいことリスト' });

    await expect(photo).toBeVisible();
    await expect(gallery).toHaveAttribute('aria-current', 'page');
    for (const item of [bar, nav]) {
      await item.evaluate((node) => node.setAttribute('data-original', 'true'));
    }
    if (width === 1440) await list.press('Enter');
    else await list.click();

    await expect(heading).toBeFocused();
    await expect(list).toHaveAttribute('aria-current', 'page');
    await expect(photo).toHaveCount(0);
    await expect(page.getByRole('main')).toHaveCount(1);
    for (const item of [bar, nav]) {
      await expect(item).toBeInViewport();
      await expect(item).toHaveAttribute('data-original', 'true');
    }
    await expect(bar.getByRole('link', { name: 'ひより.' })).toBeVisible();
    for (const label of ['写真をアップロード', 'アカウントメニュー']) {
      await expect(bar.getByRole('button', { name: label })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: '写真に戻る' })).toHaveCount(
      0,
    );
    await expect(page.getByRole('tab')).toHaveText([
      '行きたいところ',
      'やりたいこと',
      '食べたいもの',
    ]);
    expect(
      await page.locator('html').evaluate((html) => html.scrollWidth),
    ).toBe(width);

    await page.getByRole('tab', { name: '食べたいもの' }).click();
    await page.getByRole('textbox').fill('広島のお好み焼き');
    await page.getByRole('button', { name: '追加', exact: true }).click();
    const item = page.getByRole('checkbox', { name: '広島のお好み焼き' });
    await item.press('Space');
    await expect(item).toBeChecked();

    await albums.click();
    await expect(albums).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: 'アルバム' })).toBeVisible();
    await list.click();
    await expect(item).toBeChecked();
    await gallery.click();
    await expect(photo).toBeVisible();
    await expect(gallery).toHaveAttribute('aria-current', 'page');
  });
}

test('スマホでリストの末尾を見ても上下のナビが残る', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 500 });
  await page.goto(storyUrl);
  await page.getByRole('link', { name: 'リスト', exact: true }).click();
  const last = page.getByText('駅前の小さな本屋に立ち寄る');
  await expect(last).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  const bar = await page.getByRole('banner').boundingBox();
  const nav = await page
    .getByRole('navigation', { name: 'メインナビゲーション' })
    .boundingBox();
  const row = await last.boundingBox();
  if (!bar || !nav || !row) throw new Error('画面の要素が見つかりません');
  expect(bar.y).toBeCloseTo(0);
  expect(nav.y + nav.height).toBeLessThanOrEqual(500);
  expect(row.y + row.height).toBeLessThan(nav.y);
});

test('リストから写真追加を開け、アルバム作成はアルバム画面に残る', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(storyUrl);
  const list = page.getByRole('link', { name: 'リスト', exact: true });
  await list.click();
  await page
    .getByRole('button', { name: '写真をアップロード', exact: true })
    .click();
  const upload = page.getByRole('dialog', { name: '思い出を追加' });
  await expect(upload).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(upload).toHaveCount(0);
  await expect(list).toHaveAttribute('aria-current', 'page');
  await page.getByRole('link', { name: 'アルバム', exact: true }).click();
  await page
    .getByRole('button', { name: 'アルバムを作成', exact: true })
    .click();
  await expect(
    page.getByRole('dialog', { name: '新しいアルバム' }),
  ).toBeVisible();
});

test('アカウントメニューで外観を変えるとリストにも反映される', async ({
  page,
}) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(storyUrl);
  await page.getByRole('link', { name: 'リスト', exact: true }).click();
  const shell = page.locator('[data-wish-preview="active"]');
  const list = page.locator('.wish-preview--embedded');
  await expect(list).toHaveAttribute('data-appearance', 'dark');
  const account = page.getByRole('button', { name: 'アカウントメニュー' });
  await account.click();
  await page.getByRole('radio', { name: 'ライト', exact: true }).check();
  await expect(shell).toHaveAttribute('data-appearance', 'light');
  await expect(list).toHaveAttribute('data-appearance', 'light');
  await account.click();
  await expect(
    page.getByRole('heading', { name: 'やりたいことリスト' }),
  ).toBeVisible();
});
