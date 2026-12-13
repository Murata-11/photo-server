import { test, expect, type Page } from '@playwright/test';

const album = '週末の小旅行';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aHmUAAAAASUVORK5CYII=',
  'base64',
);
const files = ['A.png', 'B.png', 'C.png'].map((name) => ({
  name,
  mimeType: 'image/png',
  buffer: png,
}));
type Recorded = Window & { writes: string[] };
const writes = (page: Page) => page.evaluate(() => (window as Recorded).writes);
const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });
const row = (page: Page, file: string, result: string) =>
  page
    .getByRole('dialog')
    .getByRole('listitem')
    .filter({ hasText: file })
    .getByText(result, { exact: true });
const heading = (page: Page, name = album) =>
  page.getByRole('heading', { name, exact: true });

async function open(page: Page, scenario = 'success', mobile = true) {
  await page.setViewportSize(
    mobile ? { width: 393, height: 852 } : { width: 1440, height: 900 },
  );
  const id = mobile
    ? 'スマートフォン-iphone-16--album-add-proposal'
    : 'pc-デスクトップ--album-add-proposal';
  await page.addInitScript(() => {
    const log: string[] = [];
    (window as Recorded).writes = log;
    const request = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (
        init?.method === 'POST' &&
        input === '/api/photos' &&
        init.body instanceof FormData
      ) {
        const file = init.body.get('file');
        if (file instanceof File) log.push('POST ' + file.name);
      }
      if (
        init?.method === 'PUT' &&
        typeof input === 'string' &&
        /^\/api\/photos\/[^/]+\/albums$/.test(input)
      ) {
        const body = JSON.parse(String(init.body)) as { name: string };
        log.push('PUT ' + body.name);
      }
      return request(input, init);
    };
  });
  await page.goto(
    '/iframe.html?' +
      new URLSearchParams({ id, viewMode: 'story', albumAddMock: scenario }),
  );
}

async function begin(page: Page, count = 3) {
  await expect(heading(page)).toBeVisible();
  await button(page, '写真を追加').click();
  const dialog = page.getByRole('dialog', { name: 'アルバムに写真を追加' });
  await expect(
    dialog.getByText('「' + album + '」', { exact: true }),
  ).toBeVisible();
  await dialog.locator('input[type=file]').setInputFiles(files.slice(0, count));
}

for (const mobile of [true, false]) {
  test(
    (mobile ? 'スマホ' : 'PC') +
      ': 選んだアルバムだけに所属し、同じ画面に写真が出る',
    async ({ page }) => {
      await open(page, 'success', mobile);
      await begin(page, 2);
      await expect(
        page.getByText('「' + album + '」に2枚追加しました', { exact: true }),
      ).toBeVisible();
      await expect(heading(page)).toBeVisible();
      await expect(button(page, 'A.pngを開く')).toHaveCount(1);
      await expect(button(page, 'B.pngを開く')).toHaveCount(1);
      expect(await writes(page)).toEqual([
        'POST A.png',
        'PUT ' + album,
        'POST B.png',
        'PUT ' + album,
      ]);
      await button(page, 'A.pngを開く').click();
      await button(page, '写真の情報').click();
      await expect(
        page.locator('.album-summary').getByText(album, { exact: true }),
      ).toBeVisible();
    },
  );
}

test('部分失敗はフォトのみと未送信を分け、ファイルを送らず所属だけ追加できる', async ({
  page,
}) => {
  await open(page, 'partial', false);
  const entry = button(page, '写真を追加');
  await entry.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(entry).toBeFocused();
  await begin(page);
  await expect(row(page, 'A.png', 'アルバムに追加済み')).toBeVisible();
  await expect(row(page, 'B.png', 'フォトのみ保存済み')).toBeVisible();
  await expect(row(page, 'C.png', '未送信')).toBeVisible();
  await expect(button(page, '残りを再試行')).toHaveCount(0);
  await button(page, 'フォトで確認').click();
  await button(page, 'B.pngを開く').click();
  await button(page, 'アルバムに追加・解除').click();
  const check = page.getByRole('checkbox', { name: album, exact: true });
  await check.click();
  await expect(check).toBeEnabled();
  await expect(check).toBeChecked();
  expect(await writes(page)).toEqual([
    'POST A.png',
    'PUT ' + album,
    'POST B.png',
    'PUT ' + album,
    'PUT ' + album,
  ]);
});

