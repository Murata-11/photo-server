import { test, expect, type Page } from '@playwright/test';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aHmUAAAAASUVORK5CYII=',
  'base64',
);
const files = ['A.png', 'B.png', 'C.png'].map((name) => ({
  name,
  mimeType: 'image/png',
  buffer: png,
}));
type Requests = Window & { uploadNames: string[] };
const sent = (page: Page) =>
  page.evaluate(() => (window as Requests).uploadNames);
const dialog = (page: Page) =>
  page.getByRole('dialog', { name: '思い出を追加' });
const status = (page: Page, name: string, state: string) =>
  dialog(page)
    .getByRole('listitem')
    .filter({ hasText: name })
    .getByText(state, { exact: true });
const tile = (page: Page, name: string) =>
  page.getByRole('button', { name: name + 'を開く', exact: true });

async function open(page: Page, mode: 'mobile' | 'desktop', scenario = '') {
  const id =
    mode === 'mobile'
      ? 'スマートフォン-iphone-16--upload-retry-proposal'
      : 'pc-デスクトップ--upload-retry-proposal';
  await page.setViewportSize(
    mode === 'mobile'
      ? { width: 393, height: 852 }
      : { width: 1440, height: 900 },
  );
  await page.addInitScript(() => {
    const names: string[] = [];
    (window as Requests).uploadNames = names;
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (
        init?.method === 'POST' &&
        input === '/api/photos' &&
        init.body instanceof FormData
      ) {
        const file = init.body.get('file');
        if (file instanceof File) names.push(file.name);
      }
      return fetchOriginal(input, init);
    };
  });
  await page.goto(
    '/iframe.html?' +
      new URLSearchParams({ id, viewMode: 'story', uploadMock: scenario }),
  );
  await expect(dialog(page)).toBeVisible();
  await dialog(page).locator('input[type=file]').setInputFiles(files);
}

for (const mode of ['mobile', 'desktop'] as const) {
  test(`${mode}: 一時拒否で止め、BとCだけ再試行してフォトに反映する`, async ({
    page,
  }) => {
    await open(page, mode);
    await expect(status(page, 'A.png', '保存済み')).toBeVisible();
    await expect(status(page, 'B.png', '失敗')).toBeVisible();
    await expect(status(page, 'C.png', '未送信')).toBeVisible();
    await expect(
      dialog(page).getByText('保存済み 1枚・失敗 1枚・未送信 1枚'),
    ).toBeVisible();
    expect(await sent(page)).toEqual(['A.png', 'B.png']);
    const box = await dialog(page).boundingBox();
    const viewport = page.viewportSize();
    if (!box || !viewport) throw new Error('Dialog or viewport is missing');
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    const retry = dialog(page).getByRole('button', {
      name: '残りを再試行',
      exact: true,
    });
    if (mode === 'desktop') await retry.press('Enter');
    else await retry.click();
    await expect(dialog(page)).toBeHidden();
    await expect(
      page.getByText('3枚の写真を追加しました', { exact: true }),
    ).toBeVisible();
    for (const { name } of files) await expect(tile(page, name)).toHaveCount(1);
    expect(await sent(page)).toEqual(['A.png', 'B.png', 'B.png', 'C.png']);
  });
}

for (const scenario of ['upstream-503', 'unconfirmed-committed']) {
  test(`${scenario}: 保存未確認は再送せず、安全な未送信分だけを続ける`, async ({
    page,
  }) => {
    await open(page, 'mobile', scenario);
    await expect(status(page, 'A.png', '保存済み')).toBeVisible();
    await expect(status(page, 'B.png', '保存未確認')).toBeVisible();
    await expect(status(page, 'C.png', '未送信')).toBeVisible();
    expect(await sent(page)).toEqual(['A.png', 'B.png']);
    await dialog(page)
      .getByRole('button', { name: '未確認を除いて続ける', exact: true })
      .click();
    await expect(status(page, 'C.png', '保存済み')).toBeVisible();
    await expect(status(page, 'B.png', '保存未確認')).toBeVisible();
    await expect(
      dialog(page).getByRole('button', { name: '残りを再試行' }),
    ).toHaveCount(0);
    await dialog(page)
      .getByRole('button', { name: '一覧に戻る', exact: true })
      .click();
    await expect(dialog(page)).toBeHidden();
    await expect(tile(page, 'A.png')).toHaveCount(1);
    await expect(tile(page, 'C.png')).toHaveCount(1);
    await expect(tile(page, 'B.png')).toHaveCount(
      scenario === 'unconfirmed-committed' ? 1 : 0,
    );
    expect(await sent(page)).toEqual(['A.png', 'B.png', 'C.png']);
    await page
      .getByRole('button', { name: '写真をアップロード', exact: true })
      .click();
    await expect(
      dialog(page).getByRole('button', { name: /写真を選択する/ }),
    ).toBeVisible();
    await expect(dialog(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('全件成功時は既存どおり一覧に移動し、成功件数を表示する', async ({
  page,
}) => {
  await open(page, 'mobile', 'success');
  await expect(dialog(page)).toBeHidden();
  await expect(
    page.getByText('3枚の写真を追加しました', { exact: true }),
  ).toBeVisible();
  for (const { name } of files) await expect(tile(page, name)).toHaveCount(1);
  expect(await sent(page)).toEqual(['A.png', 'B.png', 'C.png']);
});