test('所属結果が確認できなければ写真の情報にも未確認と出す', async ({
  page,
}) => {
  await open(page, 'unconfirmed');
  await begin(page);
  await expect(row(page, 'B.png', 'アルバム追加未確認')).toBeVisible();
  await expect(row(page, 'C.png', '未送信')).toBeVisible();
  await button(page, 'フォトで確認').click();
  await button(page, 'B.pngを開く').click();
  await button(page, '写真の情報').click();
  await expect(
    page.getByText('所属を確認できません。画面を再読み込みしてください。'),
  ).toBeVisible();
  expect(await writes(page)).toEqual([
    'POST A.png',
    'PUT ' + album,
    'POST B.png',
    'PUT ' + album,
  ]);
});

test('所属応答が消えても同じ写真IDの所属を読み直し、再送しない', async ({
  page,
}) => {
  await open(page, 'committed');
  await begin(page);
  await expect(
    page.getByText('「' + album + '」に3枚追加しました', { exact: true }),
  ).toBeVisible();
  await expect(button(page, 'B.pngを開く')).toHaveCount(1);
  expect(await writes(page)).toEqual([
    'POST A.png',
    'PUT ' + album,
    'POST B.png',
    'PUT ' + album,
    'POST C.png',
    'PUT ' + album,
  ]);
});

test('アルバムが消えたら写真をフォトに残し、別のアルバムは選ばない', async ({
  page,
}) => {
  await open(page, 'missing');
  await begin(page);
  await expect(
    page.getByText('追加先のアルバムが見つかりません'),
  ).toBeVisible();
  await expect(row(page, 'A.png', 'フォトのみ保存済み')).toBeVisible();
  await button(page, 'アルバム一覧へ').click();
  await expect(heading(page, 'アルバム')).toBeVisible();
  await expect(
    page.getByRole('button', { name: new RegExp(album) }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'フォト', exact: true }).last().click();
  await expect(button(page, 'A.pngを開く')).toBeVisible();
  expect(await writes(page)).toEqual(['POST A.png', 'PUT ' + album]);
});

test('アップロードだけが一時拒否なら従来どおり未送信分を続けられる', async ({
  page,
}) => {
  await open(page, 'retry');
  await begin(page);
  await expect(row(page, 'A.png', 'アルバムに追加済み')).toBeVisible();
  await expect(row(page, 'B.png', '失敗')).toBeVisible();
  await button(page, '残りを再試行').click();
  await expect(
    page.getByText('「' + album + '」に3枚追加しました', { exact: true }),
  ).toBeVisible();
  expect(await writes(page)).toEqual([
    'POST A.png',
    'PUT ' + album,
    'POST B.png',
    'POST B.png',
    'PUT ' + album,
    'POST C.png',
    'PUT ' + album,
  ]);
});

test('新規作成は正しい入口を案内し、共通の追加ボタンは所属させない', async ({
  page,
}) => {
  await open(page, 'created');
  await button(page, 'アルバムを作成').click();
  await page.getByRole('textbox', { name: 'アルバム名' }).fill(album);
  await button(page, '作成する').click();
  await expect(heading(page)).toBeVisible();
  await expect(
    page.getByText(
      'アルバムを作成しました。この画面の「写真を追加」から入れられます。',
    ),
  ).toBeVisible();
  await button(page, '写真をアップロード').click();
  const dialog = page.getByRole('dialog', { name: '思い出を追加' });
  await dialog.locator('input[type=file]').setInputFiles(files.slice(0, 1));
  await expect(button(page, 'A.pngを開く')).toHaveCount(1);
  await button(page, 'A.pngを開く').click();
  await button(page, '写真の情報').click();
  await expect(page.getByText('アルバムなし', { exact: true })).toBeVisible();
  expect(await writes(page)).toEqual(['POST A.png']);
});
